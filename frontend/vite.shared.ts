import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export type Persona = 'cliente' | 'farmacia' | 'admin' | 'estafeta';

export function personaConfig(persona: Persona, port: number) {
  return defineConfig({
    plugins: [react()],
    define: {
      'import.meta.env.VITE_PERSONA': JSON.stringify(persona),
    },
    server: {
      port,
      proxy: {
        '/api': { target: 'http://localhost:3000', changeOrigin: true },
        // WebSocket (Socket.IO) — ws:true encaminha o upgrade de HTTP p/ WS
        '/socket.io': { target: 'http://localhost:3000', changeOrigin: true, ws: true },
      },
    },
  });
}
