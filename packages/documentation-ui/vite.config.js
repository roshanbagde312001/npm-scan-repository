import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './', // the page also works inside another address, like /backend-flow/
  plugins: [react()],
  build: { license: { fileName: 'licenses.md' } }, // the licenses of the packages inside the page
});
