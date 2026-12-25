# Instagram AI Insurance Audio & Lead Automation — Setup Guide

This system is integrated directly inside your existing Admin Dashboard (`https://pasaravananlic.in/admin`) and uses your Supabase project **`Portfolio` (`wgxuligmeqhfamkxkaiu`)**.

> **Audio-Only AI Architecture:** No image or video frame reading API is required. `analyze-reel` uses **Gemini 2.5 Flash audio input** to understand Tamil, English, and Tanglish speech directly—faster and lower cost.

---

## 1. Database Migrations (Already Applied)

The following migrations are already pushed to `wgxuligmeqhfamkxkaiu`:
- `supabase/migrations/20261225000001_instagram_ai_automation.sql` — 14 tables, RLS policies (admin-only), `instagram_accounts_safe` view, and 3 private storage buckets (`insurance-docs`, `reel-audio-fallback`, `generated-docs`).
- `supabase/migrations/20261225000002_lock_legacy_ig_config.sql` — locks down legacy `instagram_embeds` row (`display_order = -10`).

To re-run on another environment:
```bash
supabase login
supabase link --project-ref wgxuligmeqhfamkxkaiu
supabase db push
```

---

## 2. Configure Supabase Edge Function Secrets

Never place these keys in `.env` with `VITE_`:

```bash
supabase secrets set \
  GEMINI_API_KEY="your-gemini-api-key" \
  META_APP_ID="your-meta-app-id" \
  META_APP_SECRET="your-meta-app-secret" \
  META_WEBHOOK_VERIFY_TOKEN="your-random-verify-token" \
  META_OAUTH_REDIRECT_URI="https://wgxuligmeqhfamkxkaiu.supabase.co/functions/v1/ig-oauth" \
  APP_BASE_URL="https://pasaravananlic.in" \
  --project-ref wgxuligmeqhfamkxkaiu
```

---

## 3. Deploy Edge Functions

```bash
supabase functions deploy ig-oauth --project-ref wgxuligmeqhfamkxkaiu
supabase functions deploy ig-webhook --project-ref wgxuligmeqhfamkxkaiu
supabase functions deploy ig-sync-reels --project-ref wgxuligmeqhfamkxkaiu
supabase functions deploy analyze-reel --project-ref wgxuligmeqhfamkxkaiu
supabase functions deploy ig-send-dm --project-ref wgxuligmeqhfamkxkaiu
supabase functions deploy instagram-feed --project-ref wgxuligmeqhfamkxkaiu
```

*(Also redeploy your existing functions if not yet deployed on `wgxuligmeqhfamkxkaiu`: `cloudinary`, `help-bot`, `track-visit`.)*

---

## 4. Meta Developer App Setup

1. Go to [developers.facebook.com](https://developers.facebook.com) and create/select a **Business** app.
2. Add **Instagram Graph API** & **Facebook Login**.
3. Ensure your father's Instagram account is a **Professional (Business or Creator)** account linked to a Facebook Page.
4. Set **Valid OAuth Redirect URI**:
   `https://wgxuligmeqhfamkxkaiu.supabase.co/functions/v1/ig-oauth`
5. Configure **Webhooks** (Instagram product):
   - Callback URL: `https://wgxuligmeqhfamkxkaiu.supabase.co/functions/v1/ig-webhook`
   - Verify Token: exact value of `META_WEBHOOK_VERIFY_TOKEN`
   - Subscribe to fields: **`comments`**, **`messages`**
6. Request App Review for production permissions:
   - `instagram_basic`
   - `instagram_manage_comments`
   - `instagram_manage_messages`
   - `pages_show_list`
   - `pages_read_engagement`
   - `pages_manage_metadata`

### Important Meta Policy Limits
- **Private Reply API** allows **one private reply per comment** within **7 days** of the comment timestamp.
- Only comments on media owned by the connected Professional Account can receive private replies.
- Duplicate deliveries are prevented automatically via `instagram_comments.ig_comment_id` and `instagram_messages.idempotency_key`.

---

## 5. Admin Dashboard Workflow

1. **Connected Account** → Connect Instagram via Meta OAuth (or secure server-side manual token) & click **Subscribe Webhooks**.
2. **Knowledge Base** → Add verified LIC / Star Health / UTI plan details and attach official PDF brochures.
3. **Reel Management** → Click **Sync Reels**. If Meta doesn't expose an accessible audio stream, upload `.mp3`/`.m4a`/`.wav` directly.
4. **AI Video Analysis** → Click **Analyze Audio** to extract Tamil/English transcript, 3-tier verification (A. Mentioned / B. Verified / C. Unverified), 10 generated outputs, and PDF/DOCX exports.
5. Click **Approve & Enable DM** only after verifying policy accuracy.
6. **Comment Automation** → Configure Tamil & English keyword triggers (`PLAN`, `DETAILS`, `PREMIUM`, `விவரம்`, `திட்டம்`, etc.).
7. **Customer Leads & Follow-ups** → Track enquiries, add reminders/notes, update statuses, and export `.xlsx`.
