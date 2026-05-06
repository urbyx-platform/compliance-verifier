import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    outDir: 'dist',
    target: 'es2022',
    rollupOptions: {
      output: {
        // Stable content-derived hashes so SRI manifests are reproducible
        // for the same source commit.
        entryFileNames: 'verifier.[hash].js',
        assetFileNames: 'assets/[name].[hash][extname]',
      },
    },
  },
  define: {
    // Injected at build time. Empty in dev; populated by CI from the
    // GitHub Actions $GITHUB_SHA on release builds.
    __COMMIT_SHA__: JSON.stringify(process.env.GIT_COMMIT ?? 'dev'),
  },
});
