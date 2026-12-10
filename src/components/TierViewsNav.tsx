import Link from 'next/link'

const VIEWS = [
  { href: '/tiers', label: 'Combined tier list' },
  { href: '/tiers/most-listed', label: 'Most listed' },
  { href: '/tiers/divisive', label: 'Divisive' },
  { href: '/tiers/reddit-vs-readers', label: 'Reddit vs readers here' },
] as const

// Tabs between the views of the tier data.
export function TierViewsNav({ current }: { current: (typeof VIEWS)[number]['href'] }) {
  return (
    <nav aria-label='Tier list views' className='mt-5 flex flex-wrap gap-2 text-sm'>
      {VIEWS.map(view =>
        view.href === current ? (
          <span key={view.href} aria-current='page' className='rounded-full bg-copper px-3 py-1 font-semibold text-night'>
            {view.label}
          </span>
        ) : (
          <Link key={view.href} href={view.href} className='rounded-full border border-line px-3 py-1 text-mist hover:border-copper hover:text-parchment'>
            {view.label}
          </Link>
        ),
      )}
    </nav>
  )
}
