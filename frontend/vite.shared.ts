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
      },
    },
  });
}
