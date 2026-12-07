// Turns away crawlers at Netlify's edge, before the Next.js server function runs.
//
// Crawling is off for now (see src/app/robots.ts): on the free plan, crawler traffic used up the
// monthly function allowance. robots.txt asks crawlers to stay away, but many ignore it, and every
// page they fetch past the CDN cache is a function invocation. This answers them with a 403 instead.
// robots.txt, icons and static assets are excluded so crawlers can still read the rules.
// Link-preview bots (Slack, Discord, X, Facebook, ...) are not on the list, so shared links still unfurl.
//
// To turn crawling back on, delete this file along with the steps in src/app/robots.ts.

export const CRAWLER_UA = new RegExp(
  [
    // Search engines
    'Googlebot',
    'Google-InspectionTool',
    'GoogleOther',
    'Storebot-Google',
    'bingbot',
    'msnbot',
    'adidxbot',
    'Slurp',
    'DuckDuckBot',
    'Baiduspider',
    'YandexBot',
    'YandexImages',
    'Yandex(?:Mobile)?Bot',
    'Sogou',
    'Applebot',
    'PetalBot',
    'SeznamBot',
    'Yeti',
    'Exabot',
    'Qwantify',
    'MojeekBot',
    'ia_archiver',
    // Ad crawlers
    'AdsBot-Google',
    'Mediapartners-Google',
    // AI crawlers and scrapers
    'GPTBot',
    'OAI-SearchBot',
    'ChatGPT-User',
    'ClaudeBot',
    'Claude-Web',
    'Claude-SearchBot',
    'anthropic-ai',
    'CCBot',
    'PerplexityBot',
    'Bytespider',
    'Amazonbot',
    'meta-externalagent',
    'FacebookBot',
    'Diffbot',
    'Omgilibot',
    'ImagesiftBot',
    'cohere-ai',
    'YouBot',
    'Timpibot',
    // SEO tools
    'AhrefsBot',
    'SemrushBot',
    'MJ12bot',
    'DotBot',
    'DataForSeoBot',
    'BLEXBot',
    'Barkrowler',
    'serpstatbot',
  ].join('|'),
  'i',
)

export default function blockCrawlers(request: Request): Response | undefined {
  const userAgent = request.headers.get('user-agent') ?? ''
  if (!CRAWLER_UA.test(userAgent)) return undefined // continue to the site
  return new Response('Crawling is disabled on this site. See /robots.txt.\n', {
    status: 403,
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': 'no-store',
      'x-robots-tag': 'noindex',
    },
  })
}

export const config = {
  path: '/*',
  excludedPath: [
    '/robots.txt',
    '/favicon.ico',
    '/apple-icon.png',
    '/icon.png',
    '/images/*',
    '/_next/*',
    '/.netlify/*',
  ],
  // If the edge function errors, serve the site rather than failing the request.
  onError: 'bypass',
}
