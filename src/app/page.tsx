import Image from 'next/image'
import Link from 'next/link'
import { BookShelf } from '@/components/BookCard'
import { CombinedTierList } from '@/components/CombinedTierList'
import { RedditCredit } from '@/components/RedditCredit'
import { getCommunityFavorites, searchBooks } from '@/lib/books'
import { getCombinedTierList } from '@/lib/combined-tiers'
import { REALMS } from '@/lib/realms'
import { WRITINATOR_URL } from '@/lib/site'

export default async function HomePage() {
  const [tierList, favorites, popular, topRated, gamelit] = await Promise.all([
    getCombinedTierList(),
    getCommunityFavorites(),
    searchBooks({ sort: 'popular' }),
    searchBooks({ sort: 'rating' }),
    searchBooks({ sort: 'popular', anyTags: ['LitRPG', 'GameLit'] }),
  ])

  return (
    <>
      <section className='pt-10'>
        <h1 className='max-w-3xl font-serif text-3xl leading-tight font-bold sm:text-4xl'>
          Find your next read and help others find theirs
        </h1>
        <p className='mt-3 max-w-2xl text-mist'>
          LitRPG, progression fantasy, cultivation, and isekai, ranked by readers. Rank the books you&apos;ve read and
          they count toward the tier list below.
        </p>
        <Link
          href='/recommend'
          className='mt-5 inline-block rounded-md bg-copper px-5 py-2.5 font-semibold text-night transition hover:bg-copper-hi'
        >
          Find your next read →
        </Link>
      </section>

      {tierList.placedBooks > 0 && (
        <section className='mt-10' id='tier-list'>
          <div className='mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1'>
            <div>
              <h2 className='font-serif text-2xl font-bold'>The combined tier list</h2>
              <p className='mt-1 text-sm text-mist'>
                {tierList.externalLists > 0 && (
                  <>
                    {tierList.externalLists} r/litrpg tier lists plus{' '}
                  </>
                )}
                rankings from {tierList.readers} {tierList.readers === 1 ? 'reader' : 'readers'} here, merged into one. The
                number under each book is how many lists ranked it.
              </p>
              {tierList.externalLists > 0 && (
                <p className='mt-1 text-sm text-mist'>
                  <RedditCredit />
                </p>
              )}
            </div>
            <Link href='/tiers' className='text-sm text-copper hover:text-copper-hi'>
              Full list and method →
            </Link>
          </div>
          <CombinedTierList data={tierList} limit={10} />
        </section>
      )}

      <section className='mt-10' id='realms'>
        <h2 className='font-serif text-2xl font-bold'>Choose your realm</h2>
        <p className='mt-1 text-mist'>Four corners of the genre, each with its own boss and its own best books.</p>
        <div className='mt-5 grid grid-cols-2 gap-4 lg:grid-cols-4'>
          {REALMS.map(realm => (
            <Link
              key={realm.slug}
              href={`/realm/${realm.slug}`}
              className='group overflow-hidden rounded-xl border border-line bg-panel/60 transition hover:-translate-y-1 hover:border-copper'
            >
              <Image
                src={realm.image}
                alt=''
                width={512}
                height={512}
                sizes='(min-width: 1024px) 300px, 50vw'
                className='aspect-[4/3] w-full object-cover'
                style={{ objectPosition: realm.imagePosition }}
              />
              <div className='p-4'>
                <p className='font-serif text-lg font-bold group-hover:text-copper-hi'>{realm.name}</p>
                <p className='mt-1 text-sm text-mist'>{realm.tagline}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <BookShelf title='Community favorites' href='/search?sort=community' books={favorites} />
      <BookShelf title='Most followed on Royal Road' href='/books' books={popular.books} />
      <BookShelf title='Top LitRPG & GameLit' href='/realm/gamelit' books={gamelit.books} />
      <BookShelf title='Highest rated' href='/search?sort=rating' books={topRated.books} />

      <section className='mt-16 grid items-center gap-6 overflow-hidden rounded-2xl border border-line bg-panel/60 sm:grid-cols-[1fr_280px]'>
        <div className='p-6 sm:p-8'>
          <p className='text-sm font-semibold tracking-widest text-copper uppercase'>For writers</p>
          <h2 className='mt-1 font-serif text-2xl font-bold'>Writing your own LitRPG?</h2>
          <p className='mt-2 max-w-xl text-mist'>
            Writinator is the editor I&apos;m building while writing my own LitRPG: character stat tracking, a
            storylet tree, writing quests, and export to EPUB, DOCX, and PDF. Free in your browser.
          </p>
          <a
            href={WRITINATOR_URL}
            target='_blank'
            rel='noopener'
            className='mt-4 inline-flex rounded-md bg-copper px-5 py-2.5 font-semibold text-night hover:bg-copper-hi'
          >
            Try Writinator ↗
          </a>
        </div>
        <Image src='/images/library.png' alt='' width={560} height={560} sizes='280px' className='h-full w-full object-cover max-sm:hidden' />
      </section>
    </>
  )
}
