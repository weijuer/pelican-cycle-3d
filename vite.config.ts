import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig, type Plugin } from 'vite';
import {
  copyUnbundledSrcAssets,
  verifyPostBuildIntegrity,
  verifyPreBuildIntegrity,
} from './scripts/buildIntegrity.ts';

const ROOT_DIR = path.dirname(fileURLToPath(import.meta.url));

function createBuildIntegrityPlugin(): Plugin {
  let resolvedOutDir = 'dist';

  return {
    name: 'pelicycle-assets-and-integrity',
    apply: 'build',
    configResolved(config) {
      resolvedOutDir = config.build.outDir || 'dist';
    },
    buildStart() {
      const preReport = verifyPreBuildIntegrity(ROOT_DIR);
      if (!preReport.ok) {
        throw new Error(
          `[Build Integrity] Pre-build check failed:\n- ${preReport.errors.join('\n- ')}`
        );
      }
    },
    closeBundle(error?: Error) {
      if (error) {
        return;
      }
      // Copies src/assets into <outDir>/src/assets so root-relative URLs like
      // "/src/assets/images/..." resolve reliably in production builds.
      const copyResult = copyUnbundledSrcAssets(ROOT_DIR, resolvedOutDir);
      const postReport = verifyPostBuildIntegrity(ROOT_DIR, resolvedOutDir);
      if (!postReport.ok) {
        throw new Error(
          `[Build Integrity] Post-build check failed:\n- ${postReport.errors.join('\n- ')}`
        );
      }
      const mb = ((postReport.totalBytes ?? 0) / (1024 * 1024)).toFixed(2);
      const copiedSummary = copyResult.skipped
        ? '0 unbundled src/assets'
        : `${copyResult.copiedFiles.length} unbundled src/assets copied`;
      console.log(
        `[Build Integrity] Verified ${postReport.verifiedAssets ?? 0} output asset(s) (${copiedSummary}), total ${mb} MB.`
      );
    },
  };
}

export default defineConfig(() => {
  return {
    base: '/',
    plugins: [react(), tailwindcss(), createBuildIntegrityPlugin()],
    resolve: {
      alias: {
        '@': ROOT_DIR,
      },
    },
    build: {
      outDir: 'dist',
      copyPublicDir: false,
      chunkSizeWarningLimit: 900,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules/three/')) {
              return 'vendor-three';
            }
            if (id.includes('node_modules/react/') || id.includes('node_modules/react-dom/')) {
              return 'vendor-react';
            }
          },
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
