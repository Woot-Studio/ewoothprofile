import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const allowedHosts = process.env.VITE_ALLOWED_HOSTS
  ?.split(",")
  .map((host) => host.trim())
  .filter(Boolean);

const hostConfig = allowedHosts?.length ? { allowedHosts } : {};

export default defineConfig({
  base: process.env.VITE_BASE || "/",
  plugins: [react()],
  server: {
    host: "127.0.0.1",
    port: 4317,
    strictPort: true,
    ...hostConfig,
  },
  preview: {
    host: "127.0.0.1",
    port: 4317,
    strictPort: true,
    ...hostConfig,
  },
});
