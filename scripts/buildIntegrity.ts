import fs from 'fs';
import path from 'path';

export interface IntegrityCheckItem {
  name: string;
  ok: boolean;
  detail: string;
}

export interface IntegrityReport {
  ok: boolean;
  checks: IntegrityCheckItem[];
  errors: string[];
  totalBytes?: number;
  verifiedAssets?: number;
}

const DEFAULT_MAX_DIST_BYTES = 15 * 1024 * 1024; // 15 MB safeguard against stray reference videos

const RELATIVE_IMPORT_RE =
  /(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?['"](\.[^'"]+)['"]/g;
const HTML_LOCAL_ASSET_RE =
  /<(?:script|link)\b[^>]*(?:src|href)=["']([^"']+)["'][^>]*>/gi;

function collectFilesRecursive(dir: string, baseDir = dir): string[] {
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) {
    return [];
  }
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFilesRecursive(full, baseDir));
    } else if (entry.isFile()) {
      results.push(path.relative(baseDir, full));
    }
  }
  return results;
}

function computeDirBytes(dir: string): number {
  let total = 0;
  for (const rel of collectFilesRecursive(dir)) {
    total += fs.statSync(path.join(dir, rel)).size;
  }
  return total;
}

/**
 * Walks all relative imports starting from an ESM TypeScript entrypoint (e.g. server.ts)
 * and confirms every transitive local import includes an explicit file extension (like `.ts`)
 * and points to an existing file on disk so Node.js 22 native TypeScript (`node server.ts`)
 * never crashes on startup with ERR_MODULE_NOT_FOUND.
 */
export function verifyServerEsmImports(rootDir: string, entryRel = 'server.ts'): IntegrityCheckItem {
  const entryPath = path.resolve(rootDir, entryRel);
  if (!fs.existsSync(entryPath)) {
    return { name: 'server-esm-imports', ok: false, detail: `Missing server entry: ${entryRel}` };
  }

  const visited = new Set<string>();
  const queue: string[] = [entryPath];
  const problems: string[] = [];

  while (queue.length > 0) {
    const filePath = queue.shift()!;
    if (visited.has(filePath)) continue;
    visited.add(filePath);

    const source = fs.readFileSync(filePath, 'utf-8');
    const dir = path.dirname(filePath);

    let match: RegExpExecArray | null;
    RELATIVE_IMPORT_RE.lastIndex = 0;
    while ((match = RELATIVE_IMPORT_RE.exec(source)) !== null) {
      const spec = match[1];
      const ext = path.extname(spec);
      const relFile = path.relative(rootDir, filePath);

      if (!ext) {
        problems.push(`${relFile} imports "${spec}" without an explicit .ts/.js extension`);
        continue;
      }

      const targetPath = path.resolve(dir, spec);
      if (!fs.existsSync(targetPath) || !fs.statSync(targetPath).isFile()) {
        problems.push(`${relFile} imports missing file "${spec}"`);
        continue;
      }

      if (ext === '.ts' || ext === '.mts' || ext === '.js' || ext === '.mjs') {
        queue.push(targetPath);
      }
    }
  }

  if (problems.length > 0) {
    return {
      name: 'server-esm-imports',
      ok: false,
      detail: problems.join('; '),
    };
  }

  return {
    name: 'server-esm-imports',
    ok: true,
    detail: `Verified ${visited.size} server ESM module(s) with explicit extensions`,
  };
}

/**
 * Pre-build integrity checks executed before Vite bundles the application.
 */
