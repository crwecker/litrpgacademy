import type { Metadata } from 'next'
import { RedditCredit } from '@/components/RedditCredit'
import { getRecommenderMatrix } from '@/lib/recommender-data'
import { Recommender } from './Recommender'

export const metadata: Metadata = {
  title: 'Find your next LitRPG read',
  description:
    'Rate a few LitRPG and progression fantasy books you have read and get recommendations from the readers whose tier lists match your taste.',
  alternates: { canonical: '/recommend' },
}

export default async function RecommendPage() {
  const { data } = await getRecommenderMatrix()
  return (
    <div className='pt-8'>
      <h1 className='font-serif text-3xl font-bold'>Find your next read</h1>
      <p className='mt-2 max-w-3xl text-mist'>
        Rate a few books you&apos;ve read. We compare your taste with {data.lists.length} tier lists, r/litrpg lists and
        readers here, and suggest what the closest ones rank highly that you haven&apos;t rated yet.
      </p>
      <div className='mt-3 max-w-3xl'>
        <RedditCredit variant='box' lead='The r/litrpg lists behind it come from' />
      </div>

      <Recommender data={data} unoptimizedCovers={Boolean(process.env.UNOPTIMIZED_COVERS)} />

      <section className='mt-14 max-w-3xl text-sm text-mist'>
        <h2 className='font-serif text-xl font-bold text-parchment'>How it works</h2>
        <ol className='mt-3 list-decimal space-y-2 pl-5'>
          <li>
            Each tier list, and your ratings, become a taste profile: which books sit above or below that list&apos;s own
            average.
          </li>
          <li>
            We compare yours with every list over the books you both ranked (cosine similarity), trusting a match less when
            you share fewer than five books.
          </li>
          <li>
            The 25 closest lists vote on the books you haven&apos;t rated, weighted by how close they are. A book needs at
            least two of them behind it.
          </li>
          <li>Everything runs in your browser on a snapshot of the lists; nothing you rate is sent or saved.</li>
        </ol>
        <p className='mt-4'>
          The idea comes from the{' '}
          <a href='https://litrpg-recommender.vercel.app/' target='_blank' rel='noopener' className='text-copper hover:text-copper-hi'>
            LitRPG Recommender
          </a>
          , which does the same over the r/litrpg lists. Thanks to its maker.
        </p>
      </section>
    </div>
  )
}
