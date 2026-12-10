import type { Metadata } from 'next'
import Link from 'next/link'
import { CombinedTierList } from '@/components/CombinedTierList'
import { getCombinedTierList, getTierListSources, MIN_LISTS, PRIOR_LISTS, TIER_MAPPING } from '@/lib/combined-tiers'

export const metadata: Metadata = {
  title: 'The combined LitRPG tier list',
  description:
    'One LitRPG tier list merged from r/litrpg tier lists and the rankings of readers on LitRPG Academy, with how each book was placed.',
  alternates: { canonical: '/tiers' },
}

export default async function TiersPage() {
  const [data, sources] = await Promise.all([getCombinedTierList(), getTierListSources()])
  return (
    <div className='pt-8'>
      <h1 className='font-serif text-3xl font-bold'>The combined tier list</h1>
      <p className='mt-2 max-w-3xl text-mist'>
        {data.placedBooks} books placed from {data.externalLists} imported tier lists and {data.readers}{' '}
        {data.readers === 1 ? 'reader' : 'readers'} on this site. Under each cover is the number of lists that ranked it; the tooltip splits them into Reddit lists and readers here.
      </p>

      <div className='mt-6'>
        {data.placedBooks > 0 ? (
          <CombinedTierList data={data} />
        ) : (
          <p className='text-mist'>No book has been ranked on {MIN_LISTS} lists yet.</p>
        )}
      </div>

      <section className='mt-12 max-w-3xl'>
        <h2 className='font-serif text-xl font-bold'>How it&apos;s built</h2>
        <ol className='mt-3 list-decimal space-y-2 pl-5 text-sm text-mist'>
          <li>
            Every list counts once: each reader here who has{' '}
            <Link href='/books' className='text-copper hover:text-copper-hi'>
              ranked books
            </Link>
            , and each imported tier list, which has its own read-only page here.
          </li>
          <li>
            Imported lists are put on this site&apos;s SSS-to-F scale first. The r/litrpg lists use SS for the author&apos;s one
            personal favourite, which becomes SSS (our one-book favourite slot); every other letter stays as it is (
            {Object.entries(TIER_MAPPING.reddit)
              .map(([from, to]) => `${from}→${to}`)
              .join(', ')}
            ).
          </li>
          <li>A book&apos;s tier becomes a score from 1 (SSS) to 0 (F), the same for everyone.</li>
          <li>A book needs at least {MIN_LISTS} lists to be placed.</li>
          <li>
            Its score is the average across lists, pulled toward the overall average as if it had {PRIOR_LISTS} more
            average rankings. A book loved by 40 lists outranks one loved by 4.
          </li>
          <li>Books are sorted by that score: the top 10% are S, then 20% A, 30% B, 25% C, and the last 15% D.</li>
        </ol>
      </section>

      {sources.length > 0 && (
        <section id='imported' className='mt-12 scroll-mt-20'>
          <h2 className='font-serif text-xl font-bold'>Imported tier lists</h2>
          <p className='mt-1 max-w-3xl text-sm text-mist'>
            Shared publicly on r/litrpg by their authors and imported once, with thanks. Each name opens that list as it
            counts here.
            {sources[0].collectedFrom && (
              <>
                {' '}
                They were gathered, and converted to one S-to-F scale, for{' '}
                <a href={sources[0].collectedFrom} target='_blank' rel='noopener nofollow' className='text-copper hover:text-copper-hi'>
                  100 Combined r/litrpg Tier Lists
                </a>{' '}
                by u/jacmusl.
              </>
            )}
          </p>
          <ul className='mt-4 grid gap-x-8 gap-y-1 text-sm sm:grid-cols-2 lg:grid-cols-3'>
            {sources.map(source => (
              <li key={source.id} className='truncate'>
                {source.username ? (
                  <Link prefetch={false} href={`/u/${encodeURIComponent(source.username)}`} className='hover:text-copper-hi'>
                    {source.title}
                  </Link>
                ) : (
                  <a href={source.url} target='_blank' rel='noopener nofollow' className='hover:text-copper-hi'>
                    {source.title}
                  </a>
                )}{' '}
                <span className='text-dim'>
                  ·{' '}
                  <a href={source.url} target='_blank' rel='noopener nofollow' className='hover:text-copper-hi'>
                    source
                  </a>{' '}
                  · {source.entries} books
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
