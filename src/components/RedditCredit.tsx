// Credit for the r/litrpg tier lists, shown wherever their data appears. u/jacmusl gathered the
// lists and keeps the public sheet, where anyone can add their own list.
export const REDDIT_POST_URL = 'https://www.reddit.com/r/litrpg/comments/1mrdmmf/100_combined_rlitrpg_tier_lists/'
export const REDDIT_SHEET_URL = 'https://docs.google.com/spreadsheets/d/1HuGqNMsTkbbcGcgYxLndUyAIZgMug6Kox_jopQUKalM/edit?usp=sharing'

const link = 'text-copper underline decoration-copper/40 underline-offset-2 hover:text-copper-hi'

function Links() {
  return (
    <>
      <a href={REDDIT_POST_URL} target='_blank' rel='noopener' className={link}>
        100 Combined r/litrpg Tier Lists
      </a>{' '}
      by u/jacmusl. Want yours counted?{' '}
      <a href={REDDIT_SHEET_URL} target='_blank' rel='noopener' className={link}>
        Add your list to the public sheet
      </a>
      .
    </>
  )
}

// `inline`: one sentence for captions. `box`: a framed note for pages built on the data.
export function RedditCredit({ variant = 'inline', lead = 'The r/litrpg lists come from' }: { variant?: 'inline' | 'box'; lead?: string }) {
  if (variant === 'box') {
    return (
      <p className='rounded-lg border border-copper/30 bg-copper/5 px-4 py-3 text-sm text-mist'>
        {lead && `${lead} `}
        <Links />
      </p>
    )
  }
  return (
    <span>
      {lead && `${lead} `}
      <Links />
    </span>
  )
}
