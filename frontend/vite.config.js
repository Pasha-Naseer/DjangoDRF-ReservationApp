import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";

const djangoDevServer = process.env.DJANGO_DEV_SERVER || "http://127.0.0.1:8000";
const frontendRoot = fileURLToPath(new URL(".", import.meta.url));
const sharedImageDirectory = fileURLToPath(new URL("../static/images/", import.meta.url));

export default defineConfig({
  esbuild: {
    jsx: "automatic",
  },
  server: {
    fs: {
      allow: [frontendRoot, sharedImageDirectory],
    },
    proxy: {
      "/api": djangoDevServer,
      "/media": djangoDevServer,
      "/static": djangoDevServer,
    },
  },
});
