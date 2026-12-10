import type { Metadata } from 'next'
import { RedditCredit } from '@/components/RedditCredit'
import { TierLegend, TierStatList } from '@/components/TierStatList'
import { TierViewsNav } from '@/components/TierViewsNav'
import { getTierStats, MOST_LISTED_LIMIT } from '@/lib/tier-stats'

export const metadata: Metadata = {
  title: 'Most listed LitRPG books',
  description: 'The LitRPG and progression fantasy books on the most tier lists, r/litrpg and readers here, with how each list ranked them.',
  alternates: { canonical: '/tiers/most-listed' },
}

export default async function MostListedPage() {
  const { mostListed } = await getTierStats()
  return (
    <div className='pt-8'>
      <h1 className='font-serif text-3xl font-bold'>Most listed</h1>
      <p className='mt-2 max-w-3xl text-mist'>
        The {MOST_LISTED_LIMIT} books that the most tier lists ranked, whatever tier they gave. No scoring choices here: just
        how many lists put each book somewhere, and the spread of tiers they chose.
      </p>
      <div className='mt-3 max-w-3xl'>
        <RedditCredit variant='box' />
      </div>
      <TierViewsNav current='/tiers/most-listed' />
      <div className='mt-6 mb-3'>
        <TierLegend />
      </div>
      <TierStatList books={mostListed} />
    </div>
  )
}
