import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  // xfwd: the API counts failed sign-ins by the caller's address, as behind Nginx.
  server: { proxy: { '/api': { target: 'http://localhost:3000', xfwd: true } } },
});
