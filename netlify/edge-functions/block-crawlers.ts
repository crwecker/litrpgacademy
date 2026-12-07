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
// The crawler list lives in src/lib/crawlers.ts; next.config.ts does the same job off Netlify.
// To turn crawling back on, delete this file along with the steps in src/app/robots.ts.

import { CRAWLER_UA } from '../../src/lib/crawlers.ts'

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
