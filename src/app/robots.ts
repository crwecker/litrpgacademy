import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/site'

// AI training and SEO-tool crawlers fetch every page without sending readers back, and each uncached page
// costs a server render. Search engines stay welcome.
const BLOCKED_CRAWLERS = [
  'GPTBot',
  'CCBot',
  'ClaudeBot',
  'anthropic-ai',
  'Google-Extended',
  'Applebot-Extended',
  'Bytespider',
  'Amazonbot',
  'meta-externalagent',
  'PerplexityBot',
  'Diffbot',
  'Omgilibot',
  'ImagesiftBot',
  // SEO-tool crawlers: they walk all ~9k book pages for backlink indexes and send no readers.
  // On Netlify's free plan every uncached page they hit is a function invocation.
  'AhrefsBot',
  'SemrushBot',
  'MJ12bot',
  'DotBot',
  'DataForSeoBot',
  'BLEXBot',
  'Barkrowler',
  'serpstatbot',
]

// Crawling is switched off while the site is on Netlify's free plan: crawler traffic alone used up
// the monthly function allowance (Dec 2026). next.config.ts also sends `X-Robots-Tag: noindex`.
// Known crawlers that ignore this file are turned away by netlify/edge-functions/block-crawlers.ts
// (403, Netlify) and the user-agent redirect in next.config.ts (everywhere else, e.g. Fly).
// To turn crawling back on, set this to true, remove that header, the redirect and the edge function.
const CRAWLING_ENABLED = false

export default function robots(): MetadataRoute.Robots {
  if (!CRAWLING_ENABLED) return { rules: [{ userAgent: '*', disallow: '/' }] }
  return {
    rules: [
      { userAgent: '*', allow: '/', disallow: ['/search', '/signin', '/me', '/auth/'] },
      { userAgent: BLOCKED_CRAWLERS, disallow: '/' },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  }
}
