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
  'PetalBot',
  'serpstatbot',
]

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: '*', allow: '/', disallow: ['/search', '/signin', '/me', '/auth/'] },
      { userAgent: BLOCKED_CRAWLERS, disallow: '/' },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  }
}
