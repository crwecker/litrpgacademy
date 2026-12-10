// "Find your next read": user-based collaborative filtering over every tier list we have, the
// idea of the LitRPG Recommender (https://litrpg-recommender.vercel.app/) on this site's data.
//
// No server work per visit: the /recommend page ships a compact matrix (built once in
// src/lib/recommender-data.ts, cached) and this module runs in the browser. Pure functions, no
// imports, so it runs anywhere and is easy to test.
//
// Method.
// 1. Lists. Each tier list (an imported r/litrpg list or a reader here) is a vector over books:
//    a book in tier t of SSS..F scores 1 - t/8, minus that list's mean, so a list's "liked" and
//    "disliked" are relative to its own habits.
// 2. You. Stars become -1..1: 5 = 1, 4 = 0.5, 3 = 0.25 (read and fine is a mild plus, as in the
//    original), 2 = -0.5, 1 = -1. A signed-in reader can start from their tier list (TIER_STARS).
// 3. Similarity. Cosine between you and each list over the books both ranked, scaled down when
//    fewer than FULL_OVERLAP books overlap, so one shared book can't make a list your twin.
// 4. Neighbours. The NEIGHBOURS most similar lists with positive similarity.
// 5. Prediction. For each book you haven't rated: the similarity-weighted average of the
//    neighbours' centred scores, with one neutral neighbour added (+1 in the denominator) so a
//    book backed by one list ranks below one backed by many. Books need MIN_SUPPORT neighbours
//    and must sit above those neighbours' own averages: a book they dislike is never suggested.

export const SITE_TIERS = ['SSS', 'SS', 'S', 'A', 'B', 'C', 'D', 'E', 'F'] as const
export type SiteTier = (typeof SITE_TIERS)[number]

// A reader's own ranking, as stars, when they start from their tier list.
export const TIER_STARS: Record<SiteTier, number> = { SSS: 5, SS: 5, S: 5, A: 4, B: 3, C: 2, D: 1, E: 1, F: 1 }

export const MAX_RATED = 50
export const NEIGHBOURS = 25
export const FULL_OVERLAP = 5
export const MIN_SUPPORT = 2

export interface RecBook {
  id: string
  title: string
  authorName: string
  coverUrl: string | null
  lists: number
}

export interface RecList {
  // 'reddit' lists link to their imported profile; readers stay anonymous here.
  label: string
  username: string | null
  // Flat pairs: book index, tier index (0 = SSS), book index, tier index, ...
  entries: number[]
}

export interface RecData {
  books: RecBook[]
  lists: RecList[]
}

export interface Recommendation {
  book: number
  score: number
  // The tier similar lists give it on average, and how many of your neighbours ranked it.
  tier: SiteTier
  support: number
}

export interface RecResult {
  recommendations: Recommendation[]
  neighbours: { list: number; similarity: number; overlap: number }[]
}

// A signed-in reader's tier list as ratings: only books in the matrix, at most MAX_RATED, taking
// from both ends when trimming so dislikes (the contrast cosine needs) survive. Also finds the
// reader's own list in the matrix (same books, same tiers), so it isn't their own nearest
// neighbour; matching by content works even when the page's snapshot is older than their ranks.
export function fromRankings(data: RecData, rankings: { bookId: string; tier: SiteTier }[]) {
  const bookIndex = new Map(data.books.map((book, index) => [book.id, index]))
  const usable = rankings
    .flatMap(({ bookId, tier }) => {
      const book = bookIndex.get(bookId)
      return book === undefined ? [] : [{ book, tier: SITE_TIERS.indexOf(tier), stars: TIER_STARS[tier] }]
    })
    .sort((a, b) => b.stars - a.stars)
  const kept = usable.length <= MAX_RATED ? usable : [...usable.slice(0, Math.ceil(MAX_RATED / 2)), ...usable.slice(-Math.floor(MAX_RATED / 2))]

  const mine = new Map(usable.map(entry => [entry.book, entry.tier]))
  let self: number | null = null
  data.lists.forEach((list, index) => {
    if (self !== null || list.username !== null || list.entries.length / 2 !== mine.size) return
    for (let i = 0; i < list.entries.length; i += 2) if (mine.get(list.entries[i]) !== list.entries[i + 1]) return
    self = index
  })
  return { ratings: new Map(kept.map(entry => [entry.book, entry.stars])), usable: usable.length, self }
}

export function starValue(stars: number): number {
  return stars === 3 ? 0.25 : (stars - 3) / 2
}

const tierScore = (tier: number) => 1 - tier / (SITE_TIERS.length - 1)

export function recommend(data: RecData, ratings: Map<number, number>, options: { exclude?: number; limit?: number } = {}): RecResult {
  const limit = options.limit ?? 10
  const you = new Map([...ratings].slice(0, MAX_RATED).map(([book, stars]) => [book, starValue(stars)]))
  if (!you.size) return { recommendations: [], neighbours: [] }

  const scored = data.lists.map((list, index) => {
    const n = list.entries.length / 2
    let mean = 0
    for (let i = 0; i < list.entries.length; i += 2) mean += tierScore(list.entries[i + 1])
    mean /= n || 1
    let dot = 0
    let normYou = 0
    let normList = 0
    let overlap = 0
    for (let i = 0; i < list.entries.length; i += 2) {
      const mine = you.get(list.entries[i])
      if (mine === undefined) continue
      const theirs = tierScore(list.entries[i + 1]) - mean
      dot += mine * theirs
      normYou += mine * mine
      normList += theirs * theirs
      overlap++
    }
    const cosine = normYou && normList ? dot / Math.sqrt(normYou * normList) : 0
    return { list: index, mean, similarity: cosine * Math.min(1, overlap / FULL_OVERLAP), overlap }
  })

  const neighbours = scored
    .filter(entry => entry.list !== options.exclude && entry.similarity > 0)
    .sort((a, b) => b.similarity - a.similarity || b.overlap - a.overlap)
    .slice(0, NEIGHBOURS)

  const totals = new Map<number, { centred: number; absolute: number; weight: number; support: number }>()
  for (const { list, mean, similarity } of neighbours) {
    const entries = data.lists[list].entries
    for (let i = 0; i < entries.length; i += 2) {
      const book = entries[i]
      if (you.has(book)) continue
      const score = tierScore(entries[i + 1])
      const total = totals.get(book) ?? { centred: 0, absolute: 0, weight: 0, support: 0 }
      total.centred += similarity * (score - mean)
      total.absolute += similarity * score
      total.weight += similarity
      total.support++
      totals.set(book, total)
    }
  }

  const recommendations = [...totals]
    .filter(([, total]) => total.support >= MIN_SUPPORT && total.centred > 0)
    .map(([book, total]) => ({
      book,
      score: total.centred / (total.weight + 1),
      tier: SITE_TIERS[Math.round((1 - total.absolute / total.weight) * (SITE_TIERS.length - 1))],
      support: total.support,
    }))
    .sort((a, b) => b.score - a.score || b.support - a.support)
    .slice(0, limit)

  return { recommendations, neighbours: neighbours.map(({ list, similarity, overlap }) => ({ list, similarity, overlap })) }
}
