import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// `vercel dev` define PORT; usamos essa porta para o Vite funcionar atrás do proxy.
export default defineConfig({
  plugins: [react()],
  server: { port: Number(process.env.PORT) || 5173 },
});
