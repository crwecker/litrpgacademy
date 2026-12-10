'use server'

import { db } from '@/lib/db'
import { getRecommenderMatrix } from '@/lib/recommender-data'
import { MAX_RATED, TIER_STARS } from '@/lib/recommend'
import { getSessionUserId } from '@/lib/session'

export interface MyRatings {
  ratings: { bookId: string; stars: number }[]
  // The reader's own list in the matrix, so it isn't its own nearest neighbour.
  self: number | null
}

// The signed-in reader's tier list as stars: one indexed query over their own rows, best first.
// Null when signed out.
export async function getMyRatings(): Promise<MyRatings | null> {
  const userId = await getSessionUserId()
  if (!userId) return null
  const [rows, { userIds }] = await Promise.all([
    db.bookTier.findMany({ where: { userId, tier: { not: null } }, select: { bookId: true, tier: true }, take: 500 }),
    getRecommenderMatrix(),
  ])
  const index = userIds.indexOf(userId)
  return {
    ratings: rows
      .map(row => ({ bookId: row.bookId, stars: TIER_STARS[row.tier!] }))
      .sort((a, b) => b.stars - a.stars)
      .slice(0, MAX_RATED),
    self: index < 0 ? null : index,
  }
}
