# Bookizer

A personal PDF library. React + Vite frontend, one Cloudflare Worker (Hono) for the API,
D1 for data, R2 for PDFs and covers, Clerk (Google sign-in) for accounts.

**Built so far:** sign in with Google, admin upload/edit/delete (cover, title, author, category,
description), search, category filter, sorting, reading lists (Want to read / Reading / Finished),
in-browser PDF reader with zoom and automatic last-page saving, light/dark mode and accent color,
responsive layout for phone, tablet, and desktop.

**Next milestones:** offline copies (2 books), bookmarks and notes, highlights.

## 1. Accounts you need (all have free plans)
- **Clerk** (clerk.com): create an application, turn on **Google** under social connections.
  Copy the publishable key (`pk_...`) and secret key (`sk_...`).
- **Cloudflare**: `npx wrangler login`. Cloudflare may ask for a payment method before it enables R2,
  even though the free allowance should cover personal use. Check R2 pricing and set a billing alert.

## 2. Run it locally
```bash
npm install
cp .env.example .env            # put your Clerk publishable key in it
cp .dev.vars.example .dev.vars  # put your Clerk secret key in it
npm run db:local                # creates local tables
npm run dev:api                 # terminal 1: API on :8787
npm run dev                     # terminal 2: app on :5173
```
Sign in once, then copy your user id from the Clerk dashboard (Users, `user_...`) into
`ADMIN_USER_ID` in `.dev.vars`, and restart `dev:api`. You are now the admin.

## 3. Deploy to Cloudflare
```bash
npx wrangler d1 create bookizer          # paste the database_id into wrangler.jsonc
npx wrangler r2 bucket create bookizer-files
# set "ADMIN_USER_ID" in wrangler.jsonc (vars)
npx wrangler secret put CLERK_SECRET_KEY
npm run db:remote
npm run deploy                           # builds and publishes; reads VITE_CLERK_PUBLISHABLE_KEY from .env
```
Notes:
- A `pk_test_` Clerk key works on the free `*.workers.dev` address but shows a "development mode"
  badge. A production Clerk instance needs a domain you own.
- Every API route requires sign-in. The reader downloads the whole PDF before showing it, which is
  fine for normal books and is the hook for offline copies later.

## Project map
- `worker/index.ts`: API (auth check, books, covers, PDFs, reading progress)
- `src/components/Library.tsx`, `Reader.tsx`, `BookForm.tsx`: the three main screens
- `schema.sql`: database tables
- `TECH_STACK.md`: detailed breakdown of frontend, backend, database, storage, and tooling
