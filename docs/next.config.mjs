import { createMDX } from 'fumadocs-mdx/next';

const withMDX = createMDX();

// Served at the root of https://unffi.rajaniraiyn.dev. Set a path here to
// deploy under a subpath instead.
const basePath = '';

/** @type {import('next').NextConfig} */
const config = {
  output: 'export',
  reactStrictMode: true,
  basePath,
  assetPrefix: basePath || undefined,
  images: {
    unoptimized: true,
  },
  // Exposed to the browser so the static search client can fetch
  // /api/search at the correct absolute URL under GitHub Pages.
  env: {
    NEXT_PUBLIC_BASE_PATH: basePath,
  },
};

export default withMDX(config);
