# Bookizer

A personal PDF library. React + Vite frontend, one Cloudflare Worker (Hono) for the API,
Neon Postgres for data and PDF/cover storage, Clerk for accounts.

**Built so far:** sign in with Clerk, admin upload/edit/delete (live cover preview, title, author, multi-category tags,
description), search, category filter, sorting, book details view with 5-star ratings and reading lists (Want to read / Reading / Finished),
in-browser PDF reader with zoom, automatic last-page saving, bookmarks & notes, text highlights,
user help & book request contact form with an admin messages inbox,
full-screen theme customization (light/dark modes, color palettes, and font styles),
responsive layout for phone, tablet, and desktop.

## 1. Accounts you need (all have free plans)
- **Clerk** (clerk.com): create an application, turn on **Google** under social connections.
  Copy the publishable key (`pk_...`) and secret key (`sk_...`).
- **Neon** (neon.tech): create a Postgres project and copy the pooled `DATABASE_URL`.
- **Cloudflare**: `npx wrangler login` (for hosting the Worker and static frontend).

## 2. Run it locally
```bash
npm install
cp .env.example .env            # put your Clerk publishable key in it
cp .dev.vars.example .dev.vars  # put your Clerk secret key, Neon DATABASE_URL, and ADMIN_USER_ID in it
npm run dev:api                 # terminal 1: API on :8787
npm run dev                     # terminal 2: app on :5173
```
Sign in once, then copy your user id from the Clerk dashboard (Users, `user_...`) into
`ADMIN_USER_ID` in `.dev.vars` (or `wrangler.jsonc`), and restart `dev:api`. You are now the admin.

## 3. Deploy to Cloudflare
```bash
# set "ADMIN_USER_ID" in wrangler.jsonc (vars)
npx wrangler secret put CLERK_SECRET_KEY
npx wrangler secret put DATABASE_URL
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
