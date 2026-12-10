'use server'

import { db } from '@/lib/db'
import type { SiteTier } from '@/lib/recommend'
import { getSessionUserId } from '@/lib/session'

// The signed-in reader's tier list: one indexed query over their own rows, capped. The client maps
// it onto the page's matrix, trims it to MAX_RATED and spots the reader's own list there, so this
// never needs the matrix itself. Null when signed out.
export async function getMyRankings(): Promise<{ bookId: string; tier: SiteTier }[] | null> {
  const userId = await getSessionUserId()
  if (!userId) return null
  const rows = await db.bookTier.findMany({
    where: { userId, tier: { not: null } },
    select: { bookId: true, tier: true },
    orderBy: { updatedAt: 'desc' },
    take: 500,
  })
  return rows.map(row => ({ bookId: row.bookId, tier: row.tier! }))
}