export function verifyPreBuildIntegrity(rootDir: string): IntegrityReport {
  const checks: IntegrityCheckItem[] = [];
  const requiredFiles = ['index.html', 'src/main.tsx', 'package.json'];

  for (const rel of requiredFiles) {
    const abs = path.resolve(rootDir, rel);
    const exists = fs.existsSync(abs) && fs.statSync(abs).isFile();
    checks.push({
      name: `source-file:${rel}`,
      ok: exists,
      detail: exists ? `${rel} present` : `Required file missing: ${rel}`,
    });
  }

  const indexPath = path.resolve(rootDir, 'index.html');
  if (fs.existsSync(indexPath)) {
    const html = fs.readFileSync(indexPath, 'utf-8');
    const hasEntryScript = /<script[^>]+src=["']\/?src\/main\.tsx["']/i.test(html);
    checks.push({
      name: 'index-entry-script',
      ok: hasEntryScript,
      detail: hasEntryScript
        ? 'index.html references /src/main.tsx'
        : 'index.html does not reference /src/main.tsx',
    });
  }

  const serverPath = path.resolve(rootDir, 'server.ts');
  if (fs.existsSync(serverPath)) {
    checks.push(verifyServerEsmImports(rootDir, 'server.ts'));
  }

  const srcAssets = path.resolve(rootDir, 'src/assets');
  if (fs.existsSync(srcAssets)) {
    const isDir = fs.statSync(srcAssets).isDirectory();
    const files = isDir ? collectFilesRecursive(srcAssets) : [];
    checks.push({
      name: 'src-assets-dir',
      ok: isDir,
      detail: isDir
        ? `src/assets readable (${files.length} file(s))`
        : 'src/assets exists but is not a directory',
    });
  }

  const errors = checks.filter((c) => !c.ok).map((c) => `[${c.name}] ${c.detail}`);
  return { ok: errors.length === 0, checks, errors };
}

/**
 * Safely copies unbundled `src/assets` into `<outDir>/src/assets` using explicit ESM-safe paths.
 */
export function copyUnbundledSrcAssets(
  rootDir: string,
  outDir: string
): { copiedFiles: string[]; skipped: boolean } {
  const resolvedRoot = path.resolve(rootDir);
  const resolvedOut = path.resolve(resolvedRoot, outDir);
  const srcAssets = path.resolve(resolvedRoot, 'src/assets');
  const distAssets = path.resolve(resolvedOut, 'src/assets');

  if (!fs.existsSync(resolvedOut) || !fs.statSync(resolvedOut).isDirectory()) {
    throw new Error(`Build output directory does not exist: ${resolvedOut}`);
  }
  if (!fs.existsSync(srcAssets) || !fs.statSync(srcAssets).isDirectory()) {
    return { copiedFiles: [], skipped: true };
  }
  if (srcAssets === distAssets || distAssets.startsWith(srcAssets + path.sep)) {
    throw new Error(`Invalid asset copy target overlaps source: ${distAssets}`);
  }

  const files = collectFilesRecursive(srcAssets);
  if (files.length === 0) {
    return { copiedFiles: [], skipped: true };
  }

  fs.mkdirSync(path.dirname(distAssets), { recursive: true });
  fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
  return { copiedFiles: files, skipped: false };
}

/**
 * Post-build asset & bundle integrity checks executed right after Vite finishes writing dist/.
 */
export function verifyPostBuildIntegrity(
  rootDir: string,
  outDir: string,
  maxDistBytes = DEFAULT_MAX_DIST_BYTES
): IntegrityReport {
  const checks: IntegrityCheckItem[] = [];
  const resolvedRoot = path.resolve(rootDir);
  const resolvedOut = path.resolve(resolvedRoot, outDir);
  const indexHtmlPath = path.join(resolvedOut, 'index.html');

  const hasIndex = fs.existsSync(indexHtmlPath) && fs.statSync(indexHtmlPath).size > 0;
  checks.push({
    name: 'dist-index-html',
    ok: hasIndex,
    detail: hasIndex
      ? `dist/index.html present (${fs.statSync(indexHtmlPath).size} bytes)`
      : `Missing or empty build entry: ${indexHtmlPath}`,
  });

  let verifiedAssets = 0;

  if (hasIndex) {
    const html = fs.readFileSync(indexHtmlPath, 'utf-8');
    const localRefs: string[] = [];
    let match: RegExpExecArray | null;
    HTML_LOCAL_ASSET_RE.lastIndex = 0;
    while ((match = HTML_LOCAL_ASSET_RE.exec(html)) !== null) {
      const url = match[1].trim();
      if (!url || /^https?:\/\//i.test(url) || url.startsWith('//') || url.startsWith('data:')) {
        continue;
      }
      localRefs.push(url);
    }

    const missingAssets: string[] = [];
    for (const ref of localRefs) {
      const cleanRel = ref.split(/[?#]/)[0].replace(/^\/+/, '');
      const absAsset = path.resolve(resolvedOut, cleanRel);
      const insideOutDir =
        absAsset === resolvedOut || absAsset.startsWith(resolvedOut + path.sep);
      if (!insideOutDir) {
        missingAssets.push(`Path escapes dist: ${ref}`);
        continue;
      }
      if (!fs.existsSync(absAsset) || !fs.statSync(absAsset).isFile() || fs.statSync(absAsset).size === 0) {
        missingAssets.push(`Missing or empty asset: ${ref}`);
      } else {
        verifiedAssets++;
      }
    }

    checks.push({
      name: 'dist-html-assets',
      ok: localRefs.length > 0 && missingAssets.length === 0,
      detail:
        localRefs.length === 0
          ? 'dist/index.html references 0 local JS/CSS bundles'
          : missingAssets.length > 0
            ? missingAssets.join('; ')
            : `All ${verifiedAssets} local JS/CSS bundle reference(s) verified`,
    });
  }

  // Verify any unbundled src/assets files were mirrored with exact byte sizes
  const srcAssets = path.resolve(resolvedRoot, 'src/assets');
  if (fs.existsSync(srcAssets) && fs.statSync(srcAssets).isDirectory()) {
    const srcFiles = collectFilesRecursive(srcAssets);
    const mismatches: string[] = [];
    for (const rel of srcFiles) {
      const srcFile = path.join(srcAssets, rel);
      const dstFile = path.join(resolvedOut, 'src/assets', rel);
      if (!fs.existsSync(dstFile)) {
        mismatches.push(`Missing copied asset: src/assets/${rel}`);
      } else if (fs.statSync(srcFile).size !== fs.statSync(dstFile).size) {
        mismatches.push(`Size mismatch for copied asset: src/assets/${rel}`);
      } else {
        verifiedAssets++;
      }
    }
    checks.push({
      name: 'dist-src-assets-parity',
      ok: mismatches.length === 0,
      detail:
        mismatches.length === 0
          ? `Verified ${srcFiles.length} mirrored src/assets file(s)`
          : mismatches.join('; '),
    });
  }

  const totalBytes = fs.existsSync(resolvedOut) ? computeDirBytes(resolvedOut) : 0;
  const sizeOk = totalBytes > 0 && totalBytes <= maxDistBytes;
  const mb = (totalBytes / (1024 * 1024)).toFixed(2);
  const limitMb = (maxDistBytes / (1024 * 1024)).toFixed(1);
  checks.push({
    name: 'dist-bundle-size',
    ok: sizeOk,
    detail: sizeOk
      ? `Total build output ${mb} MB (within ${limitMb} MB publish guard)`
      : `Build output ${mb} MB exceeds ${limitMb} MB publish guard or is empty`,
  });

  const errors = checks.filter((c) => !c.ok).map((c) => `[${c.name}] ${c.detail}`);
  return {
    ok: errors.length === 0,
    checks,
    errors,
    totalBytes,
    verifiedAssets,
  };
}
