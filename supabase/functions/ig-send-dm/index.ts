import { corsHeaders, getServiceClient, jsonResponse, logAutomationEvent } from '../_shared/auth.ts'

const FB_API = 'https://graph.facebook.com/v25.0'
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000

async function sendMetaMessage(
  igUserId: string,
  accessToken: string,
  recipient: Record<string, string>,
  message: Record<string, unknown>,
  maxRetries = 3,
): Promise<{ ok: boolean; messageId: string | null; error: string; attempts: number }> {
  let lastErr = ''
  let attempt = 0
  while (attempt < maxRetries) {
    attempt++
    try {
      const res = await fetch(`${FB_API}/${igUserId}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ recipient, message }),
      })
      const data = await res.json()
      if (res.ok && (data.message_id || data.recipient_id)) {
        return { ok: true, messageId: data.message_id || null, error: '', attempts: attempt }
      }
      lastErr = data.error?.message || `HTTP ${res.status}`
      if (res.status < 500 && res.status !== 429) break
    } catch (err) {
      lastErr = String(err)
    }
    await new Promise((r) => setTimeout(r, 500 * attempt))
  }
  return { ok: false, messageId: null, error: lastErr, attempts: attempt }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  const db = getServiceClient()

  const authHeader = req.headers.get('Authorization') || ''
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''
  const isServiceCall = Boolean(serviceKey && authHeader === `Bearer ${serviceKey}`)

  if (!isServiceCall) {
    if (!authHeader.startsWith('Bearer ')) return jsonResponse({ error: 'Unauthorized' }, 401)
    const token = authHeader.replace('Bearer ', '')
    const { data: userData } = await db.auth.getUser(token)
    if (!userData?.user) return jsonResponse({ error: 'Unauthorized' }, 401)
    const { data: roleRow } = await db
      .from('user_roles')
      .select('role')
      .eq('user_id', userData.user.id)
      .eq('role', 'admin')
      .maybeSingle()
    if (!roleRow) return jsonResponse({ error: 'Forbidden' }, 403)
  }

  try {
    const body = await req.json().catch(() => ({}))
    const {
      reel_id,
      comment_id,
      ig_comment_id,
      lead_id,
      recipient_ig_id,
      recipient_username,
      message_text,
      message_payload, // Optional structured Meta attachment (Generic/Button template)
      template_id,
      idempotency_key,
    } = body

    if ((!ig_comment_id && !recipient_ig_id) || (!message_text && !message_payload) || !idempotency_key) {
      return jsonResponse({ error: 'recipient (ig_comment_id or recipient_ig_id), message, and idempotency_key are required' }, 400)
    }

    // Enforce idempotency
    const { data: existing } = await db
      .from('instagram_messages')
      .select('id,status,ig_message_id')
      .eq('idempotency_key', idempotency_key)
      .maybeSingle()

    if (existing && (existing.status === 'sent' || existing.status === 'delivered')) {
      return jsonResponse({ skipped: true, reason: 'Already sent', message_id: existing.ig_message_id })
    }

    // Enforce Meta 7-day private reply window when replying to a comment
    if (ig_comment_id && comment_id) {
      const { data: commentRow } = await db
        .from('instagram_comments')
        .select('commented_at')
        .eq('id', comment_id)
        .maybeSingle()

      if (commentRow?.commented_at && Date.now() - new Date(commentRow.commented_at).getTime() > SEVEN_DAYS_MS) {
        await db.from('instagram_messages').upsert({
          reel_id: reel_id ?? null,
          comment_id,
          recipient_ig_id: recipient_ig_id ?? null,
          recipient_username: recipient_username ?? null,
          direction: 'outbound',
          message_text: message_text || '[template]',
          template_id: template_id ?? null,
          idempotency_key,
          status: 'skipped',
          error_message: 'Comment is older than Meta 7-day private reply window.',
        }, { onConflict: 'idempotency_key' })
        return jsonResponse({ skipped: true, reason: 'Outside 7-day Meta private reply window' })
      }
    }

    const { data: account } = await db
      .from('instagram_accounts')
      .select('ig_user_id,access_token,status')
      .eq('status', 'connected')
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (!account?.ig_user_id || !account?.access_token) {
      return jsonResponse({ error: 'No connected Instagram account token available.' }, 400)
    }

    const { data: settings } = await db.from('automation_settings').select('max_retry_attempts').eq('id', 1).maybeSingle()
    const maxRetries = Math.min(Math.max(settings?.max_retry_attempts ?? 3, 1), 5)

    const recipient: Record<string, string> = ig_comment_id
      ? { comment_id: ig_comment_id }
      : { id: recipient_ig_id }

    const primaryMessage: Record<string, unknown> = message_payload || { text: message_text }

    // Attempt structured button template first; if Meta rejects template on private reply, fallback gracefully to plain text
    let result = await sendMetaMessage(account.ig_user_id, account.access_token, recipient, primaryMessage, maxRetries)
    if (!result.ok && message_payload && message_text) {
      await logAutomationEvent(
        db,
        'dm_template_fallback',
        'warn',
        `Template message rejected by Meta (${result.error}); falling back to plain text`,
        { idempotency_key },
        { reel_id, comment_id },
      )
      result = await sendMetaMessage(account.ig_user_id, account.access_token, recipient, { text: message_text }, 2)
    }

    if (result.ok) {
      await db.from('instagram_messages').upsert({
        reel_id: reel_id ?? null,
        comment_id: comment_id ?? null,
        recipient_ig_id: recipient_ig_id ?? null,
        recipient_username: recipient_username ?? null,
        direction: 'outbound',
        message_text: message_text || '[button_template]',
        template_id: template_id ?? null,
        ig_message_id: result.messageId,
        idempotency_key,
        status: 'sent',
        retry_count: result.attempts - 1,
        error_message: null,
        sent_at: new Date().toISOString(),
      }, { onConflict: 'idempotency_key' })

      if (comment_id) await db.from('instagram_comments').update({ processing_status: 'dm_sent' }).eq('id', comment_id)
      if (lead_id) await db.from('customer_leads').update({ dm_status: 'sent', status: 'DM Sent' }).eq('id', lead_id)

      await logAutomationEvent(db, 'dm_sent', 'info', `Sent DM (${message_payload ? 'button_template' : 'text'})`, { igMessageId: result.messageId }, { reel_id, comment_id })
      return jsonResponse({ success: true, message_id: result.messageId })
    }

    await db.from('instagram_messages').upsert({
      reel_id: reel_id ?? null,
      comment_id: comment_id ?? null,
      recipient_ig_id: recipient_ig_id ?? null,
      recipient_username: recipient_username ?? null,
      direction: 'outbound',
      message_text: message_text || '[button_template]',
      template_id: template_id ?? null,
      idempotency_key,
      status: 'failed',
      retry_count: result.attempts,
      error_message: result.error,
    }, { onConflict: 'idempotency_key' })

    if (comment_id) await db.from('instagram_comments').update({ processing_status: 'failed' }).eq('id', comment_id)
    if (lead_id) await db.from('customer_leads').update({ dm_status: 'failed' }).eq('id', lead_id)
    await logAutomationEvent(db, 'dm_failed', 'error', `Failed to send DM: ${result.error}`, { idempotency_key }, { reel_id, comment_id })
    return jsonResponse({ error: result.error }, 502)
  } catch (err) {
    console.error('[ig-send-dm] error:', err)
    await logAutomationEvent(db, 'dm_error', 'error', String(err))
    return jsonResponse({ error: String(err) }, 500)
  }
})
