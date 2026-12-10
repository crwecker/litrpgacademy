import type { Metadata } from 'next'
import { RedditCredit } from '@/components/RedditCredit'
import { TierLegend, TierStatList } from '@/components/TierStatList'
import { TierViewsNav } from '@/components/TierViewsNav'
import { DIVISIVE_LIMIT, DIVISIVE_MIN_LISTS, getTierStats } from '@/lib/tier-stats'

export const metadata: Metadata = {
  title: 'The most divisive LitRPG books',
  description: 'The LitRPG books tier lists disagree on most: loved by some r/litrpg lists and readers here, panned by others.',
  alternates: { canonical: '/tiers/divisive' },
}

export default async function DivisivePage() {
  const { divisive } = await getTierStats()
  return (
    <div className='pt-8'>
      <h1 className='font-serif text-3xl font-bold'>Divisive</h1>
      <p className='mt-2 max-w-3xl text-mist'>
        The {DIVISIVE_LIMIT} books the lists disagree on most, among those on at least {DIVISIVE_MIN_LISTS} lists. The spread
        is how far a typical ranking sits from the book&apos;s average, in tiers (the standard deviation on SSS..F): ±2 means a
        typical ranking lands two tiers from the average, so a B book collects S&apos;s and D&apos;s. Worth a look if you like a book that splits the room.
      </p>
      <div className='mt-3 max-w-3xl'>
        <RedditCredit variant='box' />
      </div>
      <TierViewsNav current='/tiers/divisive' />
      <div className='mt-6 mb-3'>
        <TierLegend />
      </div>
      <TierStatList
        books={divisive}
        detail={book => (
          <>
            <p className='font-semibold tabular-nums'>±{book.spread.toFixed(1)}</p>
            <p className='text-xs text-dim'>avg {book.meanTier}</p>
          </>
        )}
      />
    </div>
  )
}
