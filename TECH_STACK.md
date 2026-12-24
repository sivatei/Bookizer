# Bookizer Tech Stack

Bookizer is a personal PDF library web application built with a React + Vite frontend and a Cloudflare Workers backend using Hono, Neon Postgres, and Clerk.

## Architecture Overview

A single Cloudflare Worker serves both the compiled Single Page Application (SPA) static assets from `./dist` and all `/api/*` endpoints (`run_worker_first: ["/api/*"]`). In local development, Vite serves the frontend on port `5173` and proxies `/api` requests to Wrangler on port `8787`.

```text
Browser (React SPA + react-pdf)
  ├── Static Assets ──▶ Cloudflare Workers Assets (./dist)
  └── /api/* (Bearer JWT) ──▶ Cloudflare Worker (Hono + @clerk/backend)
                                └── Neon Postgres (books, progress, ratings, annotations & PDF/cover files)
```

---

## Frontend

| Technology | Version | Purpose |
| --- | --- | --- |
| **React** | `^19.3.1` | UI component library (`react`, `react-dom`) |
| **React Router DOM** | `^7.18.8` | Client-side routing (`/` library, `/read/:id` PDF reader) |
| **react-pdf** | `^11.1.0` | In-browser PDF rendering backed by `pdfjs-dist` (`pdf.worker.min.mjs`) |
| **Clerk React** | `^6.22.4` | Authentication UI (`SignInButton`, `UserButton`, `Show`) and session token management (`@clerk/react`) |
| **Lucide React** | `^1.47.0` | UI icon library (`lucide-react`) across navigation, search, reader, and dialogs |
| **CSS Custom Properties** | — | Vanilla CSS (`src/styles.css`) with `data-theme` light/dark mode and `--accent` customization persisted in `localStorage` |

---

## Backend & Cloud Infrastructure (Cloudflare)

| Technology | Version / Config | Purpose |
| --- | --- | --- |
| **Cloudflare Workers** | `compatibility_date: 2025-06-01`, `nodejs_compat` | Serverless runtime hosting both the API and static SPA assets (`worker/index.ts`) |
| **Hono** | `^5.0.5` | Lightweight HTTP web framework for `/api/*` routes and auth middleware |
| **Neon Postgres** | `@neondatabase/serverless` (`DATABASE_URL`) | Serverless Postgres database storing `users`, `books`, `user_books`, `bookmarks`, `highlights`, `messages`, and `book_files` (`BYTEA` PDFs & covers) (`schema.sql`) |
| **Clerk Backend** | `^3.41.0` | Server-side JWT verification (`verifyToken`) on every `/api/*` request (`@clerk/backend`) |

---

## Authentication & Authorization

- **Identity Provider**: Clerk with Google social sign-in.
- **API Protection**: Every `/api/*` route requires a valid `Authorization: Bearer <token>` header verified by `@clerk/backend`.
- **Admin Access Control**: Mutating book endpoints (`POST`, `PUT`, `DELETE`) are restricted to the Clerk user ID configured in `ADMIN_USER_ID`.

---

## Language, Build & Developer Tooling

| Tool | Version | Purpose |
| --- | --- | --- |
| **TypeScript** | `^7.1.2` | Strict type checking across frontend (`tsconfig.json`) and Worker (`tsconfig.worker.json`, `@cloudflare/workers-types` `^5.20261217.1`) |
| **Vite** | `^8.4.5` | Frontend dev server, `/api` proxy, and production bundler with `@vitejs/plugin-react` (`^6.4.0`) |
| **Wrangler** | `^4.177.0` | Local Worker/D1/R2 development (`wrangler dev`), database migrations (`wrangler d1 execute`), and deployment (`wrangler deploy`) |
| **npm** | — | Package management and project scripts (`dev`, `dev:api`, `typecheck`, `build`, `deploy`, `db:local`, `db:remote`) |

---

## Key Project Files

- [`package.json`](package.json) — Dependencies and npm scripts
- [`wrangler.jsonc`](wrangler.jsonc) — Cloudflare Worker and Assets configuration
- [`vite.config.ts`](vite.config.ts) — Vite + React plugin and `/api` dev proxy
- [`schema.sql`](schema.sql) — Neon Postgres schema (`users`, `books`, `user_books`, `bookmarks`, `highlights`, `messages`, `book_files`)
- [`worker/index.ts`](worker/index.ts) — Hono API and Clerk JWT middleware
- [`src/App.tsx`](src/App.tsx) — Root application, routing, and Clerk auth wrapper
- [`src/components/Reader.tsx`](src/components/Reader.tsx) — `react-pdf` reader with zoom, keyboard navigation, and progress saving
