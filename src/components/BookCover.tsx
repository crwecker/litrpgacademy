import Image from 'next/image'

interface BookCoverProps {
  title: string
  coverUrl: string | null
  sizes: string
  priority?: boolean
  // For client components, where the env var below isn't defined: the server page passes it in.
  unoptimized?: boolean
}

// The Fly image sets UNOPTIMIZED_COVERS at build time. There the optimizer would run on the app's
// one small machine, resizing ~9k covers at several widths with sharp. Covers are already small
// thumbnails on their own CDNs, so the browser loads them directly. Netlify's Image CDN still
// optimizes them.
const UNOPTIMIZED_COVERS = Boolean(process.env.UNOPTIMIZED_COVERS)

// Fixed 2:3 frame; books without art get a generated title plate.
export function BookCover({ title, coverUrl, sizes, priority, unoptimized = UNOPTIMIZED_COVERS }: BookCoverProps) {
  return (
    <div className='relative aspect-[2/3] w-full overflow-hidden rounded-md bg-panel shadow-lg shadow-black/40 ring-1 ring-line'>
      {coverUrl ? (
        <Image src={coverUrl} alt={`Cover of ${title}`} fill sizes={sizes} className='object-cover' priority={priority} unoptimized={unoptimized} />
      ) : (
        <div className='flex h-full flex-col justify-between bg-gradient-to-br from-panel-hi via-panel to-ink p-3'>
          <span className='h-px w-8 bg-copper' />
          <span className='line-clamp-5 font-serif text-sm leading-snug font-bold text-parchment'>{title}</span>
          <span className='h-px w-8 bg-copper' />
        </div>
      )}
    </div>
  )
}
