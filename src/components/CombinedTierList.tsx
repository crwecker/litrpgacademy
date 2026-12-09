import Link from 'next/link'
import type { CombinedBook, CombinedTier, CombinedTierList as TierListData } from '@/lib/combined-tiers'
import { BookCover } from './BookCover'

const TIER_COLORS: Record<CombinedTier, string> = {
  S: 'bg-tier-s',
  A: 'bg-tier-a',
  B: 'bg-tier-b',
  C: 'bg-tier-c',
  D: 'bg-tier-d',
}

// Royal Road titles carry notes like "[Book 6 STUBBED]" or "(stubbed)"; drop them in the small
// caption. The full title stays in the tooltip.
function shortTitle(title: string): string {
  return title.replace(/\s*(\[[^\]]*\]|\([^)]*\))/g, '').trim() || title
}

export function sourceLabel(book: Pick<CombinedBook, 'lists' | 'externalLists' | 'readers'>): string {
  const parts = [
    book.externalLists && `${book.externalLists} Reddit ${book.externalLists === 1 ? 'list' : 'lists'}`,
    book.readers && `${book.readers} ${book.readers === 1 ? 'reader' : 'readers'} here`,
  ].filter(Boolean)
  return `Ranked on ${book.lists} ${book.lists === 1 ? 'list' : 'lists'}: ${parts.join(', ')}`
}

// Tier rows of covers. `limit` caps the books shown per tier (the homepage shows the best few).
export function CombinedTierList({ data, limit }: { data: TierListData; limit?: number }) {
  return (
    <ol className='space-y-2'>
      {data.tiers.filter(({ books }) => books.length).map(({ tier, books }) => {
        const shown = limit ? books.slice(0, limit) : books
        return (
          <li key={tier} className='flex gap-3 rounded-xl border border-line bg-panel/60 p-2'>
            <span
              className={`flex w-12 shrink-0 items-center justify-center rounded-lg font-serif text-2xl font-bold text-night sm:w-16 ${TIER_COLORS[tier]}`}
            >
              {tier}
            </span>
            <div className={limit ? 'no-scrollbar flex gap-3 overflow-x-auto pb-1' : 'flex flex-wrap gap-3'}>
              {shown.map(book => (
                <Link
                  key={book.id}
                  href={`/book/${encodeURIComponent(book.id)}`}
                  prefetch={false}
                  title={`${book.title} by ${book.authorName}. ${sourceLabel(book)}`}
                  className='group block w-16 shrink-0 sm:w-20'
                >
                  <div className='transition-transform duration-200 group-hover:-translate-y-1'>
                    <BookCover title={book.title} coverUrl={book.coverUrl} sizes='80px' />
                  </div>
                  <p className='mt-1 line-clamp-2 text-[11px] leading-tight font-semibold group-hover:text-copper-hi'>{shortTitle(book.title)}</p>
                  <p className='text-[10px] text-dim tabular-nums' aria-hidden>
                    {book.lists} {book.lists === 1 ? 'list' : 'lists'}
                  </p>
                  <span className='sr-only'>. {sourceLabel(book)}</span>
                </Link>
              ))}
              {limit && books.length > limit && (
                <Link href='/tiers' className='flex w-16 shrink-0 items-center text-xs text-copper hover:text-copper-hi sm:w-20'>
                  +{books.length - limit} more →
                </Link>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
