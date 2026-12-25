import { corsHeaders, getServiceClient, jsonResponse, logAutomationEvent, requireAdmin } from '../_shared/auth.ts'

const FB_API = 'https://graph.facebook.com/v25.0'
const FIELDS = 'id,caption,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  const db = getServiceClient()

  // Allow either service_role (from pg_cron auto-sync) or authenticated admin JWT
  const authHeader = req.headers.get('Authorization') || ''
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''
  const isServiceCall = Boolean(serviceKey && authHeader === `Bearer ${serviceKey}`)
  if (!isServiceCall) {
    const adminCheck = await requireAdmin(req, db)
    if (adminCheck instanceof Response) return adminCheck
  }

  try {
    const body = await req.json().catch(() => ({}))
    const limit = Math.min(Math.max(Number(body.limit) || 20, 1), 50)

    const { data: account } = await db
      .from('instagram_accounts')
      .select('*')
      .eq('status', 'connected')
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (!account?.ig_user_id || !account?.access_token) {
      return jsonResponse({ error: 'No connected Instagram Professional Account found. Connect one first in Connected Account.' }, 400)
    }

    const res = await fetch(
      `${FB_API}/${account.ig_user_id}/media?fields=${FIELDS}&limit=${limit}&access_token=${encodeURIComponent(account.access_token)}`,
    )
    const data = await res.json()
    if (!res.ok) {
      const msg = data.error?.message || 'Meta Graph API failed to fetch media.'
      await logAutomationEvent(db, 'reel_sync_error', 'error', msg)
      return jsonResponse({ error: msg }, res.status)
    }

    const mediaItems = (data.data || []).filter((item: any) =>
      item.media_type === 'VIDEO' || item.media_product_type === 'REELS',
    )

    const { data: settings } = await db.from('automation_settings').select('auto_analyze_new_reels, require_manual_approval').eq('id', 1).maybeSingle()
    const autoAnalyze = settings?.auto_analyze_new_reels !== false
    const autoEnable = settings?.require_manual_approval === false
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const newReelIds: string[] = []

    let syncedCount = 0
    for (const item of mediaItems) {
      const mediaAccessible = Boolean(item.media_url)
      const { data: existing } = await db
        .from('instagram_reels')
        .select('id,processing_status')
        .eq('ig_media_id', item.id)
        .maybeSingle()

      if (existing) {
        await db.from('instagram_reels').update({
          caption: item.caption || null,
          permalink: item.permalink || null,
          thumbnail_url: item.thumbnail_url || null,
          media_url: item.media_url || null,
          media_accessible: mediaAccessible,
          published_at: item.timestamp || null,
        }).eq('id', existing.id)
      } else {
        const { data: inserted } = await db.from('instagram_reels').insert({
          account_id: account.id,
          ig_media_id: item.id,
          media_type: item.media_product_type || item.media_type || 'REELS',
          caption: item.caption || null,
          permalink: item.permalink || null,
          thumbnail_url: item.thumbnail_url || null,
          media_url: item.media_url || null,
          media_accessible: mediaAccessible,
          published_at: item.timestamp || null,
          processing_status: 'PENDING',
          automation_enabled: autoEnable,
        }).select('id').maybeSingle()
        if (inserted?.id && mediaAccessible && autoAnalyze) {
          newReelIds.push(inserted.id)
        }
      }
      syncedCount++
    }

    // Automatically trigger audio analysis for newly published Reels (non-blocking)
    for (const rid of newReelIds.slice(0, 3)) {
      fetch(`${supabaseUrl}/functions/v1/analyze-reel`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${serviceKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ reel_id: rid }),
      }).catch((err) => console.error('[ig-sync-reels] auto analyze trigger failed:', err))
    }

    await db.from('instagram_accounts').update({ last_synced_at: new Date().toISOString() }).eq('id', account.id)
    await logAutomationEvent(db, 'reel_sync', 'info', `Synced ${syncedCount} Reels (${newReelIds.length} new queued for auto-analysis)`)
    return jsonResponse({ success: true, synced: syncedCount, newly_queued: newReelIds.length })
  } catch (err) {
    console.error('[ig-sync-reels] error:', err)
    await logAutomationEvent(db, 'reel_sync_error', 'error', String(err))
    return jsonResponse({ error: String(err) }, 500)
  }
})
