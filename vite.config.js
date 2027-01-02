import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// FitCount uses plain JavaScript (.js) files that contain JSX.
// Configure both Babel (@vitejs/plugin-react) and esbuild so JSX inside .js
// works in dev, build, and dependency pre-bundling.
export default defineConfig({
  plugins: [
    react({
      include: /\.(js|jsx)$/,
    }),
  ],
  esbuild: {
    loader: 'jsx',
    // Match both Windows (\) and POSIX (/) path separators.
    include: /[\\/]src[\\/].*\.js$/,
    // Vite defaults esbuild.exclude to /\.js$/; overriding it allows JSX in .js.
    exclude: [],
  },
  optimizeDeps: {
    esbuildOptions: {
      loader: {
        '.js': 'jsx',
      },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      output: {
        // Split charting and React libraries into small cached vendor chunks.
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (
            id.includes('/recharts/') ||
            id.includes('/d3-') ||
            id.includes('/victory-vendor/') ||
            id.includes('\\recharts\\') ||
            id.includes('\\d3-') ||
            id.includes('\\victory-vendor\\')
          ) {
            return 'charts';
          }
          if (id.includes('/@supabase/') || id.includes('\\@supabase\\')) {
            return 'supabase';
          }
          return 'vendor';
        },
      },
    },
  },
});
