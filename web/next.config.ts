import type { NextConfig } from 'next';

const backendOrigin = process.env.INTERNAL_API_ORIGIN || 'http://127.0.0.1:3001';

const nextConfig: NextConfig = {
  output: 'standalone',
  async rewrites() {
    return [
      {
        source: '/api/v1/:path*',
        destination: `${backendOrigin}/api/v1/:path*`,
      },
    ];
  },
};

export default nextConfig;
