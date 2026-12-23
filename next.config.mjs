import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const buildIdValue =
  process.env.NEXT_PUBLIC_BUILD_ID || `pm-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`;

const nextConfig = {
  reactStrictMode: true,
  swcMinify: true,
  poweredByHeader: false,
  compress: true,
  trailingSlash: false,
  env: {
    NEXT_PUBLIC_BUILD_ID: buildIdValue,
  },
  generateBuildId: async () => buildIdValue,
  experimental: {
    // Only optimize CSS during production builds; in development critters parses unminified CSS on every request and hangs the compiler
    optimizeCss: process.env.NODE_ENV === 'production',
    optimizePackageImports: ['lucide-react'],
  },
  images: {
    loader: 'custom',
    loaderFile: './src/lib/image-loader.ts',
    deviceSizes: [640, 750, 1440, 1920],
    imageSizes: [384, 640],
    formats: ['image/webp'],
    minimumCacheTTL: 31536000,
    localPatterns: [
      {
        pathname: '/uploads/**',
      },
      {
        pathname: '/images/**',
      },
    ],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'plusmoments.vn',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      {
        protocol: 'https',
        hostname: 'res.cloudinary.com',
      },
      {
        protocol: 'https',
        hostname: 'plus.unsplash.com',
      },
    ],
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
          {
            key: 'X-DNS-Prefetch-Control',
            value: 'on',
          },
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
          {
            key: 'Cross-Origin-Opener-Policy',
            value: 'same-origin',
          },
        ],
      },
      {
        source: '/admin/:path*',
        headers: [
          {
            key: 'Cross-Origin-Opener-Policy',
            value: 'same-origin-allow-popups',
          },
        ],
      },
      {
        source: '/fonts/(.*)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: '/pricing',
        destination: '/bang-gia',
        permanent: true,
      },
      {
        source: '/pricing/:slug*',
        destination: '/bang-gia',
        permanent: true,
      },
      {
        source: '/packages',
        destination: '/bang-gia',
        permanent: true,
      },
      {
        source: '/packages/:slug*',
        destination: '/bang-gia',
        permanent: true,
      },
      {
        source: '/goi-dich-vu',
        destination: '/bang-gia',
        permanent: true,
      },
      {
        source: '/goi-dich-vu/:slug*',
        destination: '/bang-gia/:slug*',
        permanent: true,
      },
      {
        source: '/dich-vu',
        destination: '/bang-gia',
        permanent: true,
      },
      {
        source: '/dich-vu/:slug*',
        destination: '/bang-gia/:slug*',
        permanent: true,
      },
      {
        source: '/albums',
        destination: '/bo-suu-tap',
        permanent: true,
      },
      {
        source: '/albums/:slug*',
        destination: '/bo-suu-tap/:slug*',
        permanent: true,
      },
      {
        source: '/portfolio',
        destination: '/bo-suu-tap',
        permanent: true,
      },
      {
        source: '/portfolio/:slug*',
        destination: '/bo-suu-tap/:slug*',
        permanent: true,
      },
      {
        source: '/contact',
        destination: '/lien-he',
        permanent: true,
      },
      {
        source: '/contact/:slug*',
        destination: '/lien-he',
        permanent: true,
      },
      {
        source: '/about',
        destination: '/lien-he',
        permanent: true,
      },
      {
        source: '/about/:slug*',
        destination: '/lien-he',
        permanent: true,
      },
      {
        source: '/handbook',
        destination: '/blog',
        permanent: true,
      },
      {
        source: '/handbook/:slug*',
        destination: '/blog/:slug*',
        permanent: true,
      },
      {
        source: '/cam-nang',
        destination: '/blog',
        permanent: true,
      },
      {
        source: '/cam-nang/:slug*',
        destination: '/blog/:slug*',
        permanent: true,
      },
    ];
  },
  async rewrites() {
    return [
      // Google Ads Dedicated Landing Pages & Conversion Thank You Pages
      { source: '/thank-you', destination: '/cam-on' },
      { source: '/dat-lich-thanh-cong', destination: '/cam-on' },
      { source: '/khuyen-mai', destination: '/uu-dai' },
      { source: '/landing-page', destination: '/uu-dai' },
      { source: '/lp', destination: '/uu-dai' },
      { source: '/lp/:slug*', destination: '/uu-dai' },
    ];
  },
  webpack: (config, { isServer }) => {
    if (!isServer) {
      const emptyPolyfillPath = path.resolve(__dirname, 'src/lib/empty-polyfill.js');
      const polyfillModulePath = path.resolve(
        __dirname,
        'node_modules/next/dist/build/polyfills/polyfill-module.js'
      );

      config.resolve.alias = {
        ...config.resolve.alias,
        'next/dist/build/polyfills/polyfill-module': emptyPolyfillPath,
        'next/dist/build/polyfills/polyfill-module.js': emptyPolyfillPath,
        [polyfillModulePath]: emptyPolyfillPath,
      };
    }
    return config;
  },
};

export default nextConfig;

