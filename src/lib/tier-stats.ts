import 'server-only'
import { cacheLife, cacheTag } from 'next/cache'
import { coverOrNull, TIERS, type Tier } from './books'
import { db } from './db'

// Per-book statistics over every tier list (imported r/litrpg lists and readers here), for the
// "Most listed" and "Divisive" views. One read of the rankings per revalidation, like the combined
// tier list; the pages that show them are prerendered. Only the top of each view is kept, so the
// cached value stays small.

export const MOST_LISTED_LIMIT = 60
export const DIVISIVE_LIMIT = 40
// Below this many lists a spread says little: one outlier swings it.
export const DIVISIVE_MIN_LISTS = 10

export interface BookTierStat {
  id: string
  title: string
  authorName: string
  coverUrl: string | null
  lists: number
  reddit: number
  readers: number
  // Rankings per tier, SSS..F.
  counts: Record<Tier, number>
  // The average tier, and the standard deviation of the rankings in tiers (0 = everyone agrees).
  meanTier: Tier
  spread: number
}

export interface TierStats {
  mostListed: BookTierStat[]
  divisive: BookTierStat[]
}

export async function getTierStats(): Promise<TierStats> {
  'use cache'
  cacheLife('days')
  cacheTag('books', 'community', 'tier-lists')

  const rows = await db.bookTier.findMany({
    where: { tier: { not: null } },
    select: { bookId: true, tier: true, user: { select: { importSource: true } } },
  })
  const books = new Map<string, { counts: Record<Tier, number>; reddit: number; sum: number; sumSq: number; n: number }>()
  for (const row of rows) {
    const index = TIERS.indexOf(row.tier!)
    const book = books.get(row.bookId) ?? {
      counts: Object.fromEntries(TIERS.map(tier => [tier, 0])) as Record<Tier, number>,
      reddit: 0,
      sum: 0,
      sumSq: 0,
      n: 0,
    }
    book.counts[row.tier!]++
    if (row.user.importSource) book.reddit++
    book.sum += index
    book.sumSq += index * index
    book.n++
    books.set(row.bookId, book)
  }

  const stats = [...books].map(([id, book]) => {
    const mean = book.sum / book.n
    // Sample standard deviation in tiers.
    const variance = book.n > 1 ? (book.sumSq - book.n * mean * mean) / (book.n - 1) : 0
    return {
      id,
      lists: book.n,
      reddit: book.reddit,
      readers: book.n - book.reddit,
      counts: book.counts,
      meanTier: TIERS[Math.round(mean)],
      spread: Math.sqrt(Math.max(0, variance)),
    }
  })
  const mostListed = [...stats].sort((a, b) => b.lists - a.lists || a.id.localeCompare(b.id)).slice(0, MOST_LISTED_LIMIT)
  const divisive = stats
    .filter(stat => stat.lists >= DIVISIVE_MIN_LISTS)
    .sort((a, b) => b.spread - a.spread || b.lists - a.lists || a.id.localeCompare(b.id))
    .slice(0, DIVISIVE_LIMIT)

  const info = new Map(
    (
      await db.book.findMany({
        where: { id: { in: [...new Set([...mostListed, ...divisive].map(stat => stat.id))] } },
        select: { id: true, title: true, authorName: true, coverUrl: true },
      })
    ).map(book => [book.id, book]),
  )
  const withInfo = (list: typeof stats): BookTierStat[] =>
    list.flatMap(stat => {
      const book = info.get(stat.id)
      return book ? [{ ...stat, title: book.title, authorName: book.authorName, coverUrl: coverOrNull(book.coverUrl) }] : []
    })
  return { mostListed: withInfo(mostListed), divisive: withInfo(divisive) }
}
