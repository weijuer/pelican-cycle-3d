import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  copyUnbundledSrcAssets,
  verifyPostBuildIntegrity,
  verifyPreBuildIntegrity,
  verifyServerEsmImports,
} from './buildIntegrity.ts';

const WORKSPACE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function createTempProject(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'pelicycle-integrity-'));
}

test('pre-build integrity passes on the real PeliCycle workspace including Node 22 ESM server imports', () => {
  const report = verifyPreBuildIntegrity(WORKSPACE_ROOT);
  assert.equal(report.ok, true, `Expected pre-build check to pass, got errors: ${report.errors.join(', ')}`);
  assert.ok(report.checks.some((c) => c.name === 'server-esm-imports' && c.ok));
});

test('verifyServerEsmImports catches missing .ts extension in transitive server imports', () => {
  const dir = createTempProject();
  try {
    fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'server.ts'), "import { helper } from './src/a.ts';\nconsole.log(helper);\n");
    fs.writeFileSync(path.join(dir, 'src/a.ts'), "import { val } from './b';\nexport const helper = val;\n");
    fs.writeFileSync(path.join(dir, 'src/b.ts'), 'export const val = 42;\n');

    const res = verifyServerEsmImports(dir, 'server.ts');
    assert.equal(res.ok, false);
    assert.match(res.detail, /without an explicit \.ts\/\.js extension/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('copyUnbundledSrcAssets mirrors nested src/assets files and post-build integrity validates every asset', () => {
  const dir = createTempProject();
  try {
    fs.mkdirSync(path.join(dir, 'src/assets/icons'), { recursive: true });
    fs.mkdirSync(path.join(dir, 'dist/assets'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'src/assets/icons/badge.svg'), '<svg></svg>');
    fs.writeFileSync(path.join(dir, 'dist/assets/index-abc.js'), 'console.log("ok");');
    fs.writeFileSync(path.join(dir, 'dist/assets/index-abc.css'), 'body { margin: 0; }');
    fs.writeFileSync(
      path.join(dir, 'dist/index.html'),
      '<!doctype html><html><head><link rel="stylesheet" href="/assets/index-abc.css"></head><body><script type="module" src="/assets/index-abc.js"></script></body></html>'
    );

    const copied = copyUnbundledSrcAssets(dir, 'dist');
    assert.equal(copied.skipped, false);
    assert.deepEqual(copied.copiedFiles, ['icons/badge.svg']);

    const postOk = verifyPostBuildIntegrity(dir, 'dist');
    assert.equal(postOk.ok, true, postOk.errors.join(', '));
    assert.equal(postOk.verifiedAssets, 3);

    // Corrupt a referenced JS asset and confirm post-build validation catches it
    fs.unlinkSync(path.join(dir, 'dist/assets/index-abc.js'));
    const postMissing = verifyPostBuildIntegrity(dir, 'dist');
    assert.equal(postMissing.ok, false);
    assert.ok(postMissing.errors.some((e) => e.includes('index-abc.js')));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('verifyPostBuildIntegrity rejects oversized build output exceeding publish safeguard', () => {
  const dir = createTempProject();
  try {
    fs.mkdirSync(path.join(dir, 'dist/assets'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'dist/assets/app.js'), 'x'.repeat(2048));
    fs.writeFileSync(
      path.join(dir, 'dist/index.html'),
      '<!doctype html><html><body><script type="module" src="/assets/app.js"></script></body></html>'
    );

    const report = verifyPostBuildIntegrity(dir, 'dist', 1024);
    assert.equal(report.ok, false);
    assert.ok(report.errors.some((e) => e.includes('dist-bundle-size')));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
