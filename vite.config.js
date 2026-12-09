import { defineConfig, loadEnv } from "vite";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");

  return {
    plugins: [tailwindcss()],
    define: {
      "process.env.VITE_API_BASE_URL": JSON.stringify(env.VITE_API_BASE_URL || ""),
      "process.env.VITE_API_URL": JSON.stringify(env.VITE_API_URL || ""),
      "process.env.VITE_CLIENT_URL": JSON.stringify(env.VITE_CLIENT_URL || "")
    },
    server: {
      port: 5173,
      proxy: {
        "/api": {
          target: env.VITE_API_BASE_URL || "https://server-alpha-one-24.vercel.app",
          changeOrigin: true,
          secure: true
        }
      }
    }
  };
});
