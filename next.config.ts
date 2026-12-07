import type { NextConfig } from 'next'
import { CRAWLER_TOKENS } from './src/lib/crawlers'

// Crawling is off (see src/app/robots.ts). Known crawlers asking for a page that may need a server
// render are sent to /robots.txt instead, before any rendering. This is what blocks them on Fly
// (one Node server); on Netlify the edge function in netlify/edge-functions/ answers them with a
// 403 first. Next anchors `has` values, hence the surrounding `.*`; matching is case-sensitive.
const CRAWLER_UA_HEADER = { type: 'header' as const, key: 'user-agent', value: `.*(?:${CRAWLER_TOKENS.join('|')}).*` }
const CRAWLER_BLOCKED_PATHS = ['/book/:path*', '/u/:path*', '/search', '/sitemap.xml']

const nextConfig: NextConfig = {
  // A self-contained server (.next/standalone/server.js) for the Docker image Fly runs. Netlify's
  // runtime builds standalone output too, so this doesn't change the Netlify build.
  output: 'standalone',
  cacheComponents: true,
  partialPrefetching: true,
  // Bots on this list bypass the prerendered page and get a fresh, uncacheable server render on
  // every request, i.e. one Netlify function invocation per hit. Next's default list also has the
  // search crawlers (Bingbot, Yandex, Applebot, Baidu, AdsBot-Google, Google-InspectionTool, ...),
  // which walk all ~9k book pages; they now get the cached HTML like everyone else. Prerendered
  // pages already carry their metadata in <head>. Book and profile pages outside the build stream
  // it into <body> on an uncached render, so a crawler's first visit may miss it.
  // Link-preview bots stay: they only fetch when someone shares a link and need <head> tags then.
  htmlLimitedBots:
    /Twitterbot|facebookexternalhit|facebookcatalog|LinkedInBot|Slackbot|Discordbot|WhatsApp|SkypeUriPreview|redditbot|vkShare|quora link preview|tumblr|bitlybot|TelegramBot|Pinterestbot|Mastodon|Bluesky|Cardyb|Iframely|Embedly|BingPreview/,
  images: {
    // Object form (not new URL(...)) so cover URLs with a ?time= cache-buster are allowed.
    remotePatterns: [
      { protocol: 'https', hostname: 'www.royalroadcdn.com', pathname: '/public/**' },
      { protocol: 'https', hostname: 'm.media-amazon.com', pathname: '/images/**' },
    ],
  },
  // Crawling is off for now (see src/app/robots.ts); this also drops pages already indexed.
  // Remove to let search engines index the site again.
  async headers() {
    return [{ source: '/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] }]
  },
  // Routes from the 2025 app that no longer exist.
  async redirects() {
    return [
      ...CRAWLER_BLOCKED_PATHS.map(source => ({ source, has: [CRAWLER_UA_HEADER], destination: '/robots.txt', permanent: false })),
      { source: '/community-favorites', destination: '/search?sort=community', permanent: true },
      // Filtered browse URLs moved to /search so /books and realm pages can stay static.
      ...['q', 'tag', 'sort', 'page'].flatMap(key => [
        { source: '/books', has: [{ type: 'query' as const, key }], destination: '/search', permanent: true },
        { source: '/realm/:realm', has: [{ type: 'query' as const, key }], destination: '/search?realm=:realm', permanent: true },
      ]),
      { source: '/academy', destination: '/', permanent: true },
      { source: '/add-book', destination: '/books', permanent: false },
      { source: '/my-tiers', destination: '/me', permanent: false },
      { source: '/my-reviews', destination: '/me', permanent: false },
      { source: '/signup', destination: '/signin', permanent: false },
      { source: '/auth', destination: '/signin', permanent: false },
      // Old magic links stored unhashed tokens; send them to request a new one.
      { source: '/verify', destination: '/signin?error=expired', permanent: false },
    ]
  },
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
}

export default nextConfig
