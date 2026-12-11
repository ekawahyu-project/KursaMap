import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// For GitHub Pages, set base to '/<repo-name>/'. HashRouter keeps routing static-host safe.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
});
