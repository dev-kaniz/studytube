# StudyTube

A focus-first learning workspace built with Next.js 14, Supabase Auth/Postgres, and the official YouTube Data API v3.

## Features in this repository

- Email/password sign-up and sign-in with Supabase Auth.
- Server-side YouTube search proxy; the API key is never exposed to the browser.
- Save videos to a per-user library.
- Row Level Security policies protect every library row.
- Responsive dark glass UI designed for focused learning.

## Requirements

- Node.js 20+
- A Supabase project
- A YouTube Data API v3 key

## Local setup

1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env.local` and fill in the values.
3. In Supabase SQL Editor, run `supabase/migrations/0001_initial_schema.sql`.
4. In Supabase Authentication URL Configuration, set the Site URL to your app URL and add `http://localhost:3000/auth/callback` to Redirect URLs.
5. Start the app: `npm run dev`

## Environment variables

| Name | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon/public key |
| `SUPABASE_SERVICE_ROLE_KEY` | Reserved for trusted server-side administration; never expose it to the browser |
| `NEXT_PUBLIC_APP_URL` | Canonical app URL |
| `YOUTUBE_API_KEY` | YouTube Data API v3 key |
| `CRON_SECRET` | Secret for future scheduled sync endpoints |

Never commit `.env.local` or service-role credentials.

## Deploy

Import this GitHub repository into Vercel, select Next.js, and add the required environment variables to the project settings. Apply the SQL migration in Supabase before using the library. Configure Supabase redirect URLs for the production domain.

## Security notes

- Authentication is email/password only.
- YouTube requests use the official Data API; this project does not scrape YouTube.
- User library data is isolated with PostgreSQL Row Level Security.
- The browser uses only the Supabase anon key. The service-role key is not used by client code.
