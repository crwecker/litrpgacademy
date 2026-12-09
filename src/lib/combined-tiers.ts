import 'server-only'
import { cacheLife, cacheTag } from 'next/cache'
import { coverOrNull, TIERS } from './books'
import { db } from './db'

// The combined tier list: one S-to-D list built from every ranking we have.
//
// Sources. Each imported tier list (ExternalTierList, e.g. the r/litrpg lists) is one list on its
// own tier scale. Each reader on this site who has ranked at least one book is one list on the
// site's 9-step scale (SSS..F).
//
// Method.
// 1. Position score. In a list with n tiers, a book in tier i (0 = best) scores 1 - i/(n-1), so the
//    top tier is 1 and the bottom tier 0 whatever the list's labels. This normalises lists with
//    different scales (S..F, SSS..F, 1..10) onto the same 0..1 range.
// 2. One vote per list. If a list places a book more than once (two editions, say), its scores
//    are averaged and it still counts as one list.
// 3. Minimum appearances. A book needs MIN_LISTS lists to be placed at all; below that, one
//    enthusiastic list would decide its tier.
// 4. Shrinkage. A book's score is its average pulled toward the average of all placements, with
//    the weight of PRIOR_LISTS lists: (sum + PRIOR_LISTS * prior) / (lists + PRIOR_LISTS). A book
//    ranked S on 4 lists then sits below one ranked S on 40, and a single harsh or generous list
//    moves a rarely ranked book less. (The source post itself only placed series on 10+ lists.)
// 5. Buckets. Placed books are sorted by that score and cut by rank: the top 10% are S, then 20% A,
//    30% B, 25% C and 15% D. Cutting by rank rather than by fixed scores keeps the shape of a tier
//    list whatever the lists' grading habits.
//
// Cost. This runs inside 'use cache' and is computed once per revalidation, never per request:
// ranking, unranking or removing a book calls revalidateTag('community') (src/app/actions/shelf.ts),
// and the imported data only changes when the import is re-run, followed by a deploy. The pages
// that show it are prerendered.

export const MIN_LISTS = 5
export const PRIOR_LISTS = 10
export const COMBINED_TIERS = ['S', 'A', 'B', 'C', 'D'] as const
export type CombinedTier = (typeof COMBINED_TIERS)[number]
// Share of placed books per tier, best first; adds up to 1.
const TIER_SHARES: Record<CombinedTier, number> = { S: 0.1, A: 0.2, B: 0.3, C: 0.25, D: 0.15 }

export interface Placement {
  // A list key ('ext:<listId>' or 'user:<userId>') and the book's position score in that list.
  list: string
  bookId: string
  score: number
  external: boolean
}

export interface CombinedBook {
  id: string
  title: string
  authorName: string
  coverUrl: string | null
  score: number
  lists: number
  externalLists: number
  readers: number
}

export interface CombinedTierList {
  tiers: { tier: CombinedTier; books: CombinedBook[] }[]
  placedBooks: number
  externalLists: number
  readers: number
}

export function positionScore(tierIndex: number, tierCount: number): number {
  return tierCount > 1 ? 1 - tierIndex / (tierCount - 1) : 1
}

type Scored = Omit<CombinedBook, 'title' | 'authorName' | 'coverUrl'>

