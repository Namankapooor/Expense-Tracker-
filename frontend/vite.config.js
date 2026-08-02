import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * The build lands in `frontend/dist`, which the Express app serves as static
 * files — so `npm start` in backend/ hands out the built UI and the API from a
 * single origin, and the browser never makes a cross-origin request.
 *
 * `npm run dev` instead serves the UI from Vite (for hot reload) and proxies
 * the API paths through to the backend on :3000, so the same relative URLs
 * (`/expenses`, `/health`) work in both modes and the client never needs to
 * know which one it is running under.
 */
const API_PATHS = ['/expenses', '/health', '/api'];

// Matches the backend's own default. Override when the API is on another port:
//   API_URL=http://localhost:4000 npm run dev
const API_URL = process.env.API_URL || 'http://localhost:3000';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: Object.fromEntries(
      API_PATHS.map((path) => [path, { target: API_URL, changeOrigin: true }]),
    ),
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
