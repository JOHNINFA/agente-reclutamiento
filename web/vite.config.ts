import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// En desarrollo, todo lo que empiece por /api se reenvía al backend de Node
// (npm run api, puerto 3000). Así el navegador cree que todo es un solo sitio
// y no hay que configurar CORS.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { "/api": "http://localhost:3000" },
  },
});
