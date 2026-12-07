/** @type {import('next').NextConfig} */
const { readdirSync } = require('node:fs')
const { join } = require('node:path')
function imagePatterns(directory, prefix = '') {
 return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
  const name = `${prefix}/${entry.name}`
  return entry.isDirectory() ? imagePatterns(join(directory, entry.name), name) : /\.(png|jpe?g|webp|avif|gif|svg|ico)$/i.test(name) && !/author(?:signature|header)|^\/(?:signature|BL|tinymce)\//i.test(name) ? [{ pathname: name }] : []
 })
}
const isProd = process.env.NODE_ENV === 'production'

const nextConfig = {
  productionBrowserSourceMaps: false,
  distDir: process.env.NEXT_DIST_DIR || '.next',
  reactStrictMode: true,
  images: {
    localPatterns: imagePatterns(join(__dirname, 'public')),
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 60,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      {
        protocol: 'http',
        hostname: 'localhost',
        port: '8080',
      },
      {
        protocol: 'https',
        hostname: 'res.cloudinary.com',
      },
    ],
  },
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: '/api/proxy/:path*',
      },
    ]
  },
  async headers() {
    return [
      {
        source: '/api/:path*',
        headers: [
          { key: 'Cache-Control', value: 'no-store' },
        ],
      },
      {
        source: '/_next/static/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: isProd
              ? 'public, max-age=31536000, immutable'
              : 'no-store, no-cache, must-revalidate, proxy-revalidate',
          },
        ],
      },
      {
        source: '/_next/image/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=86400' },
        ],
      },
      {
        source: '/icon-image/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=2592000, stale-while-revalidate=86400' },
        ],
      },
      {
        source: '/landing-image/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=2592000, stale-while-revalidate=86400' },
        ],
      },
      {
        source: '/tinymce/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=2592000, stale-while-revalidate=86400' },
        ],
      },
    ]
  },

}

module.exports = nextConfig
