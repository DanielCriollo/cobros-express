import type { NextConfig } from "next";

// En desarrollo, /api se reenvía a la API local (puerto 3000).
// En producción, nginx manda /api a la API y lo demás al panel.
const API_URL = process.env.API_URL ?? "http://localhost:3000";

const nextConfig: NextConfig = {
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    return process.env.NODE_ENV === "production"
      ? []
      : [{ source: "/api/:path*", destination: `${API_URL}/api/:path*` }];
  },
};

export default nextConfig;