// Steps 2-5 above, without the database: returns placed books by tier, best first.
export function combine(placements: Placement[]): Record<CombinedTier, Scored[]> {
  // Step 2: one averaged score per (list, book).
  const perList = new Map<string, { bookId: string; external: boolean; sum: number; count: number }>()
  for (const p of placements) {
    const key = `${p.list}\u0000${p.bookId}`
    const entry = perList.get(key) ?? { bookId: p.bookId, external: p.external, sum: 0, count: 0 }
    entry.sum += p.score
    entry.count += 1
    perList.set(key, entry)
  }

  const books = new Map<string, { sum: number; lists: number; externalLists: number }>()
  let total = 0
  for (const { bookId, external, sum, count } of perList.values()) {
    const score = sum / count
    total += score
    const book = books.get(bookId) ?? { sum: 0, lists: 0, externalLists: 0 }
    book.sum += score
    book.lists += 1
    if (external) book.externalLists += 1
    books.set(bookId, book)
  }
  const prior = perList.size ? total / perList.size : 0.5

  // Steps 3-4.
  const placed: Scored[] = [...books]
    .filter(([, book]) => book.lists >= MIN_LISTS)
    .map(([id, book]) => ({
      id,
      score: (book.sum + PRIOR_LISTS * prior) / (book.lists + PRIOR_LISTS),
      lists: book.lists,
      externalLists: book.externalLists,
      readers: book.lists - book.externalLists,
    }))
    .sort((a, b) => b.score - a.score || b.lists - a.lists || (a.id < b.id ? -1 : 1))

  // Step 5.
  const result = Object.fromEntries(COMBINED_TIERS.map(tier => [tier, [] as Scored[]])) as Record<CombinedTier, Scored[]>
  let start = 0
  let share = 0
  for (const tier of COMBINED_TIERS) {
    share += TIER_SHARES[tier]
    // At least one S book once anything is placed, so a short list still starts at S.
    const end = tier === 'D' ? placed.length : Math.max(start, tier === 'S' ? 1 : 0, Math.round(placed.length * share))
    result[tier] = placed.slice(start, end)
    start = end
  }
  return result
}

export async function getCombinedTierList(): Promise<CombinedTierList> {
  'use cache'
  cacheLife('days')
  cacheTag('books', 'community', 'tier-lists')

  const [external, userTiers] = await Promise.all([
    db.externalTierEntry.findMany({
      where: { bookId: { not: null } },
      select: { listId: true, bookId: true, tierIndex: true, list: { select: { tiers: true } } },
    }),
    db.bookTier.findMany({ where: { tier: { not: null } }, select: { userId: true, bookId: true, tier: true } }),
  ])

  const placements: Placement[] = [
    ...external.map(entry => ({
      list: `ext:${entry.listId}`,
      bookId: entry.bookId!,
      score: positionScore(entry.tierIndex, entry.list.tiers.length),
      external: true,
    })),
    ...userTiers.map(row => ({
      list: `user:${row.userId}`,
      bookId: row.bookId,
      score: positionScore(TIERS.indexOf(row.tier!), TIERS.length),
      external: false,
    })),
  ]
  const byTier = combine(placements)

  const ids = COMBINED_TIERS.flatMap(tier => byTier[tier].map(book => book.id))
  const rows = await db.book.findMany({
    where: { id: { in: ids } },
    select: { id: true, title: true, authorName: true, coverUrl: true },
  })
  const info = new Map(rows.map(row => [row.id, row]))

  return {
    tiers: COMBINED_TIERS.map(tier => ({
      tier,
      books: byTier[tier].flatMap(book => {
        const row = info.get(book.id)
        return row ? [{ ...book, title: row.title, authorName: row.authorName, coverUrl: coverOrNull(row.coverUrl) }] : []
      }),
    })),
    placedBooks: ids.length,
    externalLists: new Set(external.map(entry => entry.listId)).size,
    readers: new Set(userTiers.map(row => row.userId)).size,
  }
}

export interface TierListSource {
  id: string
  title: string
  author: string
  url: string
  collectedFrom: string | null
  entries: number
}

// The imported lists, for attribution.
export async function getTierListSources(): Promise<TierListSource[]> {
  'use cache'
  // Imported lists change only with a re-import and deploy; 'days' matches the tier list itself.
  cacheLife('days')
  cacheTag('tier-lists')
  const lists = await db.externalTierList.findMany({
    orderBy: [{ publishedAt: 'asc' }, { title: 'asc' }],
    select: { id: true, title: true, author: true, url: true, collectedFrom: true, _count: { select: { entries: true } } },
  })
  return lists.map(({ _count, ...list }) => ({ ...list, entries: _count.entries }))
}
