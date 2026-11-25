---
type: plan
date: 2026-11-25
status: active
tags: [repostudio, vercel, supabase, deployment]
---

> [!note]
> Follow-up plan to make [[Projects/RepoStudio/README|RepoStudio]] production-ready on standalone Vercel, building on the Supabase Postgres + encrypted `buffer_tokens` setup (`iprvzqpgqqhmxrcqgbah`, `ap-southeast-1`).

## 1. Replace Cursor-only auth with Vercel-compatible auth
- **Why:** [identity.ts](file:///C:/Users/curab/.gemini/antigravity/worktrees/darwin-personal-os/fix_buffer_schedule_cta_reset/Projects/RepoStudio/cursor/identity.ts#L274) returns `401 missing_header` whenever `VERCEL` is set without `x-cursor-identity-v2`, blocking all `/api/*` routes that call `requireViewer(req)` in [viewer.ts](file:///C:/Users/curab/.gemini/antigravity/worktrees/darwin-personal-os/fix_buffer_schedule_cta_reset/Projects/RepoStudio/src/lib/viewer.ts).
- **Changes:**
  - Option A (multi-user / Supabase native): add `@supabase/ssr` + `@supabase/supabase-js`, login route/UI, and verify session in `requireViewer(req)` (`workspace_id = user.id`).
  - Option B (single-user / fastest): add a signed `HttpOnly; Secure; SameSite=Lax` session cookie backed by `APP_ADMIN_PASSWORD` + `/login` page, keeping `workspace_id = "main"`.
  - Keep local dev fallback working when neither `VERCEL` nor `CURSOR_APP_ID` is set.

## 2. Move uploaded media from `.data/` to Supabase Storage
- **Why:** Vercel serverless functions have a read-only `process.cwd()` and a 4.5 MB request body limit, so [uploads/route.ts](file:///C:/Users/curab/.gemini/antigravity/worktrees/darwin-personal-os/fix_buffer_schedule_cta_reset/Projects/RepoStudio/src/app/api/uploads/route.ts) and [image-assets/route.ts](file:///C:/Users/curab/.gemini/antigravity/worktrees/darwin-personal-os/fix_buffer_schedule_cta_reset/Projects/RepoStudio/src/app/api/image-assets/route.ts) cannot write to `.data/uploads` or `.data/image-assets` or accept 100 MB Reel videos.
- **Changes:**
  - Create a Supabase Storage bucket (e.g. `repostudio-media`) with RLS policies restricting writes to authenticated/server requests.
  - Replace direct disk writes in `src/lib/image-assets.ts` and `/api/uploads` with signed upload URLs (`createSignedUploadUrl`) so the browser uploads directly to Supabase Storage (bypassing Vercel's 4.5 MB limit).
  - Return public or signed HTTPS URLs so Buffer GraphQL `createPost` can fetch Reel videos and carousel images remotely.

## 3. Environment-first secrets (no `.data/secrets/` writes on Vercel)
- **Why:** `src/lib/ai-settings.ts` and `src/lib/buffer-settings.ts` write encrypted JSON to `.data/secrets/`, which is read-only/ephemeral on Vercel.
- **Changes:**
  - Set `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `TOKEN_ENCRYPTION_KEY`, `OPENROUTER_API_KEY`, `BUFFER_CLIENT_ID`, and `BUFFER_CLIENT_SECRET` in Vercel Environment Variables.
  - Guard Settings UI secret-saving routes on `process.env.VERCEL` with a clear message when environment credentials are already active (or store per-user encrypted secrets in Postgres if needed).

## 4. Production gates & deployment
- Guard or disable `/dev/carousel-fixtures` in production (`NODE_ENV === "production"` unless explicitly enabled).
- Merge `fix/buffer-schedule-cta-reset` into `RepoStudio` `main` and push to GitHub.
- Set Vercel **Root Directory** to `Projects/RepoStudio` (if deploying from the monorepo) and verify `npm run build` (`next build && node scripts/migrate.mjs`).
- Add `https://<your-vercel-domain>/api/buffer/oauth/callback` to **Buffer Settings → API → Redirect URIs** and run a live smoke check (auth, image/video upload, Buffer OAuth + GraphQL schedule).
