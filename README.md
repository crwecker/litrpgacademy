# LitRPG Academy

Find, rank, and share LitRPG, progression fantasy, cultivation, and isekai books. See
[docs/VISION.md](docs/VISION.md) for the product direction and roadmap.

## Stack

- Next.js 16 (App Router, Cache Components) with React 19 and Tailwind CSS 4
- Prisma 7 with the `pg` driver adapter on Neon Postgres
- Deployed on Netlify (`netlify.toml`) or Fly.io (`Dockerfile`, `fly.toml`); see [Hosting](#hosting)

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

The same code runs on Netlify (`netlify.toml`, `@netlify/plugin-nextjs`) and on Fly.io as one Node server (`output: 'standalone'`, `Dockerfile`, `fly.toml`).

Environment variables (on Fly, set them as secrets with `fly secrets set`):

| Name | Needed for |
| --- | --- |
| `DATABASE_URL` | Neon pooled connection string (required at build and run time) |
| `SESSION_SECRET` | Signing session cookies (required) |
| `RESEND_API_KEY` | Sending magic-link emails |
| `FROM_EMAIL` | Sender address for those emails (optional) |
| `SITE_URL` | Canonical URLs, sitemap, robots and the host in magic-link emails (`fly.toml` sets it) |

The build prerenders pages from the database, so Fly needs `DATABASE_URL` as a build secret too: `fly deploy --build-secret DATABASE_URL=...`. Locally: `docker build --secret id=DATABASE_URL,env=DATABASE_URL -t litrpgacademy .`

Fly runs one always-on `shared-cpu-1x` machine with 512 MB in `iad`, near Neon's `eastus2`. Auto-stop is off and the count stays at 1, so traffic can never add machines.

Crawling is currently off:
- `src/app/robots.ts` disallows everything.
- `next.config.ts` sends `X-Robots-Tag: noindex`.
- Known crawler user agents (listed in `src/lib/crawlers.ts`) are turned away on book, profile, search and sitemap routes: by a redirect to `/robots.txt` in `next.config.ts`, and on Netlify by a 403 from `netlify/edge-functions/block-crawlers.ts` first.

On Fly, the `'use cache'` data and pages regenerated at runtime live in the machine's memory and its root filesystem, which resets on every restart or deploy. After one, pages fall back to what was prerendered at build time until their cached data revalidates, so recent shelf and ranking changes can be missing from book pages until then. Redeploying refreshes everything. A persistent cache handler (Redis or a Fly volume) would remove this if it becomes a problem.

In the Fly image, book covers skip Next's image optimizer (`UNOPTIMIZED_COVERS`), so the small machine doesn't resize thousands of covers.

