import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
    plugins: [react()],
    // Keep using the REACT_APP_* variables from existing .env files
    envPrefix: 'REACT_APP_',
    server: { port: 3000 },
    // The backend serves frontend/build
    build: { outDir: 'build' }
});
