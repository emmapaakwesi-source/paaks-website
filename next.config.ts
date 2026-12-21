import type { NextConfig } from 'next';
// Keep tracking off for the design-only release, including builds with a GA4 environment override.
process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID = 'disabled';

const nextConfig: NextConfig = { output: 'export', images: { unoptimized: true } };
export default nextConfig;
