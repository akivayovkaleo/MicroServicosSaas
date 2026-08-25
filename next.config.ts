import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Empacota só o necessário para rodar: a imagem Docker cai de ~1GB para ~200MB.
  output: 'standalone',
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'firebasestorage.googleapis.com' },
      { protocol: 'https', hostname: 'storage.googleapis.com' },
    ],
  },
  // firebase-admin pulls in optional native deps that must not be bundled.
  serverExternalPackages: ['firebase-admin'],
};

export default nextConfig;
