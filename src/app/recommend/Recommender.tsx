'use client'

import Link from 'next/link'
import { useMemo, useState, useTransition } from 'react'
import { getMyRankings } from '@/app/actions/recommend'
import { BookCover } from '@/components/BookCover'
import { useUserHint } from '@/components/useUserHint'
import { fromRankings, MAX_RATED, NEIGHBOURS, recommend, type RecData, type SiteTier } from '@/lib/recommend'

const TIER_COLORS: Record<SiteTier, string> = {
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

const STAR_LABELS = ['', 'Disliked it', 'Not for me', 'It was fine', 'Liked it', 'Loved it']

function Stars({ value, onChange, title }: { value: number; onChange: (stars: number) => void; title: string }) {
  return (
    <span className='flex' role='group' aria-label={`Your rating for ${title}`}>
      {[1, 2, 3, 4, 5].map(star => (
        <button
          key={star}
          type='button'
          onClick={() => onChange(star)}
          aria-pressed={value === star}
          aria-label={`${star} ${star === 1 ? 'star' : 'stars'}: ${STAR_LABELS[star]}`}
          title={STAR_LABELS[star]}
          className={`px-0.5 text-xl leading-none transition ${star <= value ? 'text-tier-s' : 'text-line hover:text-mist'}`}
        >
          ★
        </button>
      ))}
    </span>
  )
}

export function Recommender({ data, unoptimizedCovers }: { data: RecData; unoptimizedCovers: boolean }) {
  const user = useUserHint()
  const [query, setQuery] = useState('')
  // Book index -> stars, in the order you added them.
  const [ratings, setRatings] = useState<Map<number, number>>(new Map())
  const [self, setSelf] = useState<number | null>(null)
  const [limit, setLimit] = useState(12)
  const [note, setNote] = useState<string | null>(null)
  const [loading, startLoading] = useTransition()

  const popular = useMemo(
    () =>
      data.books
        .map((book, index) => ({ book, index }))
        .sort((a, b) => b.book.lists - a.book.lists)
        .slice(0, 16)
        .map(({ index }) => index),
    [data],
  )
  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (needle.length < 2) return []
    const found: number[] = []
    for (let i = 0; i < data.books.length && found.length < 8; i++) {
      const book = data.books[i]
      if (!ratings.has(i) && (book.title.toLowerCase().includes(needle) || book.authorName.toLowerCase().includes(needle))) found.push(i)
    }
    return found
  }, [data, query, ratings])

  const result = useMemo(() => recommend(data, ratings, { exclude: self ?? undefined, limit }), [data, ratings, self, limit])

  const full = ratings.size >= MAX_RATED
  function rate(book: number, stars: number) {
    setRatings(previous => {
      if (!previous.has(book) && previous.size >= MAX_RATED) return previous
      return new Map(previous).set(book, stars)
    })
  }
  function add(book: number) {
    rate(book, 4)
    setQuery('')
  }
  function remove(book: number) {
    setRatings(previous => {
      const next = new Map(previous)
      next.delete(book)
      return next
    })
  }
  function loadMyList() {
    startLoading(async () => {
      const rankings = await getMyRankings()
      if (!rankings) {
        setNote('Your session has expired. Sign in again to use your tier list.')
        return
      }
      const mine = fromRankings(data, rankings)
      setSelf(mine.self)
      setRatings(mine.ratings)
      const skipped = rankings.length - mine.usable
      setNote(
        rankings.length === 0
          ? "You haven't ranked any books yet. Rate some here, or rank books on their pages."
          : [
              `Loaded ${mine.ratings.size} of your ${rankings.length} ranked books`,
              skipped ? `${skipped} aren't on enough lists to compare yet` : '',
              mine.usable > mine.ratings.size ? `${MAX_RATED} is the most it uses, so it kept your favourites and least favourites` : '',
            ]
              .filter(Boolean)
              .join('; ') + '. Adjust any stars below.',
      )
    })
  }

  return (
    <div className='mt-8 grid gap-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]'>
      <section aria-labelledby='rate-heading'>
        <h2 id='rate-heading' className='font-serif text-xl font-bold'>
          1. Books you&apos;ve read
        </h2>

        {user && (
          <button
            type='button'
            onClick={loadMyList}
            disabled={loading}
            className='mt-3 rounded-md border border-copper px-4 py-2 text-sm font-semibold text-copper hover:bg-copper/10 disabled:opacity-60'
          >
            {loading ? 'Loading your tier list…' : 'Start from my tier list'}
          </button>
        )}
        {note && <p className='mt-2 text-sm text-mist'>{note}</p>}

        <label htmlFor='rec-search' className='mt-4 block text-sm text-mist'>
          Search by title or author
        </label>
        <input
          id='rec-search'
          type='search'
          value={query}
          onChange={event => setQuery(event.target.value)}
          placeholder='e.g. Cradle, Dinniman'
          disabled={full}
          autoComplete='off'
          className='mt-1 w-full rounded-md border border-line bg-panel px-3 py-2 text-sm placeholder:text-dim focus:border-copper focus:outline-none'
        />
        {full && <p className='mt-1 text-xs text-dim'>That&apos;s {MAX_RATED} books, the most it uses.</p>}
        {matches.length > 0 && (
          <ul className='mt-1 divide-y divide-line overflow-hidden rounded-md border border-line bg-panel'>
            {matches.map(index => (
              <li key={index}>
                <button type='button' onClick={() => add(index)} className='w-full px-3 py-2 text-left text-sm hover:bg-panel-hi'>
                  <span className='font-semibold'>{data.books[index].title}</span>{' '}
                  <span className='text-dim'>by {data.books[index].authorName}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {query.trim().length >= 2 && matches.length === 0 && (
          <p className='mt-2 text-sm text-dim'>No match among the books on at least two tier lists.</p>
        )}

        {ratings.size === 0 ? (
          <div className='mt-5'>
            <p className='text-sm text-mist'>Or start with the most-listed books:</p>
            <div className='mt-2 flex flex-wrap gap-2'>
              {popular.map(index => (
                <button
                  key={index}
                  type='button'
                  onClick={() => add(index)}
                  className='rounded-full border border-line px-3 py-1 text-sm text-mist hover:border-copper hover:text-parchment'
                >
                  + {data.books[index].title.replace(/\s*(\[[^\]]*\]|\([^)]*\))/g, '').split(':')[0]}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <ul className='mt-5 space-y-2'>
            {[...ratings].map(([index, stars]) => {
              const book = data.books[index]
              return (
                <li key={index} className='flex items-center gap-3 rounded-lg bg-panel/60 p-2'>
                  <div className='w-9 shrink-0'>
                    <BookCover title={book.title} coverUrl={book.coverUrl} sizes='36px' unoptimized={unoptimizedCovers} />
                  </div>
                  <div className='min-w-0 flex-1'>
                    <p className='truncate text-sm font-semibold'>{book.title}</p>
                    <Stars value={stars} onChange={value => rate(index, value)} title={book.title} />
                  </div>
                  <button
                    type='button'
                    onClick={() => remove(index)}
                    aria-label={`Remove ${book.title}`}
                    className='shrink-0 rounded px-2 py-1 text-dim hover:bg-panel-hi hover:text-parchment'
                  >
                    ✕
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby='recs-heading' aria-live='polite'>
        <div className='flex flex-wrap items-baseline justify-between gap-2'>
          <h2 id='recs-heading' className='font-serif text-xl font-bold'>
            2. Your next reads
          </h2>
          <label className='text-sm text-mist'>
            Show{' '}
            <select
              value={limit}
              onChange={event => setLimit(Number(event.target.value))}
              className='rounded-md border border-line bg-panel px-2 py-1 text-parchment'
            >
              {[6, 12, 24].map(n => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        </div>

        {ratings.size === 0 ? (
          <p className='mt-4 rounded-lg border border-dashed border-line p-6 text-sm text-mist'>
            Rate a few books on the left. Three or more, including ones you didn&apos;t like, give the best matches.
          </p>
        ) : result.recommendations.length === 0 ? (
          <p className='mt-4 rounded-lg border border-dashed border-line p-6 text-sm text-mist'>
            No tier list shares enough of your taste yet. Rate a few more books, especially popular ones.
          </p>
        ) : (
          <>
            <ol className='mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4'>
              {result.recommendations.map(rec => {
                const book = data.books[rec.book]
                return (
                  <li key={rec.book}>
                    <Link prefetch={false} href={`/book/${encodeURIComponent(book.id)}`} className='group block'>
                      <div className='transition-transform duration-200 group-hover:-translate-y-1'>
                        <BookCover title={book.title} coverUrl={book.coverUrl} sizes='(min-width: 1024px) 200px, 45vw' unoptimized={unoptimizedCovers} />
                      </div>
                      <p className='mt-2 line-clamp-2 text-sm leading-tight font-semibold group-hover:text-copper-hi'>{book.title}</p>
                      <p className='truncate text-xs text-dim'>{book.authorName}</p>
                    </Link>
                    <p className='mt-1 flex items-center gap-1.5 text-xs text-mist'>
                      <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold text-night ${TIER_COLORS[rec.tier]}`}>{rec.tier}</span>
                      from {rec.support} of your {Math.min(NEIGHBOURS, result.neighbours.length)} closest lists
                    </p>
                  </li>
                )
              })}
            </ol>
            <p className='mt-6 text-sm text-mist'>
              Closest to your taste:{' '}
              {result.neighbours.slice(0, 5).map((neighbour, i) => {
                const list = data.lists[neighbour.list]
                return (
                  <span key={neighbour.list}>
                    {i > 0 && ', '}
                    {list.username ? (
                      <Link prefetch={false} href={`/u/${encodeURIComponent(list.username)}`} className='text-copper hover:text-copper-hi'>
                        {list.label}
                      </Link>
                    ) : (
                      list.label
                    )}{' '}
                    <span className='text-dim'>({neighbour.overlap} shared)</span>
                  </span>
                )
              })}
              .
            </p>
          </>
        )}
      </section>
    </div>
  )
}
