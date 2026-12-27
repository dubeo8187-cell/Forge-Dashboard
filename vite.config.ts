import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { liveOpeningsPlugin } from './server/liveOpeningsPlugin.ts';

export default defineConfig({
  plugins: [react(), tailwindcss(), liveOpeningsPlugin()],
  server: {
    port: 5173,
    open: false,
  },
});
