import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
  },
  build: {
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three/')) return 'vendor-three';
          if (id.includes('node_modules/mapbox-gl/')) return 'vendor-mapbox';
          if (id.includes('node_modules/lucide-react/')) return 'vendor-icons';
          if (id.includes('node_modules/gsap/') || id.includes('node_modules/suncalc/')) {
            return 'vendor-motion';
          }
          if (id.includes('node_modules/react/') || id.includes('node_modules/react-dom/')) {
            return 'vendor-react';
          }
          if (
            id.includes('SceneExplorerMode') ||
            id.includes('sceneExplorerBuilders') ||
            id.includes('sceneExplorerGardens') ||
            id.includes('sceneExplorerOcean') ||
            id.includes('sceneExplorerPolar')
          ) {
            return 'chunk-scene-explorer';
          }
        },
      },
    },
  },
});
