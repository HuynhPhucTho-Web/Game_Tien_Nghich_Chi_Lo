import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    port: 5173,
    host: true,
    proxy: {
      '/socket.io': {
        target: 'http://localhost:3000',
        ws: true
      },
      '/api': {
        target: 'http://localhost:3000'
      }
    }
  },
  build: {
    target: 'esnext',
    chunkSizeWarningLimit: 650,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) return 'three';
          if (
            id.includes('node_modules/@firebase/firestore') ||
            id.includes('node_modules/firebase/firestore') ||
            id.includes('node_modules/@grpc') ||
            id.includes('node_modules/protobufjs') ||
            id.includes('node_modules/@protobufjs')
          ) {
            return 'firebase-firestore';
          }
          if (id.includes('node_modules/firebase') || id.includes('node_modules/@firebase')) {
            return 'firebase-core';
          }
          if (id.includes('node_modules/socket.io-client') || id.includes('node_modules/socket.io-parser') || id.includes('node_modules/engine.io-client')) return 'network';
          if (id.includes('procedural-terrains')) return 'terrain';
          if (
            id.includes('/client/src/world/') ||
            id.includes('\\client\\src\\world\\') ||
            id.includes('/client/src/gfx/') ||
            id.includes('\\client\\src\\gfx\\')
          ) {
            return 'world-gfx';
          }
        }
      }
    }
  }
});
