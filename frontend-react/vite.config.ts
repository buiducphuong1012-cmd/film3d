import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  // Bản cũ dùng /assets, bản React dùng /app để hai bản chạy song song không lẫn file
  build: { assetsDir: "app" },
  server: {
    port: 5173,
    proxy: { "/api": "http://localhost:3000" },
    fs: { allow: [".."] }, // app.css còn nằm trong frontend/ để hai bản dùng chung
  },
});
