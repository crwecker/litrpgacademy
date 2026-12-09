#!/usr/bin/env node
// One-off import of published tier lists (the r/litrpg lists) into ExternalTierList and
// ExternalTierEntry, matching each title to a book in our catalog. See src/lib/combined-tiers.ts
// for how the lists are combined.
//
//   node scripts/import-tier-lists.mjs [--data prisma/data/reddit-litrpg-tier-lists.json]
//                                      [--dry-run] [--report path.json] [--prod]
//
// Reads DATABASE_URL (from the environment or .env). Writes only with --prod when DATABASE_URL is
// the PROD_DATABASE_URL endpoint, or when PROD_DATABASE_URL is unset. Re-running is safe: lists are
// keyed by `key`, their entries replaced, and lists of the same source missing from the file are
// deleted. With --dry-run it only matches and reports. The site shows new data after a deploy.
//
// Data file format (JSON):
//   { "collectedFrom": "<post that gathered the lists>", "source": "reddit",
//     "lists": [{ "key": "stable-id", "title": "...", "author": "u/name", "url": "https://...",
//                 "publishedAt": "2025-01-31" (optional), "tiers": ["S", "A", "B", ...] (best first),
//                 "entries": [{ "title": "...", "author": "..." (optional), "tier": "S" }] }] }
//
// Matching, in order; the first rule that yields exactly one book wins, otherwise the entry is
// stored unmatched (bookId null) and listed in the report:
//   alias       prisma/data/tier-list-aliases.json maps a title to a book id (or to null: never
//               match). Used for abbreviations (HWFWM), series whose catalog entry is a first
//               book (Cradle), and titles a fan work in the catalog would otherwise capture.
//   exact       normalized title equals a catalog title.
//   main-title  one title, minus its subtitle (":" or " - ") or as the series in "(X Book 1)",
//               equals the other title in full.
//   fuzzy       edit-distance similarity >= 0.92 to one catalog title, and every other title
//               scores at least 0.05 lower.
// When a rule finds several books, the list's author (if given) narrows them; failing that, one
// book wins only if it has at least 10x the Royal Road followers of every other candidate
// ("dominant"), which separates a series from fan works that reuse its name. Otherwise the entry
// stays unmatched as ambiguous.

import { readFileSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import 'dotenv/config'
import pg from 'pg'

const { values: args } = parseArgs({
  options: {
    data: { type: 'string', default: 'prisma/data/reddit-litrpg-tier-lists.json' },
    aliases: { type: 'string', default: 'prisma/data/tier-list-aliases.json' },
    report: { type: 'string' },
    'dry-run': { type: 'boolean', default: false },
    prod: { type: 'boolean', default: false },
  },
})

const FUZZY_MIN = 0.92
const FUZZY_MARGIN = 0.05
const DOMINANCE = 10

export function normalize(title) {
  return title
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[‘’ʼ`]/g, "'")
    .replace(/&/g, ' and ')
    .replace(/\[[^\]]*\]/g, ' ') // Royal Road tag soup: [LitRPG][Dungeon Crawler]
    .replace(/\(([^)]*)\)/g, ' ')
    .replace(/'/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\b(book|vol|volume|arc|part)\s+\d+$/, '')
    .replace(/^(the|a|an) /, '')
    .trim()
}

// Shorter forms of a title: before a subtitle, and the series in "(Series Book 1)".
export function mainTitles(title) {
  const forms = new Set()
  const subtitle = title.split(/:|\s[-–—]\s/)[0]
  if (subtitle !== title) forms.add(normalize(subtitle))
  const series = title.match(/\(([^)]*?)\s+(?:book|vol\.?|volume)\s*\d+[^)]*\)/i)
  if (series) forms.add(normalize(series[1]))
  forms.delete('')
  return [...forms]
}

function similarity(a, b) {
  if (a === b) return 1
  const m = a.length
  const n = b.length
  if (!m || !n) return 0
  let prev = Array.from({ length: n + 1 }, (_, j) => j)
  for (let i = 1; i <= m; i++) {
    const cur = [i]
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
    prev = cur
  }
  return 1 - prev[n] / Math.max(m, n)
}

function pick(candidates, rawAuthor) {
  const unique = [...new Map(candidates.map(book => [book.id, book])).values()]
  if (unique.length <= 1) return { book: unique[0] }
  if (rawAuthor) {
    const author = normalize(rawAuthor)
    const byAuthor = unique.filter(book => normalize(book.authorName).includes(author) || author.includes(normalize(book.authorName)))
    if (byAuthor.length === 1) return { book: byAuthor[0], note: 'author' }
  }
  const sorted = [...unique].sort((a, b) => b.followers - a.followers)
  if (sorted[0].followers > 0 && sorted[0].followers >= DOMINANCE * sorted[1].followers) return { book: sorted[0], note: 'dominant' }
  return { ambiguous: unique.map(book => book.id) }
}

export function buildMatcher(books, aliases) {
  const byTitle = new Map()
  const byMain = new Map()
  const add = (map, key, book) => map.set(key, [...(map.get(key) ?? []), book])
  for (const book of books) {
    book.norm = normalize(book.title)
    if (book.norm) add(byTitle, book.norm, book)
    for (const form of mainTitles(book.title)) add(byMain, form, book)
  }
  const byId = new Map(books.map(book => [book.id, book]))

  return function match(rawTitle, rawAuthor) {
    const norm = normalize(rawTitle)
    if (norm in aliases) {
      if (aliases[norm] === null) return {} // pinned as not in our catalog
      const book = byId.get(aliases[norm])
      if (!book) throw new Error(`Alias "${norm}" points at missing book ${aliases[norm]}`)
      return { book, method: 'alias' }
    }
    const steps = [
      ['exact', byTitle.get(norm) ?? []],
      // One side's full title equals the other's short form. Two short forms are never compared:
      // "Reborn: Apocalypse" and "Reborn: Wolf Man" are different books.
      ['main-title', [...(byMain.get(norm) ?? []), ...mainTitles(rawTitle).flatMap(form => byTitle.get(form) ?? [])]],
    ]
    let ambiguous
    for (const [method, candidates] of steps) {
      if (!candidates.length) continue
      const result = pick(candidates, rawAuthor)
      if (result.book) return { book: result.book, method: result.note ? `${method}+${result.note}` : method }
      ambiguous ??= result.ambiguous
    }
    if (ambiguous) return { ambiguous }

    let best
    let second = 0
    for (const book of books) {
      if (Math.abs(book.norm.length - norm.length) > norm.length * (1 - FUZZY_MIN) + 1) continue
      const score = similarity(norm, book.norm)
      if (!best || score > best.score) {
        second = best?.score ?? second
        best = { book, score }
      } else if (score > second) second = score
    }
    if (best && best.score >= FUZZY_MIN && best.score - second >= FUZZY_MARGIN) return { book: best.book, method: 'fuzzy' }
    return {}
  }
}

async function main() {
  const url = process.env.DATABASE_URL
  if (!url) throw new Error('DATABASE_URL is not set')
  const host = new URL(url).hostname
  // Neon serves one endpoint as ep-x-pooler.<region> and ep-x.<region>: compare the endpoint.
  const endpoint = hostname => hostname.split('.')[0].replace(/-pooler$/, '')
  const prodUrl = process.env.PROD_DATABASE_URL
  const isProd = prodUrl ? endpoint(new URL(prodUrl).hostname) === endpoint(host) : undefined
  if (!args['dry-run'] && !args.prod) {
    if (isProd) throw new Error(`DATABASE_URL points at production (${host}). Pass --prod to import there.`)
    if (isProd === undefined) throw new Error('PROD_DATABASE_URL is not set, so production cannot be ruled out. Set it, or pass --prod.')
  }
  console.log(`Database: ${host}${isProd ? ' (production)' : ''}${args['dry-run'] ? ', dry run' : ''}`)

  const data = JSON.parse(readFileSync(args.data, 'utf8'))
  const aliasFile = JSON.parse(readFileSync(args.aliases, 'utf8'))
  const aliases = Object.fromEntries(Object.entries(aliasFile.aliases).map(([title, id]) => [normalize(title), id]))

  const client = new pg.Client({ connectionString: url.replace('sslmode=require', 'sslmode=verify-full') })
  await client.connect()
  try {
    const { rows: books } = await client.query(`
      SELECT b.id, b.title, b."authorName", COALESCE(s.followers, 0) AS followers
      FROM "Book" b
      LEFT JOIN (SELECT DISTINCT ON ("bookId") "bookId", followers FROM "BookStats" ORDER BY "bookId", "createdAt" DESC) s
        ON s."bookId" = b.id`)
    const match = buildMatcher(books, aliases)

    const methods = {}
    const unmatched = new Map()
    const lists = []
    let entryCount = 0
    for (const list of data.lists) {
      const entries = []
      const seen = new Map()
      for (const entry of list.entries) {
        const tierIndex = list.tiers.indexOf(entry.tier)
        if (tierIndex < 0) throw new Error(`${list.key}: "${entry.title}" has unknown tier "${entry.tier}"`)
        const rawTitle = entry.title.trim()
        // The same title twice in one list keeps its best (lowest-index) tier.
        const previous = seen.get(rawTitle)
        if (previous) {
          previous.tierIndex = Math.min(previous.tierIndex, tierIndex)
          continue
        }
        const result = match(rawTitle, entry.author)
        const method = result.book ? result.method : result.ambiguous ? 'ambiguous' : 'none'
        methods[method] = (methods[method] ?? 0) + 1
        if (!result.book) {
          const key = normalize(rawTitle)
          const row = unmatched.get(key) ?? { title: rawTitle, lists: 0, candidates: result.ambiguous }
          row.lists += 1
          unmatched.set(key, row)
        }
        const row = { rawTitle, rawAuthor: entry.author ?? null, tierIndex, bookId: result.book?.id ?? null, method: result.book ? method : null, matchedTitle: result.book?.title }
        seen.set(rawTitle, row)
        entries.push(row)
      }
      entryCount += entries.length
      lists.push({ list, entries })
    }

    const matchedBooks = new Set(lists.flatMap(({ entries }) => entries.filter(e => e.bookId).map(e => e.bookId)))
    const report = {
      database: host,
      lists: lists.length,
      entries: entryCount,
      matchedEntries: entryCount - (methods.none ?? 0) - (methods.ambiguous ?? 0),
      matchedBooks: matchedBooks.size,
      methods,
      unmatchedTitles: unmatched.size,
      unmatched: [...unmatched.values()].sort((a, b) => b.lists - a.lists || a.title.localeCompare(b.title)),
      matches: Object.values(
        Object.fromEntries(
          lists.flatMap(({ entries }) =>
            entries.filter(e => e.bookId && e.method !== 'exact').map(e => [e.rawTitle, { raw: e.rawTitle, book: e.bookId, title: e.matchedTitle, method: e.method }]),
          ),
        ),
      ),
    }
    if (args.report) writeFileSync(args.report, JSON.stringify(report, null, 2) + '\n')
    console.log(JSON.stringify({ ...report, unmatched: report.unmatched.slice(0, 40), matches: undefined }, null, 2))

    if (args['dry-run']) return
    await client.query('BEGIN')
    // Lists of this source that are no longer in the data file (e.g. a changed key) go, entries too.
    const removed = await client.query('DELETE FROM "ExternalTierList" WHERE source = $1 AND NOT ("sourceKey" = ANY($2))', [
      data.source,
      data.lists.map(list => list.key),
    ])
    if (removed.rowCount) console.log(`Removed ${removed.rowCount} lists no longer in ${args.data}`)
    for (const { list, entries } of lists) {
      const { rows } = await client.query(
        `INSERT INTO "ExternalTierList" (id, "sourceKey", source, title, author, url, "collectedFrom", tiers, "publishedAt")
         VALUES (gen_random_uuid()::text, $1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT ("sourceKey") DO UPDATE SET source = $2, title = $3, author = $4, url = $5, "collectedFrom" = $6,
           tiers = $7, "publishedAt" = $8, "importedAt" = now()
         RETURNING id`,
        [list.key, data.source, list.title, list.author, list.url, data.collectedFrom ?? null, list.tiers, list.publishedAt ?? null],
      )
      const listId = rows[0].id
      await client.query('DELETE FROM "ExternalTierEntry" WHERE "listId" = $1', [listId])
      // One statement per list: a round trip per entry takes minutes against a remote database.
      await client.query(
        `INSERT INTO "ExternalTierEntry" (id, "listId", "rawTitle", "rawAuthor", "tierIndex", "bookId", "matchMethod")
         SELECT gen_random_uuid()::text, $1, t, a, i, b, m
         FROM unnest($2::text[], $3::text[], $4::int[], $5::text[], $6::text[]) AS e(t, a, i, b, m)`,
        [
          listId,
          entries.map(e => e.rawTitle),
          entries.map(e => e.rawAuthor),
          entries.map(e => e.tierIndex),
          entries.map(e => e.bookId),
          entries.map(e => e.method),
        ],
      )
    }
    await client.query('COMMIT')
    console.log(`Imported ${lists.length} lists and ${entryCount} entries. Deploy to show them.`)
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {})
    throw error
  } finally {
    await client.end()
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(error => {
    console.error(error.message)
    process.exit(1)
  })
}
