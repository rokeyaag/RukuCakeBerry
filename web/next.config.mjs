/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ["node:sqlite"],
  images: {
    unoptimized: true,
  },
  webpack: (config, { dev }) => {
    if (dev) {
      // Avoid flaky Windows PackFileCacheStrategy read/write UNKNOWN errors
      config.cache = { type: "memory" };
    }
    return config;
  },
};

export default nextConfig;
