import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
    plugins: [react()],
    server: {
        port: 3000,
        // The login cookie only works when the pages and the backend share an address,
        // so "npm start" passes requests on to the backend
        proxy: { '/backend': process.env.BACKEND_URL ?? 'http://localhost:80' }
    },
    // The backend serves frontend/build
    build: { outDir: 'build' }
});
