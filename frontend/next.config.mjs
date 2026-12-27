/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  compress: false, // مهم عشان التحديثات اللحظية (SSE) توصل فورًا
  devIndicators: false,
};
export default nextConfig;
