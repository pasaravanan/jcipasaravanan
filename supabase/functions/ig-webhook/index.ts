import { getServiceClient, jsonResponse, logAutomationEvent, renderTemplate } from '../_shared/auth.ts'

const FB_API = 'https://graph.facebook.com/v25.0'
const PROFILE_HANDLE = 'lifecarecenterpasaravanan'
const PROFILE_URL = `https://www.instagram.com/${PROFILE_HANDLE}/`
const MASTER_PDF_URL = 'https://res.cloudinary.com/se9tezcj/image/upload/v1798182200/saravanan-plan-pdfs/life-care-center-master-guide.pdf'

async function verifySignature(rawBody: string, signatureHeader: string | null, secret: string): Promise<boolean> {
  if (!secret) return true
  if (!signatureHeader?.startsWith('sha256=')) return false
  const expectedHex = signatureHeader.slice(7)
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(rawBody))
  const computedHex = Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, '0')).join('')
  return computedHex === expectedHex
}

function matchesRule(commentText: string, rule: { keywords: string[]; match_type: string }): string | null {
  const normalized = commentText.trim().toLowerCase()
  for (const rawKw of rule.keywords || []) {
    const kw = rawKw.trim().toLowerCase()
    if (!kw) continue
    if (rule.match_type === 'exact' && normalized === kw) return rawKw
    if (rule.match_type === 'word') {
      const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      if (new RegExp(`(^|[\\s,.;!?])${escaped}([\\s,.;!?]|$)`, 'i').test(normalized)) return rawKw
    }
    if (rule.match_type === 'contains' && normalized.includes(kw)) return rawKw
  }
  return null
}

function buildFollowGateTemplate(reelId: string, cardTitle: string, cardSubtitle: string) {
  return {
    attachment: {
      type: 'template',
      payload: {
        template_type: 'generic',
        elements: [
          {
            title: cardTitle.slice(0, 78),
            subtitle: cardSubtitle.slice(0, 78),
            buttons: [
              {
                type: 'web_url',
                url: PROFILE_URL,
                title: 'Follow Profile',
              },
              {
                type: 'postback',
                title: 'I Followed',
                payload: `FOLLOW_CHECK:${reelId}`,
              },
            ],
          },
        ],
      },
    },
  }
}

function buildPdfButtonTemplate(cardTitle: string, cardSubtitle: string, pdfUrl: string, whatsappUrl: string) {
  const buttons: Record<string, unknown>[] = []
  if (pdfUrl && pdfUrl.startsWith('https://')) {
    buttons.push({
      type: 'web_url',
      url: pdfUrl,
      title: 'Download Plan PDF',
    })
  }
  buttons.push({
    type: 'web_url',
    url: whatsappUrl,
    title: 'WhatsApp Advisor',
  })
  return {
    attachment: {
      type: 'template',
      payload: {
        template_type: 'generic',
        elements: [
          {
            title: cardTitle.slice(0, 78),
            subtitle: cardSubtitle.slice(0, 78),
            buttons,
          },
        ],
      },
    },
  }
}

async function checkUserFollowsBusiness(senderId: string, accessToken: string): Promise<boolean | null> {
  try {
    const res = await fetch(
      `${FB_API}/${encodeURIComponent(senderId)}?fields=is_user_follow_business&access_token=${encodeURIComponent(accessToken)}`,
    )
    if (!res.ok) return null
    const data = await res.json()
    if (typeof data.is_user_follow_business === 'boolean') return data.is_user_follow_business
    return null
  } catch {
    return null
  }
}

