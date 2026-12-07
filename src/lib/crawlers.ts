// Crawler user agents turned away while crawling is off (see src/app/robots.ts). Used by the
// user-agent redirect in next.config.ts (Vercel) and netlify/edge-functions/block-crawlers.ts (Netlify).
// Tokens are matched case-sensitively by next.config.ts, so keep each one's real casing.
// Link-preview bots (Slack, Discord, X, Facebook, ...) and fetches a person asks an assistant to
// make (ChatGPT-User, Claude-User, ...) are deliberately not on the list.
export const CRAWLER_TOKENS = [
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
  'Sogou web spider',
  'Applebot',
  'PetalBot',
  'SeznamBot',
  'Yeti',
  'Exabot',
  'Qwantify',
  'Qwantbot',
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
  'omgili',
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
]

// Case-insensitive, for code that tests a user agent itself.
export const CRAWLER_UA = new RegExp(CRAWLER_TOKENS.join('|'), 'i')
