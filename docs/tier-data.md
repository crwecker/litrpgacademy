# Tier data: where it lives and how to query it

Every ranking is a `BookTier` row: one per user and book, with a tier on the site's
SSS..F scale (`tier` is null for shelf-only rows).

- **Readers here.** Users with `importSource IS NULL`.
- **Imported tier lists.** Users with `importSource = 'reddit'`: one read-only user per column of
  the [100 Combined r/litrpg Tier Lists](https://www.reddit.com/r/litrpg/comments/1mrdmmf/100_combined_rlitrpg_tier_lists/)
  sheet by u/jacmusl, made by `scripts/import-tier-lists.mjs`. Their email is
  `<key>@imported.invalid`, their username `reddit_<name>`. They can't sign in.
- **Provenance.** `ExternalTierList` (one per imported list, linked by `userId`) and
  `ExternalTierEntry` (every raw title, matched or not, with how it matched). These are never
  counted, so nothing counts twice; they exist to credit the lists and to re-match titles later.
- **Tier mapping.** `prisma/data/tier-mapping.json`. The sheet's SS (the author's one personal
  favourite) becomes SSS, and every other letter keeps its name. Imported lists never use SS.

The book page's "Community tier ranking" counts every `BookTier` tier. The combined tier list
(`src/lib/combined-tiers.ts`) scores the same rows, one list per user.

## Queries

Run these with `psql "$DATABASE_URL"` against rebuild-dev, or as a read-only role in prod.

The first three share this CTE, the position score on SSS..F (SSS = 1, F = 0):

```sql
WITH r AS (
  SELECT bt."bookId", bt."userId", u."importSource" IS NOT NULL AS imported,
         1 - (array_position(ARRAY['SSS','SS','S','A','B','C','D','E','F'], bt.tier::text) - 1) / 8.0 AS score
  FROM "BookTier" bt JOIN "User" u ON u.id = bt."userId"
  WHERE bt.tier IS NOT NULL
)
```

### Counts per tier per book (what the book page shows)

```sql
SELECT b.title, bt.tier, count(*) AS lists,
       count(*) FILTER (WHERE u."importSource" IS NOT NULL) AS from_reddit
FROM "BookTier" bt JOIN "User" u ON u.id = bt."userId" JOIN "Book" b ON b.id = bt."bookId"
WHERE bt.tier IS NOT NULL
GROUP BY b.title, bt.tier
ORDER BY b.title, array_position(ARRAY['SSS','SS','S','A','B','C','D','E','F'], bt.tier::text);
```

### Most added to lists

```sql
<CTE r>
SELECT b.title, count(*) AS lists, round(avg(score), 3) AS mean
FROM r JOIN "Book" b ON b.id = r."bookId"
GROUP BY b.title ORDER BY lists DESC, mean DESC LIMIT 25;
```

### Most divisive: wide spread of tiers, on at least 10 lists

```sql
<CTE r>
SELECT b.title, count(*) AS lists, round(avg(score), 3) AS mean, round(stddev_samp(score), 3) AS spread
FROM r JOIN "Book" b ON b.id = r."bookId"
GROUP BY b.title HAVING count(*) >= 10
ORDER BY spread DESC LIMIT 25;
```

### Favourites: how many lists put it in their one top slot

```sql
SELECT b.title, count(*) AS favourite_of
FROM "BookTier" bt JOIN "Book" b ON b.id = bt."bookId"
WHERE bt.tier = 'SSS'
GROUP BY b.title ORDER BY favourite_of DESC LIMIT 25;
```

### Titles the import couldn't match (candidates for the catalog)

```sql
SELECT "rawTitle", count(DISTINCT "listId") AS lists
FROM "ExternalTierEntry" WHERE "bookId" IS NULL
GROUP BY "rawTitle" ORDER BY lists DESC LIMIT 50;
```

## Views worth building next (proposals)

1. **Most listed** (`/tiers/most-listed`): books by number of lists, each shown with its tier
   breakdown. It needs no scoring choices, so it is the most transparent view.
2. **Divisive** (`/tiers/divisive`): books with the widest spread (the query above). Readers argue
   about these, so the view invites ranking.
3. **Reddit vs readers here**: two columns of the combined method, one run on imported lists only
   and one on site readers only. `combine()` already takes any set of placements, so this is a
   filter. It becomes interesting once there are enough readers.

Also cheap: a "favourite of N lists" badge on book pages, from the SSS count.
