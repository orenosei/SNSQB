import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  define: { global: "globalThis" },
  server: {
    // The upstream permits the local origin on 5173. A silent port fallback breaks login.
    port: 5173,
    strictPort: true,
    proxy: {
      "/api/v1": {
        target: "https://snsqb.duckdns.org",
        changeOrigin: true,
        ws: true,
        configure(proxy) {
          proxy.on("proxyReq", (outgoing, request) => {
            const isRefreshOrLogout = request.method === "POST" &&
              /^\/api\/v1\/auth\/(refresh|logout)(?:\?|$)/.test(request.url ?? "");
            const refresh = request.headers.cookie?.split(";").map(value => value.trim())
              .find(value => value.startsWith("refreshToken="));
            outgoing.removeHeader("cookie");
            if (isRefreshOrLogout && refresh) outgoing.setHeader("Cookie", refresh);
          });
          proxy.on("proxyReqWs", outgoing => outgoing.removeHeader("cookie"));
        },
      },
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          realtime: ["@stomp/stompjs", "sockjs-client"],
          vendor: [
            "react",
            "react-dom",
            "react-router",
            "@tanstack/react-query",
            "axios",
          ],
        },
      },
    },
  },
});
