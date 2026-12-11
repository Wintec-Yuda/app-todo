import path from 'node:path';
import { loadEnvConfig } from '@next/env';
import type { NextConfig } from 'next';

// Next selalu dijalankan dari apps/web (npm run dev/build), jadi folder utama repo dua tingkat di atasnya.
const repoRoot = path.resolve(process.cwd(), '../..');

// Saat ngoding, .env ada di folder utama repo. Di Docker, NEXT_PUBLIC_API_URL datang dari build arg.
loadEnvConfig(repoRoot);

const nextConfig: NextConfig = {
  output: 'standalone',
  outputFileTracingRoot: repoRoot,
  poweredByHeader: false,
  transpilePackages: ['@app-todo/shared'],
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ];
  },
};

export default nextConfig;
