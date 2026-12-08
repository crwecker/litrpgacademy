import type { Metadata } from 'next'
import { connection } from 'next/server'
import { Suspense } from 'react'
import { BookBrowser, BookGridSkeleton, MAX_TAGS, parseBrowseParams } from '@/components/BookBrowser'
import { getKnownTags, getTopTags } from '@/lib/books'
import { getRealm } from '@/lib/realms'

// Every filter combination is its own URL, so keep this route out of search indexes.
export const metadata: Metadata = {
  title: 'Search books',
  robots: { index: false, follow: false },
}

async function Results({ searchParams }: { searchParams: PageProps<'/search'>['searchParams'] }) {
  const params = parseBrowseParams(await searchParams)
  // The catalog load below is uncached IO; run it in the request-time stage, like other uncached reads.
  await connection()
  // Ignore tags no book has, so made-up tags can't mint new result pages.
  if (params.tag?.length) {
    const knownTags = await getKnownTags()
    params.tag = params.tag.filter(tag => knownTags.has(tag)).slice(0, MAX_TAGS)
  }
  const realm = params.realm ? getRealm(params.realm) : undefined
  const suggestedTags = realm ? realm.tags : (await getTopTags(20)).map(t => t.tag)
  return (
    <>
      <h1 className='font-serif text-3xl font-bold'>{realm ? `${realm.name} books` : 'Search the library'}</h1>
      <div className='mt-6'>
        <BookBrowser params={params} suggestedTags={suggestedTags} />
      </div>
    </>
  )
}

export default function SearchPage(props: PageProps<'/search'>) {
  return (
    <div className='pt-8'>
      <Suspense fallback={<BookGridSkeleton />}>
        <Results searchParams={props.searchParams} />
      </Suspense>
    </div>
  )
}
