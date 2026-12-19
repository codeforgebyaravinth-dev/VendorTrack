import type { NextConfig } from 'next';

const backendOrigin = process.env.INTERNAL_API_ORIGIN || 'http://127.0.0.1:3001';
const useStandalone = process.env.NEXT_OUTPUT_STANDALONE !== 'false';

const nextConfig: NextConfig = {
  ...(useStandalone ? { output: 'standalone' as const } : {}),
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
