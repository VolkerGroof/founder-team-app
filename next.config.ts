import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Hide the Next.js developer button (bottom left) — it only exists in local development
  devIndicators: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
