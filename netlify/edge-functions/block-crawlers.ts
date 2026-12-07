// Turns away crawlers at Netlify's edge, before the Next.js server function runs.
//
// Crawling is off for now (see src/app/robots.ts): on the free plan, crawler traffic used up the
// monthly function allowance. robots.txt asks crawlers to stay away, but many ignore it, and every
// page they fetch past the CDN cache is a function invocation. This answers them with a 403 instead.
// It only runs on the routes that reach the server function on a cache miss: book pages (~9k,
// only the top 50 prerendered), profiles, search and the sitemap. Edge functions run before the
// CDN cache, so a catch-all path would add an edge invocation to every page view and prefetch.
// robots.txt, icons and static assets stay reachable.
// Link-preview bots (Slack, Discord, X, Facebook, ...) and fetches a person asks an assistant
// to make (ChatGPT-User, Claude-User, ...) are not on the list.
//
// To turn crawling back on, delete this file along with the steps in src/app/robots.ts.

export const CRAWLER_UA = new RegExp(
  [
    // Search engines
    'Googlebot',
    'Google-InspectionTool',
    'GoogleOther',
    'Google-CloudVertexBot',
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
  path: ['/book/*', '/u/*', '/search', '/sitemap.xml'],
  // If the edge function errors, serve the site rather than failing the request.
  onError: 'bypass',
}
