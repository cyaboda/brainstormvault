# BRAINSTORM 0.3 Alpha | Aster One Private CMS

BRAINSTORM 0.2 remains the public site. This revision adds the private Aster One CMS at `/asterone`; it has no public registration and does not publish until an administrator changes an item to Published or schedules it. CMS pages are marked `noindex`.

## Run the site

Use Node.js 22 or 24:

```sh
npm ci
cp .env.example .env.local
```

Set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in `.env.local` for the intended Supabase project, then run:

```sh
npm run dev
```

The site is at http://localhost:3000. Production checks:

```sh
npm run lint
npm run check
npm run build
npm start
```

Without Supabase configured, the public site uses its approved catalog fallback and the private sign-in stays unavailable.

## Supabase setup

The migrations in `supabase/migrations` create private content tables, a separate release details table, administrator-only write access, a publication projection for the public site, a private media bucket, and storage policies. Apply them to a verified project before pointing the app at it:

```sh
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
```

Create the first administrator in Supabase Auth (invite the exact email), then add that Auth user's UUID to `public.admin_users`. Only an owner should do this bootstrap step; never grant admin access based on user-editable profile metadata. The seed file includes the SQL shape. For local development, use `supabase start` and `supabase db reset`.

Run the database permission checks with:

```sh
supabase test db
```

Keep the Supabase service role key server-side. The web app only needs the project URL and publishable key. Do not put secrets in `NEXT_PUBLIC_*` variables, commit `.env.local`, or share admin credentials in chat.

## Public content

The CMS public projection exposes only approved fields and released media. Drafts, scheduling details, internal notes, distribution data, ISRCs, and UPCs remain private. The public site refreshes its catalog while visitors browse sections; its existing navigation and scene are shared across routes.

| Route | CMS content |
| --- | --- |
| `/music` | Published releases and release detail pages |
| `/latest` | Published announcements and featured releases |
| `/visuals` | Published visual entries |
| `/archive` | Published archive entries |
| `/about` | Published artist profile |
| `/contact` | Enabled public contact channels |

## Restore the approved public site

The Git tag `v0.2-alpha` preserves the approved 0.2 site. To inspect it separately:

```sh
git worktree add --detach ../brainstorm-02 v0.2-alpha
cd ../brainstorm-02
npm ci
npm run dev
```
