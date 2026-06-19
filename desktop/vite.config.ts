import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  // Load .env.local so VITE_* vars are baked into import.meta.env at build time
  const env = loadEnv(mode, process.cwd(), 'VITE_');

  return {
    plugins: [react()],
    base: './',
    build: {
      outDir: 'dist/renderer',
      emptyOutDir: true,
      rollupOptions: {
        input: {
          main: path.resolve(__dirname, 'index.html'),
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, 'src'),
        '@/components': path.resolve(__dirname, 'src/renderer/components'),
        '@/pages': path.resolve(__dirname, 'src/renderer/pages'),
        '@/hooks': path.resolve(__dirname, 'src/renderer/hooks'),
        '@/utils': path.resolve(__dirname, 'src/shared/utils'),
        '@/types': path.resolve(__dirname, 'src/shared/types'),
      },
    },
    server: {
      port: 5173, // Preferred dev port
      strictPort: false, // Allow fallback to the next available port
    },
    define: {
      'process.env.NODE_ENV': JSON.stringify(process.env.NODE_ENV),
      // Explicitly inject env vars so (import.meta as any)?.env?.VITE_* works at runtime
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(env.VITE_SUPABASE_URL),
      'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(env.VITE_SUPABASE_ANON_KEY),
      'import.meta.env.VITE_API_BASE_URL': JSON.stringify(env.VITE_API_BASE_URL),
    },
  };
}); 