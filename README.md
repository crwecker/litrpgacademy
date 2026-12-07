# LitRPG Academy

Find, rank, and share LitRPG, progression fantasy, cultivation, and isekai books. See
[docs/VISION.md](docs/VISION.md) for the product direction and roadmap.

## Stack

- Next.js 16 (App Router, Cache Components) with React 19 and Tailwind CSS 4
- Prisma 7 with the `pg` driver adapter on Neon Postgres
- Deployed on Netlify (`netlify.toml`) or Vercel (no config needed); see [Hosting](#hosting)

## Development

```sh
npm install          # also runs prisma generate
npm run dev          # http://localhost:3000
npm run typecheck
npm run lint
npm run build
```

Requires Node 24 (see `.nvmrc`) and a `.env` with `DATABASE_URL` (Neon pooled connection string).

Local `DATABASE_URL` points at the Neon branch `rebuild-dev`, a copy of production made 2026-10-24. Schema work
happens there. `PROD_DATABASE_URL` is production, which the live site shares: never run `prisma migrate dev`,
`db push`, or `migrate reset` against it.

## Layout

- `src/app`: routes (`/`, `/books`, `/book/[bookId]`, `/realm/[realmId]`, sitemap, robots)
- `src/lib/books.ts`: all catalog queries, cached with `'use cache'`
- `src/lib/realms.ts`: realm definitions and their Royal Road tags
- `legacy/`: the 2025 Vite app, kept for reference while porting

## Hosting

The app runs unchanged on Netlify (`netlify.toml`, `@netlify/plugin-nextjs`) and on Vercel (framework auto-detected, `npm run build`).

Environment variables, the same on both hosts:

| Name | Needed for |
| --- | --- |
| `DATABASE_URL` | Neon pooled connection string (required) |
| `SESSION_SECRET` | Signing session cookies (required) |
| `RESEND_API_KEY` | Sending magic-link emails |
| `FROM_EMAIL` | Sender address for those emails (optional) |
| `SITE_URL` | Canonical URLs, sitemap, robots (optional, defaults to https://litrpgacademy.com) |

Magic links are built from the request's host, so they work on preview URLs too.

Crawling is currently off: `src/app/robots.ts` disallows everything, `next.config.ts` sends `X-Robots-Tag: noindex`, and known crawler user agents (list in `src/lib/crawlers.ts`) are turned away on book, profile, search and sitemap routes: a redirect to `/robots.txt` in `next.config.ts`, which Vercel applies at its CDN, and a 403 from `netlify/edge-functions/block-crawlers.ts` on Netlify. On Vercel, book covers skip Next's image optimizer (`src/components/BookCover.tsx`) to stay inside the Hobby plan's 5,000 transformations a month.

