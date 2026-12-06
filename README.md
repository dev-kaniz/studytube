# StudyTube

StudyTube is a focus-first YouTube study workspace built with Next.js 15, Supabase Auth/Postgres, and the official YouTube Data API v3.

## Features

- Email/password sign-up and sign-in with Supabase Auth.
- Server-side YouTube search and channel lookup; the API key is never sent to the browser.
- Channel Explorer with synced videos and playlists.
- Save videos to a private library without deleting watch history or notes when unsaving.
- Custom YouTube IFrame player with playback progress and resume support.
- Study notes, bookmarks, watch history, and daily study goals.
- Profile settings and private owner-only avatar uploads.
- Responsive dark UI and PWA install/offline fallback support.

## Requirements

- Node.js 20+
- A Supabase project
- A YouTube Data API v3 key restricted to the YouTube Data API v3

## Local setup

1. Install dependencies: `npm install`.
2. Copy `.env.example` to `.env.local` and fill in the required values.
3. In Supabase SQL Editor, apply these files in order if they are not already applied:
   - `supabase/migrations/0002_studytube_core_schema.sql`
   - `supabase/migrations/0004_profile_avatar_storage.sql`
   - `supabase/migrations/0005_saved_videos_and_fk_indexes.sql`
   - `supabase/migrations/0006_daily_study_sessions.sql`
4. In Supabase Authentication URL Configuration, set the Site URL to your app URL and add both `http://localhost:3000/auth/callback` and your production `https://studytube-studytube.vercel.app/auth/callback` redirect URLs.
5. Start the app: `npm run dev`.

## Required environment variables

| Name | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase public anon key |
| `NEXT_PUBLIC_APP_URL` | Canonical app URL |
| `YOUTUBE_API_KEY` | Server-side YouTube Data API v3 key |

`SUPABASE_SERVICE_ROLE_KEY` and `CRON_SECRET` are optional and must remain server-only. The scheduled background sync is intentionally disabled until those credentials are configured; users can refresh their own channels from Channel Explorer.

## Deploy

Import this GitHub repository into Vercel, select Next.js, and add the required environment variables to Production, Preview, and Development. Apply the Supabase migrations above before using the app. Configure the Supabase Site URL and redirect URLs for the production domain.

## Security notes

- Authentication is email/password only.
- YouTube requests use the official Data API; this project does not scrape YouTube.
- Every public application table has RLS enabled with owner-scoped policies.
- The browser uses only the Supabase public anon key. Never expose a service-role or secret key through a `NEXT_PUBLIC_` variable.
- The avatars bucket serves public image URLs; uploads, updates, and deletes are restricted to the authenticated owner folder.
