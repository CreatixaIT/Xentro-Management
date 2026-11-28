/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [],
  },
  turbopack: {
    root: __dirname,
  },
  allowedDevOrigins: ['127.0.0.1'],
};

module.exports = nextConfig;
