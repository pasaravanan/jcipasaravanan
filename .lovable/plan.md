## Visitor Tracking & Analytics Dashboard

Add end-to-end visitor analytics: a lightweight client tracker on every public page, backend storage, and a new Analytics section inside the existing admin panel.

### 1. Database (Lovable Cloud)

New tables in `public`:

- **`visitor_sessions`**
  - `id` (uuid, pk)
  - `visitor_id` (text) — persisted in `localStorage` (uuid v4)
  - `session_id` (text) — persisted in `sessionStorage`
  - `started_at`, `last_seen_at` (timestamptz)
  - `duration_seconds` (int)
  - `device_type` (text: mobile/tablet/desktop)
  - `browser`, `os` (text)
  - `country`, `city` (text, nullable) — resolved via free `ipapi.co` from edge function
  - `referrer` (text)
  - `landing_page` (text)
  - `page_views` (int, default 1)
  - `is_bounce` (bool, default true — flipped to false once >1 pageview or >30s)

- **`visitor_pageviews`**
  - `id` (uuid, pk)
  - `session_id` (text, indexed)
  - `visitor_id` (text, indexed)
  - `page_url`, `page_path` (text)
  - `referrer` (text)
  - `created_at` (timestamptz)

RLS: public `INSERT` allowed for both (anon + authenticated); `SELECT`/`UPDATE`/`DELETE` restricted to admin via `has_role`. GRANTs added for anon/authenticated/service_role per project rules.

### 2. Edge function `track-visit`

- Accepts `{ visitor_id, session_id, page_path, page_url, referrer, device_type, browser, os, event: 'pageview' | 'heartbeat' | 'end', duration_seconds }`.
- Reads client IP from headers, calls `ipapi.co/{ip}/json` (no key required) with a timeout — best-effort country/city.
- Upserts `visitor_sessions` (create on first hit, update `last_seen_at`, `duration_seconds`, `page_views`, flip `is_bounce`).
- Inserts `visitor_pageviews` on pageview events.
- Deployed with `verify_jwt = false` so public traffic can post.

### 3. Client tracker

New file `src/lib/tracker.ts`:

- Generates/persists `visitor_id` (localStorage) + `session_id` (sessionStorage).
- Detects device/browser/OS via UA parsing (tiny inline helper, no deps).
- Sends `pageview` on route change (listens to `history` + `popstate`, and on hash-based section navigation just once per path).
- Sends `heartbeat` every 30s while tab visible; sends `end` with final `duration_seconds` via `navigator.sendBeacon` on `pagehide`/`visibilitychange:hidden`.
- Skips `/admin/*` routes.

Wired from `src/App.tsx` via a `<VisitorTracker />` mounted inside `<BrowserRouter>` (uses `useLocation` to fire on route change).

### 4. Admin Analytics page

- New route `/admin/analytics` protected by `AdminProtectedRoute`.
- Added to sidebar in `AdminLayout.tsx` (icon: `BarChart3`).
- Auto-refresh every 30s via `setInterval`.

Layout:

```text
[ Total ] [ Today ] [ Week ] [ Month ]   ← stat cards w/ % change vs prior period
[ Active now ] [ Avg session ] [ Bounce rate ]
[ Area chart: daily visitors, last 30 days                     ]
[ Bar: top pages ]              [ Bar: top countries ]
[ Donut: devices ]              [ Donut: browsers ]
[ Visitor log table — sort, filter, CSV export                  ]
```

- Charts via existing `recharts`.
- Active users = distinct `visitor_id` with `last_seen_at` within last 2 minutes.
- Bounce rate = `is_bounce=true` sessions / total sessions.
- CSV export built client-side from the table's current filtered rows.

### 5. Technical notes

- All aggregations done in-browser from a bounded query (last 30 days of sessions + pageviews) — simple, avoids extra RPCs.
- No new npm deps required (`recharts`, `date-fns` already present; UA parsing inline).
- Realtime not required — 30s polling meets the spec.
- Existing admin patterns (`AdminLayout`, `useAdminSession`, semantic tokens) reused throughout.

### Files to add
- `src/lib/tracker.ts`, `src/components/VisitorTracker.tsx`
- `src/pages/admin/AdminAnalytics.tsx`
- `supabase/functions/track-visit/index.ts`

### Files to modify
- `src/App.tsx` (route + tracker mount)
- `src/components/admin/AdminLayout.tsx` (sidebar link)
- Migration for the two tables + policies + grants.
