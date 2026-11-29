/** @type {import('next').NextConfig} */
const nextConfig = {
  images: { unoptimized: true },
  serverExternalPackages: ['sharp', 'mongodb'],
  experimental: { serverActions: { bodySizeLimit: '20mb' } },
};
export default nextConfig;
