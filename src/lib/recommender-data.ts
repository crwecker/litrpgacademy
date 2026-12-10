import 'server-only'
import { cacheLife, cacheTag } from 'next/cache'
import { coverOrNull, TIERS } from './books'
import { db } from './db'
import type { RecData } from './recommend'

// A book must be on this many lists to be offered or recommended: below it, no one's taste is
// measured by it.
const MIN_BOOK_LISTS = 2

// The recommender's matrix: every tier list (imported r/litrpg lists and readers here) over the
// books ranked on at least MIN_BOOK_LISTS lists. Built once per revalidation like the combined tier
// list (ranking a book revalidates 'community'), never per request. About 250 books and 2,300
// rankings: a few dozen KB sent to the browser, where src/lib/recommend.ts runs.
// userIds lines up with data.lists and stays on the server (src/app/actions/recommend.ts).
export async function getRecommenderMatrix(): Promise<{ data: RecData; userIds: string[] }> {
  'use cache'
  cacheLife('days')
  cacheTag('books', 'community', 'tier-lists')

  const rows = await db.bookTier.findMany({
    where: { tier: { not: null } },
    select: { userId: true, bookId: true, tier: true },
  })
  const counts = new Map<string, number>()
  for (const row of rows) counts.set(row.bookId, (counts.get(row.bookId) ?? 0) + 1)
  const bookIds = [...counts].filter(([, n]) => n >= MIN_BOOK_LISTS).map(([id]) => id)

  const [books, users] = await Promise.all([
    db.book.findMany({
      where: { id: { in: bookIds } },
      select: { id: true, title: true, authorName: true, coverUrl: true },
      orderBy: { title: 'asc' },
    }),
    db.user.findMany({
      where: { id: { in: [...new Set(rows.map(row => row.userId))] } },
      select: { id: true, username: true, firstName: true, importSource: true },
      orderBy: { id: 'asc' },
    }),
  ])
  const bookIndex = new Map(books.map((book, index) => [book.id, index]))

  const byUser = new Map<string, number[]>()
  for (const row of rows) {
    const book = bookIndex.get(row.bookId)
    if (book === undefined) continue
    const entries = byUser.get(row.userId) ?? []
    entries.push(book, TIERS.indexOf(row.tier!))
    byUser.set(row.userId, entries)
  }

  const userIds: string[] = []
  const lists: RecData['lists'] = []
  for (const user of users) {
    const entries = byUser.get(user.id)
    if (!entries) continue
    userIds.push(user.id)
    lists.push(
      user.importSource
        ? { label: user.firstName, username: user.username, entries }
        : { label: 'A reader here', username: null, entries },
    )
  }

  return {
    data: {
      books: books.map(book => ({ ...book, coverUrl: coverOrNull(book.coverUrl), lists: counts.get(book.id) ?? 0 })),
      lists,
    },
    userIds,
  }
}
