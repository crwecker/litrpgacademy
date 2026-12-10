import type { Metadata } from 'next'
import Link from 'next/link'
import { CombinedTierList } from '@/components/CombinedTierList'
import { RedditCredit } from '@/components/RedditCredit'
import { TierViewsNav } from '@/components/TierViewsNav'
import { getSplitTierLists, MIN_LISTS } from '@/lib/combined-tiers'

export const metadata: Metadata = {
  title: 'r/litrpg vs readers here: two LitRPG tier lists',
  description: 'The combined tier list method run twice: on the r/litrpg tier lists alone, and on LitRPG Academy readers alone.',
  alternates: { canonical: '/tiers/reddit-vs-readers' },
}

export default async function RedditVsReadersPage() {
  const { reddit, readers, readerBooks, topReaderBook } = await getSplitTierLists()
  return (
    <div className='pt-8'>
      <h1 className='font-serif text-3xl font-bold'>Reddit vs readers here</h1>
      <p className='mt-2 max-w-3xl text-mist'>
        The{' '}
        <Link href='/tiers' className='text-copper hover:text-copper-hi'>
          combined tier list
        </Link>{' '}
        method run twice, side by side: once on the {reddit.externalLists} r/litrpg tier lists alone, once on the{' '}
        {readers.readers} {readers.readers === 1 ? 'reader' : 'readers'} here alone. Same rules on both sides: a book needs{' '}
        {MIN_LISTS} lists to be placed.
      </p>
      <div className='mt-3 max-w-3xl'>
        <RedditCredit variant='box' />
      </div>
      <TierViewsNav current='/tiers/reddit-vs-readers' />

      <div className='mt-8 grid gap-8 xl:grid-cols-2'>
        <section aria-labelledby='reddit-heading'>
          <h2 id='reddit-heading' className='font-serif text-xl font-bold'>
            r/litrpg lists
          </h2>
          <p className='mt-1 mb-3 text-sm text-dim'>
            {reddit.placedBooks} books placed from {reddit.externalLists} lists.
          </p>
          <CombinedTierList data={reddit} limit={4} />
        </section>

        <section aria-labelledby='readers-heading'>
          <h2 id='readers-heading' className='font-serif text-xl font-bold'>
            Readers here
          </h2>
          {readers.placedBooks > 0 ? (
            <>
              <p className='mt-1 mb-3 text-sm text-dim'>
                {readers.placedBooks} {readers.placedBooks === 1 ? 'book' : 'books'} placed from {readers.readers} readers.
                {readers.placedBooks < 20 && (
                  <>
                    {' '}
                    Still small: only books with {MIN_LISTS} readers behind them count.{' '}
                    <Link href='/books' className='text-copper hover:text-copper-hi'>
                      Rank what you&apos;ve read
                    </Link>{' '}
                    to grow it.
                  </>
                )}
              </p>
              <CombinedTierList data={readers} limit={4} />
            </>
          ) : (
            <div className='mt-3 rounded-xl border border-dashed border-line p-6 text-sm text-mist'>
              <p className='font-semibold text-parchment'>Not enough readers yet.</p>
              <p className='mt-2'>
                {readers.readers} {readers.readers === 1 ? 'reader has' : 'readers have'} ranked {readerBooks}{' '}
                {readerBooks === 1 ? 'book' : 'books'} so far, and the most-ranked book has {topReaderBook} of the {MIN_LISTS}{' '}
                rankings it needs to be placed. Until then this side stays empty rather than letting one or two lists decide
                a tier.
              </p>
              <p className='mt-3'>
                <Link href='/books' className='text-copper hover:text-copper-hi'>
                  Rank the books you&apos;ve read
                </Link>{' '}
                to fill it in.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