Deno.serve(async (req) => {
  const db = getServiceClient()

  // Meta Webhook Verification Challenge (GET)
  if (req.method === 'GET') {
    const url = new URL(req.url)
    const mode = url.searchParams.get('hub.mode')
    const token = url.searchParams.get('hub.verify_token')
    const challenge = url.searchParams.get('hub.challenge')
    const expected = Deno.env.get('META_WEBHOOK_VERIFY_TOKEN')

    if (mode === 'subscribe' && expected && token === expected) {
      return new Response(challenge || '', { status: 200 })
    }
    return new Response('Forbidden', { status: 403 })
  }

  if (req.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405)

  const rawBody = await req.text()
  const appSecret = Deno.env.get('META_APP_SECRET') || ''
  const sigHeader = req.headers.get('x-hub-signature-256')

  if (appSecret && !(await verifySignature(rawBody, sigHeader, appSecret))) {
    await logAutomationEvent(db, 'webhook_signature_invalid', 'warn', 'Rejected webhook with invalid signature')
    return new Response('Invalid signature', { status: 401 })
  }

  let payload: any
  try {
    payload = JSON.parse(rawBody)
  } catch {
    return jsonResponse({ error: 'Invalid JSON' }, 400)
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

  const dispatchDm = (body: Record<string, unknown>) =>
    fetch(`${supabaseUrl}/functions/v1/ig-send-dm`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${serviceKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    }).catch((err) => console.error('[ig-webhook] async ig-send-dm failed:', err))

  try {
    const { data: settings } = await db.from('automation_settings').select('*').eq('id', 1).maybeSingle()
    const whatsappDigits = String(settings?.advisor_whatsapp || '919842362462').replace(/\D/g, '')
    const whatsappUrl = `https://wa.me/${whatsappDigits.startsWith('91') ? whatsappDigits : `91${whatsappDigits}`}`
    const entries = Array.isArray(payload?.entry) ? payload.entry : []

    for (const entry of entries) {
      // 1. COMMENT EVENTS -> Send Follow-Gate Button Template (NO raw visible URL!)
      const changes = Array.isArray(entry.changes) ? entry.changes : []
      for (const change of changes) {
        if (change.field !== 'comments') continue
        const val = change.value || {}
        const igCommentId = String(val.id || '')
        const igMediaId = String(val.media?.id || '')
        const commentText = String(val.text || '').trim()
        const commenterId = val.from?.id ? String(val.from.id) : null
        const commenterUsername = val.from?.username ? String(val.from.username) : null

        if (!igCommentId || !igMediaId || !commentText) continue

        const { data: reel } = await db
          .from('instagram_reels')
          .select('*, video_analysis(exact_policy_name, policy_number), generated_content(detailed_summary, dm_response_text, pdf_storage_path)')
          .eq('ig_media_id', igMediaId)
          .maybeSingle()

        const { data: insertedComment, error: insertErr } = await db
          .from('instagram_comments')
          .insert({
            reel_id: reel?.id ?? null,
            ig_media_id: igMediaId,
            ig_comment_id: igCommentId,
            commenter_ig_id: commenterId,
            commenter_username: commenterUsername,
            comment_text: commentText,
            processing_status: 'received',
            raw_payload: val,
          })
          .select()
          .maybeSingle()

        if (insertErr) {
          if (insertErr.code === '23505') continue
          await logAutomationEvent(db, 'webhook_comment_error', 'error', insertErr.message, { igCommentId })
          continue
        }

        if (!reel) {
          await db.from('instagram_comments').update({ processing_status: 'ignored' }).eq('id', insertedComment!.id)
          continue
        }

        const { data: rules } = await db
          .from('automation_rules')
          .select('*')
          .eq('is_active', true)
          .or(`reel_id.eq.${reel.id},reel_id.is.null`)
          .order('priority', { ascending: true })

        const sortedRules = (rules || []).sort((a: any, b: any) => {
          if (a.reel_id && !b.reel_id) return -1
          if (!a.reel_id && b.reel_id) return 1
          return (a.priority ?? 10) - (b.priority ?? 10)
        })

        let matchedRule: any = null
        let matchedKeyword: string | null = null
        for (const r of sortedRules) {
          const hit = matchesRule(commentText, r)
          if (hit) {
            matchedRule = r
            matchedKeyword = hit
            break
          }
        }

        if (!matchedRule) {
          await db.from('instagram_comments').update({ processing_status: 'ignored' }).eq('id', insertedComment!.id)
          continue
        }

        const analysis = Array.isArray(reel.video_analysis) ? reel.video_analysis[0] : reel.video_analysis
        const policyTitle = (analysis?.exact_policy_name || 'LIC Insurance Plan').slice(0, 50)

        const { data: lead } = await db.from('customer_leads').insert({
          reel_id: reel.id,
          comment_id: insertedComment!.id,
          plan_id: reel.plan_id ?? null,
          ig_user_id: commenterId,
          ig_username: commenterUsername,
          comment_text: commentText,
          commented_at: new Date().toISOString(),
          reel_title: (reel.caption || '').slice(0, 120) || `Reel ${igMediaId}`,
          interested_policy: policyTitle,
          dm_status: 'queued',
          status: 'New Enquiry',
        }).select().maybeSingle()

        if (!reel.automation_enabled || (settings?.require_manual_approval && reel.processing_status !== 'APPROVED')) {
          await db.from('instagram_comments').update({
            matched_rule_id: matchedRule.id,
            matched_keyword: matchedKeyword,
            processing_status: 'matched',
          }).eq('id', insertedComment!.id)
          continue
        }

        await db.from('instagram_comments').update({
          matched_rule_id: matchedRule.id,
          matched_keyword: matchedKeyword,
          processing_status: 'dm_queued',
        }).eq('id', insertedComment!.id)

        // Step 1: Send UNIQUE Follow-Gate card tailored to THIS exact Reel
        const genContent = Array.isArray(reel.generated_content) ? reel.generated_content[0] : reel.generated_content
        const reelTopic = (analysis?.exact_policy_name || (reel.caption || '').split('\n')[0] || 'LIC Plan Guide').slice(0, 50)
        const followTitle = `Vanakkam! ${reelTopic}`
        const followSubtitle = `Follow @${PROFILE_HANDLE} to unlock this video's PDF guide!`
        const followPayload = buildFollowGateTemplate(reel.id, followTitle, followSubtitle)
        const fallbackText = `Vanakkam! Welcome to Life Care Center. Please follow @${PROFILE_HANDLE} and reply "FOLLOWED" to unlock your ${reelTopic} PDF guide.`

        await dispatchDm({
          reel_id: reel.id,
          comment_id: insertedComment!.id,
          ig_comment_id: igCommentId,
          lead_id: lead?.id ?? null,
          recipient_ig_id: commenterId,
          recipient_username: commenterUsername,
          message_text: fallbackText,
          message_payload: followPayload,
          idempotency_key: `comment:${igCommentId}`,
        })
      }

      // 2. MESSAGING EVENTS -> Handle "I Followed" Postback OR Inbound Reply
      const messaging = Array.isArray(entry.messaging) ? entry.messaging : []
      for (const m of messaging) {
        const senderId = m.sender?.id ? String(m.sender.id) : null
        if (!senderId || m.message?.is_echo) continue

        const postbackPayload = m.postback?.payload ? String(m.postback.payload) : ''
        const text = m.message?.text ? String(m.message.text).trim() : ''
        const mid = m.message?.mid ? String(m.message.mid) : (m.postback?.mid ? String(m.postback.mid) : `pb_${Date.now()}`)

        const isFollowCheck =
          postbackPayload.startsWith('FOLLOW_CHECK:') ||
          /^(followed|done|i followed|follow|yes)$/i.test(text)

        if (isFollowCheck) {
          const targetReelId = postbackPayload.startsWith('FOLLOW_CHECK:')
            ? postbackPayload.replace('FOLLOW_CHECK:', '')
            : null

          const { data: account } = await db
            .from('instagram_accounts')
            .select('access_token')
            .eq('status', 'connected')
            .order('updated_at', { ascending: false })
            .limit(1)
            .maybeSingle()

          const follows = account?.access_token
            ? await checkUserFollowsBusiness(senderId, account.access_token)
            : null

          // Locate target Reel (or latest Reel this lead commented on)
          let reelIdToUse = targetReelId
          if (!reelIdToUse) {
            const { data: lastLead } = await db
              .from('customer_leads')
              .select('reel_id')
              .eq('ig_user_id', senderId)
              .order('created_at', { ascending: false })
              .limit(1)
              .maybeSingle()
            reelIdToUse = lastLead?.reel_id || null
          }

          if (follows === false) {
            // User explicitly hasn't followed yet -> send polite reminder with Follow + Retry buttons
            const retryPayload = buildFollowGateTemplate(
              reelIdToUse || '',
              'Please Follow First!',
              `Tap Follow @${PROFILE_HANDLE}, then tap "I Followed" to unlock your PDF.`,
            )
            await dispatchDm({
              reel_id: reelIdToUse,
              recipient_ig_id: senderId,
              message_text: `It looks like you haven't followed @${PROFILE_HANDLE} yet! Please tap Follow and press "I Followed" again to unlock your PDF guide.`,
              message_payload: retryPayload,
              idempotency_key: `follow_retry:${mid}`,
            })
            continue
          }

          // Follow verified (true) OR field unavailable (null) -> Deliver UNIQUE PDF card for THIS exact Reel
          let policyTitle = 'LIC Plan Guide'
          let pdfSubtitle = 'Thank you for following! Tap below to open your video guide.'
          let pdfUrl = ''
          if (reelIdToUse) {
            const { data: reelRow } = await db
              .from('instagram_reels')
              .select('caption, video_analysis(exact_policy_name, father_explanation), generated_content(detailed_summary, pdf_storage_path)')
              .eq('id', reelIdToUse)
              .maybeSingle()
            const analysis = Array.isArray(reelRow?.video_analysis) ? reelRow?.video_analysis[0] : reelRow?.video_analysis
            const gc = Array.isArray(reelRow?.generated_content) ? reelRow?.generated_content[0] : reelRow?.generated_content
            policyTitle = (analysis?.exact_policy_name || (reelRow?.caption || '').split('\n')[0] || 'LIC Plan Guide').slice(0, 50)
            pdfSubtitle = (gc?.detailed_summary || analysis?.father_explanation || 'Tap below to download your personalized plan guide PDF.').slice(0, 78)
            pdfUrl = gc?.pdf_storage_path || MASTER_PDF_URL
          } else {
            pdfUrl = MASTER_PDF_URL
          }

          const pdfPayload = buildPdfButtonTemplate(`${policyTitle} PDF`, pdfSubtitle, pdfUrl, whatsappUrl)
          const pdfFallback = renderTemplate(
            `Vanakkam! Thank you for following @${PROFILE_HANDLE}. Please tap the button to open your ${policyTitle} guide or WhatsApp {{contact_whatsapp}}.`,
            { contact_whatsapp: settings?.advisor_whatsapp || '+91 98423 62462' },
          )

          await dispatchDm({
            reel_id: reelIdToUse,
            recipient_ig_id: senderId,
            message_text: pdfFallback,
            message_payload: pdfPayload,
            idempotency_key: `pdf_unlock:${senderId}:${reelIdToUse || 'default'}`,
          })

          // Mark lead as Interested
          await db
            .from('customer_leads')
            .update({ status: 'Interested' })
            .eq('ig_user_id', senderId)
          continue
        }

        // Log normal inbound customer reply
        if (text) {
          await db.from('instagram_messages').upsert({
            recipient_ig_id: senderId,
            direction: 'inbound',
            message_text: text,
            ig_message_id: mid,
            idempotency_key: `inbound:${mid}`,
            status: 'delivered',
            sent_at: new Date().toISOString(),
          }, { onConflict: 'idempotency_key' })

          const { data: lead } = await db
            .from('customer_leads')
            .select('id,status')
            .eq('ig_user_id', senderId)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle()

          if (lead) {
            if (lead.status === 'New Enquiry' || lead.status === 'DM Sent') {
              await db.from('customer_leads').update({ status: 'Interested' }).eq('id', lead.id)
            }
            await db.from('lead_followups').insert({
              lead_id: lead.id,
              channel: 'instagram_dm',
              note: `Customer replied on Instagram: "${text}"`,
            })
          }
        }
      }
    }

    return jsonResponse({ received: true })
  } catch (err) {
    console.error('[ig-webhook] error:', err)
    await logAutomationEvent(db, 'webhook_error', 'error', String(err))
    return jsonResponse({ received: true, warning: String(err) })
  }
})
