import type { NextConfig } from "next";

// `next dev` refuses its dev-only endpoints to any hostname other than
// localhost, and a page loaded through a tunnel then never becomes
// interactive. Hostnames are opt-in through the environment so that no
// tunnel address is committed, e.g.
//   ALLOWED_DEV_ORIGINS=my-tunnel.ngrok-free.dev npm run dev
const allowedDevOrigins = (process.env.ALLOWED_DEV_ORIGINS ?? "")
  .split(",")
  .map((host) => host.trim())
  .filter(Boolean);

const nextConfig: NextConfig = {
  allowedDevOrigins,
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
};

export default nextConfig;
