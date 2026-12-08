// Admission control in front of the Next.js server on Fly (one small machine). Loaded with
// `node -r ./guard.cjs server.js` (see Dockerfile): it wraps the request listener Next passes to
// http.createServer, so every check here runs before Next parses, routes or renders anything.
//
// Why: a scraper walks /search?q=<author>&tag=..x6 from many IPs (Dec 2026). Fly's concurrency
// limit counts open connections, so when a client gives up, Fly frees the slot while node keeps
// rendering. On a throttled shared CPU those abandoned renders piled up until the heap ran out.
// Here:
//   1. /search with more than MAX_TAGS tags, a malformed or unknown tag, or an over-long q gets a
//      400 before rendering.
//   2. Each client IP (Fly-Client-IP) gets a per-minute budget, kept in a small LRU; past it, 429.
//   3. At most MAX_INFLIGHT renders (MAX_SEARCH_INFLIGHT for /search) run at once; past that, 429.
//      A render whose client disconnected keeps its slot for ABANDONED_HOLD_MS, because Next
//      may still be rendering it.
//   4. Every /search request is logged with its client IP and user agent, plus every 400 or 429.
// Static files and /robots.txt (the health check) skip the render budget but not the IP budget.
// This file is only used by the Docker image (Fly); Netlify and `next dev` don't load it.

'use strict'

// eslint-disable-next-line @typescript-eslint/no-require-imports -- plain CommonJS preload, not bundled
const http = require('node:http')

const env = (name, fallback) => {
  const value = Number(process.env[name])
  return Number.isFinite(value) && value > 0 ? value : fallback
}

const MAX_INFLIGHT = env('GUARD_MAX_INFLIGHT', 12)
const MAX_SEARCH_INFLIGHT = env('GUARD_MAX_SEARCH_INFLIGHT', 4)
const ABANDONED_HOLD_MS = 15_000
const WINDOW_MS = 60_000
const IP_REQUESTS_PER_WINDOW = env('GUARD_IP_REQUESTS_PER_MIN', 300) // everything, incl. static files
const IP_SEARCHES_PER_WINDOW = env('GUARD_IP_SEARCHES_PER_MIN', 30)
const MAX_TRACKED_IPS = 10_000
const MAX_TAGS = 3 // keep in step with MAX_TAGS in src/components/BookBrowser.tsx
const MAX_QUERY_LENGTH = 100
const TAG_PATTERN = /^[\p{L}\p{N} &'.,/+()-]{1,60}$/u

let inflight = 0
let searchInflight = 0

// Per-IP fixed-window counters. A Map keeps insertion order, so re-inserting on use and evicting
// from the front makes it an LRU.
const clients = new Map()

function countRequest(ip, isSearch, now) {
  let entry = clients.get(ip)
  if (entry && now - entry.start < WINDOW_MS) clients.delete(ip)
  else entry = { start: now, requests: 0, searches: 0 }
  clients.set(ip, entry)
  if (clients.size > MAX_TRACKED_IPS) clients.delete(clients.keys().next().value)
  entry.requests++
  if (isSearch) entry.searches++
  return entry.requests > IP_REQUESTS_PER_WINDOW || (isSearch && entry.searches > IP_SEARCHES_PER_WINDOW)
}

function isStaticPath(path) {
  return (
    path.startsWith('/_next/static/') ||
    path === '/robots.txt' ||
    path === '/favicon.ico' ||
    /\.(?:png|jpe?g|gif|svg|webp|avif|ico|css|js|map|woff2?)$/.test(path)
  )
}

// Why a /search URL is rejected, or undefined if it may render.
function badSearch(params) {
  const tags = params.getAll('tag')
  if (tags.length > MAX_TAGS) return `more than ${MAX_TAGS} tags`
  if (tags.some(tag => !TAG_PATTERN.test(tag))) return 'malformed tag'
  // The app publishes the catalog's tag set once it has loaded it (src/lib/books.ts).
  const known = globalThis.__litrpgKnownTags
  if (known && tags.some(tag => !known.has(tag))) return 'unknown tag'
  if ((params.get('q') ?? '').length > MAX_QUERY_LENGTH) return 'query too long'
  return undefined
}

function reject(res, status, message) {
  res.writeHead(status, {
    'content-type': 'text/plain; charset=utf-8',
    'cache-control': 'no-store',
    'x-robots-tag': 'noindex',
    ...(status === 429 ? { 'retry-after': '30' } : {}),
  })
  res.end(`${message}\n`)
}

function logSearch(ip, req, status, reason) {
  const ua = String(req.headers['user-agent'] ?? '-').slice(0, 200)
  console.log(`[search] status=${status} ip=${ip} ua=${JSON.stringify(ua)}${reason ? ` reason="${reason}"` : ''} url=${req.url.slice(0, 300)}`)
}

function guard(listener) {
  return function guardedListener(req, res) {
    let url
    try {
      url = new URL(req.url ?? '/', 'http://localhost')
    } catch {
      return reject(res, 400, 'Bad request.')
    }
    const path = url.pathname
    const isSearch = path === '/search'
    const ip = String(req.headers['fly-client-ip'] ?? req.socket.remoteAddress ?? 'unknown')

    if (countRequest(ip, isSearch, Date.now())) {
      if (isSearch) logSearch(ip, req, 429, 'ip rate limit')
      return reject(res, 429, 'Too many requests. Please slow down.')
    }
    if (isStaticPath(path)) return listener(req, res)

    if (isSearch) {
      const reason = badSearch(url.searchParams)
      if (reason) {
        logSearch(ip, req, 400, reason)
        return reject(res, 400, `Bad search: ${reason}.`)
      }
    }
    if (inflight >= MAX_INFLIGHT || (isSearch && searchInflight >= MAX_SEARCH_INFLIGHT)) {
      if (isSearch) logSearch(ip, req, 429, 'busy')
      return reject(res, 429, 'The site is busy. Please try again shortly.')
    }

    inflight++
    if (isSearch) searchInflight++
    let released = false
    const release = () => {
      if (released) return
      released = true
      inflight--
      if (isSearch) searchInflight--
    }
    res.once('close', () => {
      if (res.writableFinished) release()
      else setTimeout(release, ABANDONED_HOLD_MS).unref() // Next may still be rendering it
    })
    if (isSearch) res.once('finish', () => logSearch(ip, req, res.statusCode))
    return listener(req, res)
  }
}

const createServer = http.createServer
http.createServer = function guardedCreateServer(...args) {
  const index = args.findIndex(arg => typeof arg === 'function')
  if (index !== -1) args[index] = guard(args[index])
  const server = createServer.apply(this, args)
  // Load the book catalog before traffic arrives rather than under the first wave of it.
  server.once('listening', () => {
    const { port } = server.address()
    http
      .get({ host: '127.0.0.1', port, path: '/search?q=warmup', headers: { 'user-agent': 'litrpg-warmup' } }, res =>
        res.resume(),
      )
      .on('error', () => {})
  })
  return server
}
