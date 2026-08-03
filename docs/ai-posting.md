# Posting a project from your phone

Go to **sahig.ca/admin/post**, sign in with the admin password, and:

1. **Photos** — take or pick up to 8. The first is the cover; tap *Cover* on any
   other to promote it. Add optional notes for anything the photos can't show.
2. **Write the post** — the AI looks at the photos and drafts a title, summary,
   body, category, and gallery caption.
3. **Review & edit** — every field is editable. Nothing is live yet.
4. **Publish** — tick the blog post, the gallery, or both.

Photos upload straight from the phone to Supabase Storage, so large images never
pass through the server.

## One-time setup

### 1. Storage bucket

```bash
node scripts/setup-storage.js
```

Creates the public `blog-media` bucket.

### 2. Environment variables

Fill these in `.env.local` (and add the same ones in Vercel → Settings →
Environment Variables):

| Variable | Where to get it |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API → Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Project Settings → API → anon/public key |
| `AI_PROVIDER` | `claude` or `gemini` |
| `ANTHROPIC_API_KEY` | console.anthropic.com (only if `AI_PROVIDER=claude`) |
| `GEMINI_API_KEY` | aistudio.google.com/apikey (only if `AI_PROVIDER=gemini`) |

> The two `NEXT_PUBLIC_` values are required for **all** admin photo uploads, not
> just this feature. Without them, uploads fail against a placeholder URL.

### 3. Pick a provider

**An API key is not the same thing as a claude.ai or Gemini subscription.** Those
are seat licences for the chat apps; API usage is billed separately.

| Provider | Cost per post (~4 photos, ~600 words) | Notes |
|---|---|---|
| `gemini` | $0 on the free tier | Rate-limited; good enough for a few posts a week |
| `claude` + `AI_MODEL=claude-haiku-4-5` | ~$0.012 | Cheapest paid option |
| `claude` (default `claude-opus-5`) | ~$0.06 | Best writing quality |

At a dozen posts a month, Opus costs about **$0.72/month**. The $5 minimum credit
purchase lasts a very long time.

Switching providers is one line in `.env.local` — no code changes.

## Tuning the writing

The prompt lives in `buildPrompt()` in [`src/lib/ai-provider.js`](../src/lib/ai-provider.js).
It currently instructs the model to:

- write in a plain first-person-plural tradesperson voice,
- describe only what is actually visible in the photos,
- **never invent** client names, addresses, prices, square footage, dates, or brands.

That last rule matters — this is a live business site. Keep it if you edit the
prompt. Reviewing each draft before publishing is your backstop.

If drafts feel thin, set `AI_EFFORT=high` (Claude only). If they're too slow on a
phone, try `AI_EFFORT=low`.

## Known limitation

`POST /api/portfolio` writes uploaded files to `public/images/portfolio` on disk.
That works locally but **not on Vercel**, where the filesystem is ephemeral and
read-only. This flow avoids the problem by passing `imageUrl` (a Supabase URL)
instead of a file, so gallery entries created here are safe. The older
file-upload path in `/admin/leads` still needs migrating to Supabase Storage.
