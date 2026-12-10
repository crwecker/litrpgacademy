import Link from 'next/link'
import { TIERS, type Tier } from '@/lib/books'
import type { BookTierStat } from '@/lib/tier-stats'
import { BookCover } from './BookCover'

const TIER_COLORS: Record<Tier, string> = {
  SSS: 'bg-tier-sss',
  SS: 'bg-tier-ss',
  S: 'bg-tier-s',
  A: 'bg-tier-a',
  B: 'bg-tier-b',
  C: 'bg-tier-c',
  D: 'bg-tier-d',
  E: 'bg-tier-e',
  F: 'bg-tier-f',
}

// One stacked bar: each tier's share of the book's rankings, SSS on the left.
export function TierCountBar({ counts, total }: { counts: Record<Tier, number>; total: number }) {
  const label = TIERS.filter(tier => counts[tier]).map(tier => `${tier} ${counts[tier]}`).join(', ')
  return (
    <div className='flex h-3 w-full overflow-hidden rounded-full bg-panel' role='img' aria-label={`Rankings by tier: ${label}`} title={label}>
      {TIERS.map(tier =>
        counts[tier] ? <span key={tier} className={TIER_COLORS[tier]} style={{ width: `${(counts[tier] / total) * 100}%` }} /> : null,
      )}
    </div>
  )
}

export function TierLegend() {
  return (
    <p className='flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-dim' aria-hidden>
      {TIERS.map(tier => (
        <span key={tier} className='flex items-center gap-1'>
          <span className={`inline-block h-2.5 w-2.5 rounded-sm ${TIER_COLORS[tier]}`} />
          {tier}
        </span>
      ))}
    </p>
  )
}

// A ranked list of books with their tier breakdown. `detail` adds a column (e.g. the spread).
export function TierStatList({ books, detail }: { books: BookTierStat[]; detail?: (book: BookTierStat) => React.ReactNode }) {
  return (
    <ol className='divide-y divide-line rounded-xl border border-line bg-panel/40'>
      {books.map((book, index) => (
        <li key={book.id} className='flex items-center gap-3 p-3 sm:gap-4'>
          <span className='w-7 shrink-0 text-right text-sm text-dim tabular-nums'>{index + 1}</span>
          <Link prefetch={false} href={`/book/${encodeURIComponent(book.id)}`} className='w-10 shrink-0 transition hover:-translate-y-0.5'>
            <BookCover title={book.title} coverUrl={book.coverUrl} sizes='40px' />
          </Link>
          <div className='min-w-0 flex-1'>
            <Link prefetch={false} href={`/book/${encodeURIComponent(book.id)}`} className='line-clamp-1 font-semibold hover:text-copper-hi'>
              {book.title}
            </Link>
            <p className='truncate text-xs text-dim'>
              {book.authorName} · {book.lists} {book.lists === 1 ? 'list' : 'lists'}
              {book.readers > 0 && ` (${book.reddit} r/litrpg, ${book.readers} ${book.readers === 1 ? 'reader' : 'readers'} here)`}
            </p>
            <div className='mt-1.5 max-w-md'>
              <TierCountBar counts={book.counts} total={book.lists} />
            </div>
          </div>
          {detail && <div className='shrink-0 text-right text-sm'>{detail(book)}</div>}
        </li>
      ))}
    </ol>
  )
}
