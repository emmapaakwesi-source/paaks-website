import type { NextConfig } from 'next';
// Public GA4 stream for production exports. An explicit empty override disables it.
if (process.env.NODE_ENV === 'production') {
  process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ??= 'G-LHG0RWV5QK';
}

const nextConfig: NextConfig = { output: 'export', images: { unoptimized: true } };
export default nextConfig;
