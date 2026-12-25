import { corsHeaders, getServiceClient, jsonResponse, logAutomationEvent, requireAdmin } from '../_shared/auth.ts'

const FB_API = 'https://graph.facebook.com/v25.0'
const OAUTH_SCOPES = [
  'instagram_basic',
  'instagram_manage_comments',
  'instagram_manage_messages',
  'pages_show_list',
  'pages_read_engagement',
  'pages_manage_metadata',
].join(',')

async function exchangeForLongLivedToken(shortToken: string, appId: string, appSecret: string) {
  const url = `${FB_API}/oauth/access_token?grant_type=fb_exchange_token&client_id=${encodeURIComponent(appId)}&client_secret=${encodeURIComponent(appSecret)}&fb_exchange_token=${encodeURIComponent(shortToken)}`
  const res = await fetch(url)
  const data = await res.json()
  if (!res.ok || !data.access_token) {
    throw new Error(data.error?.message || 'Failed to exchange short-lived token for long-lived token')
  }
  return {
    access_token: data.access_token as string,
    expires_at: new Date(Date.now() + (data.expires_in || 5184000) * 1000).toISOString(),
  }
}

async function discoverInstagramAccount(accessToken: string) {
  const pagesRes = await fetch(
    `${FB_API}/me/accounts?fields=id,name,access_token,instagram_business_account{id,username,name,profile_picture_url}&access_token=${encodeURIComponent(accessToken)}`,
  )
  const pagesData = await pagesRes.json()
  if (!pagesRes.ok) {
    throw new Error(pagesData.error?.message || 'Failed to list connected Facebook Pages')
  }
  const pageWithIg = (pagesData.data || []).find((p: any) => p.instagram_business_account?.id)
  if (!pageWithIg) {
    throw new Error('No Facebook Page with a linked Instagram Professional Account was found.')
  }
  const ig = pageWithIg.instagram_business_account
  return {
    page_id: pageWithIg.id as string,
    page_name: pageWithIg.name as string,
    page_access_token: (pageWithIg.access_token || accessToken) as string,
    ig_user_id: ig.id as string,
    ig_username: (ig.username || '') as string,
    account_name: (ig.name || ig.username || '') as string,
    profile_picture_url: (ig.profile_picture_url || null) as string | null,
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  const db = getServiceClient()

  try {
    // Handle Meta OAuth redirect callback (GET)
    if (req.method === 'GET') {
      const url = new URL(req.url)
      const code = url.searchParams.get('code')
      const appBaseUrl = Deno.env.get('APP_BASE_URL') || 'https://pasaravananlic.in'
      const redirectUri = Deno.env.get('META_OAUTH_REDIRECT_URI') || `${Deno.env.get('SUPABASE_URL')}/functions/v1/ig-oauth`
      const appId = Deno.env.get('META_APP_ID') || ''
      const appSecret = Deno.env.get('META_APP_SECRET') || ''

      if (!code || !appId || !appSecret) {
        const err = url.searchParams.get('error_description') || 'Missing OAuth code or Meta App credentials'
        return Response.redirect(`${appBaseUrl}/admin/instagram-automation/account?error=${encodeURIComponent(err)}`, 302)
      }

      const tokenRes = await fetch(
        `${FB_API}/oauth/access_token?client_id=${encodeURIComponent(appId)}&redirect_uri=${encodeURIComponent(redirectUri)}&client_secret=${encodeURIComponent(appSecret)}&code=${encodeURIComponent(code)}`,
      )
      const tokenData = await tokenRes.json()
      if (!tokenRes.ok || !tokenData.access_token) {
        throw new Error(tokenData.error?.message || 'OAuth code exchange failed')
      }

      const longLived = await exchangeForLongLivedToken(tokenData.access_token, appId, appSecret)
      const discovered = await discoverInstagramAccount(longLived.access_token)

      await db.from('instagram_accounts').upsert({
        ig_user_id: discovered.ig_user_id,
        ig_username: discovered.ig_username,
        account_name: discovered.account_name,
        page_id: discovered.page_id,
        page_name: discovered.page_name,
        profile_picture_url: discovered.profile_picture_url,
        access_token: discovered.page_access_token,
        app_id: appId,
        token_expires_at: longLived.expires_at,
        permissions: OAUTH_SCOPES.split(','),
        status: 'connected',
        last_error: null,
      }, { onConflict: 'ig_user_id' })

      await logAutomationEvent(db, 'oauth_connect', 'info', `Connected Instagram account @${discovered.ig_username}`)
      return Response.redirect(`${appBaseUrl}/admin/instagram-automation/account?connected=1`, 302)
    }

    // All POST actions require Admin JWT
    const adminCheck = await requireAdmin(req, db)
    if (adminCheck instanceof Response) return adminCheck

    const body = await req.json().catch(() => ({}))
    const action = body.action as string

    if (action === 'get-status') {
      const { data: account } = await db
        .from('instagram_accounts')
        .select('id,ig_user_id,ig_username,account_name,page_id,page_name,profile_picture_url,token_expires_at,permissions,webhook_subscribed,status,last_synced_at,last_error,updated_at')
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle()

      return jsonResponse({
        account: account || null,
        oauth_configured: Boolean(Deno.env.get('META_APP_ID') && Deno.env.get('META_APP_SECRET')),
        webhook_url: `${Deno.env.get('SUPABASE_URL')}/functions/v1/ig-webhook`,
        redirect_uri: Deno.env.get('META_OAUTH_REDIRECT_URI') || `${Deno.env.get('SUPABASE_URL')}/functions/v1/ig-oauth`,
      })
    }

    if (action === 'get-auth-url') {
      const appId = Deno.env.get('META_APP_ID')
      const redirectUri = Deno.env.get('META_OAUTH_REDIRECT_URI') || `${Deno.env.get('SUPABASE_URL')}/functions/v1/ig-oauth`
      if (!appId) {
        return jsonResponse({ error: 'META_APP_ID is not configured in Supabase Edge Function Secrets yet.' }, 400)
      }
      const state = crypto.randomUUID()
      const authUrl = `https://www.facebook.com/v25.0/dialog/oauth?client_id=${encodeURIComponent(appId)}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=${encodeURIComponent(OAUTH_SCOPES)}&response_type=code&state=${encodeURIComponent(state)}`
      return jsonResponse({ auth_url: authUrl, redirect_uri: redirectUri })
    }

    if (action === 'save-manual-token') {
      const { ig_user_id, access_token, ig_username, page_id, page_name, app_id, app_secret } = body
      if (!ig_user_id || !access_token) {
        return jsonResponse({ error: 'ig_user_id and access_token are required.' }, 400)
      }
      let finalToken = String(access_token).trim()
      let expiresAt: string | null = null
      const effectiveAppId = String(app_id || Deno.env.get('META_APP_ID') || '').trim()
      const effectiveSecret = String(app_secret || Deno.env.get('META_APP_SECRET') || '').trim()

      if (effectiveAppId && effectiveSecret) {
        try {
          const exchanged = await exchangeForLongLivedToken(finalToken, effectiveAppId, effectiveSecret)
          finalToken = exchanged.access_token
          expiresAt = exchanged.expires_at
        } catch (err) {
          await logAutomationEvent(db, 'oauth_exchange', 'warn', `Token exchange skipped: ${String(err)}`)
        }
      }

      const { error } = await db.from('instagram_accounts').upsert({
        ig_user_id: String(ig_user_id).trim(),
        ig_username: ig_username || null,
        page_id: page_id || null,
        page_name: page_name || null,
        access_token: finalToken,
        app_id: effectiveAppId || null,
        token_expires_at: expiresAt,
        status: 'connected',
        last_error: null,
      }, { onConflict: 'ig_user_id' })

      if (error) return jsonResponse({ error: error.message }, 500)
      await logAutomationEvent(db, 'manual_token_save', 'info', `Saved token securely for IG user ${ig_user_id}`)
      return jsonResponse({ success: true, expires_at: expiresAt })
    }

    if (action === 'refresh-token') {
      const { data: account } = await db
        .from('instagram_accounts')
        .select('*')
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle()

      if (!account?.access_token) {
        return jsonResponse({ error: 'No connected Instagram account found.' }, 404)
      }
      const appId = account.app_id || Deno.env.get('META_APP_ID') || ''
      const appSecret = Deno.env.get('META_APP_SECRET') || ''
      if (!appId || !appSecret) {
        return jsonResponse({ error: 'META_APP_ID and META_APP_SECRET must be configured to refresh token.' }, 400)
      }
      const refreshed = await exchangeForLongLivedToken(account.access_token, appId, appSecret)
      await db.from('instagram_accounts').update({
        access_token: refreshed.access_token,
        token_expires_at: refreshed.expires_at,
        status: 'connected',
        last_error: null,
      }).eq('id', account.id)

      await logAutomationEvent(db, 'token_refresh', 'info', 'Refreshed Meta long-lived access token')
      return jsonResponse({ success: true, expires_at: refreshed.expires_at })
    }

    if (action === 'subscribe-webhooks') {
      const { data: account } = await db
        .from('instagram_accounts')
        .select('*')
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle()

      if (!account?.page_id || !account?.access_token) {
        return jsonResponse({ error: 'A connected Page ID and access token are required to subscribe webhooks.' }, 400)
      }

      // 1. Subscribe Page 'feed' (avoiding 'messages' which requires pages_messaging permission)
      let pageToken = account.access_token
      try {
        const pagesRes = await fetch(`${FB_API}/me/accounts?fields=id,access_token&access_token=${encodeURIComponent(account.access_token)}`)
        const pagesData = await pagesRes.json()
        const match = (pagesData.data || []).find((p: any) => p.id === account.page_id)
        if (match?.access_token) pageToken = match.access_token
      } catch {
        // fallback to account.access_token
      }

      const subRes = await fetch(
        `${FB_API}/${account.page_id}/subscribed_apps?subscribed_fields=feed&access_token=${encodeURIComponent(pageToken)}`,
        { method: 'POST' },
      )
      const subData = await subRes.json()
      if (!subRes.ok || !subData.success) {
        const msg = subData.error?.message || 'Failed to subscribe Page webhook'
        await db.from('instagram_accounts').update({ last_error: msg }).eq('id', account.id)
        await logAutomationEvent(db, 'webhook_subscribe', 'error', msg)
        return jsonResponse({ error: msg }, 400)
      }

      // 2. Subscribe app-level Instagram webhook (comments,messages) when app credentials exist
      const appId = account.app_id || Deno.env.get('META_APP_ID') || ''
      const appSecret = account.app_secret || Deno.env.get('META_APP_SECRET') || ''
      const verifyToken = Deno.env.get('META_WEBHOOK_VERIFY_TOKEN') || ''
      let igSubscribed = false
      if (appId && appSecret && verifyToken) {
        const params = new URLSearchParams({
          object: 'instagram',
          callback_url: `${Deno.env.get('SUPABASE_URL')}/functions/v1/ig-webhook`,
          fields: 'comments,messages,messaging_postbacks',
          verify_token: verifyToken,
          access_token: `${appId}|${appSecret}`,
        })
        const appSubRes = await fetch(`${FB_API}/${appId}/subscriptions`, { method: 'POST', body: params })
        const appSubData = await appSubRes.json()
        igSubscribed = Boolean(appSubRes.ok && appSubData.success)
      }

      await db.from('instagram_accounts').update({ webhook_subscribed: true, last_error: null }).eq('id', account.id)
      await logAutomationEvent(db, 'webhook_subscribe', 'info', `Subscribed Page ${account.page_id} feed webhook${igSubscribed ? ' & Instagram comments/messages webhook' : ''}`)
      return jsonResponse({ success: true, page_subscribed: true, instagram_subscribed: igSubscribed })
    }

    if (action === 'disconnect') {
      const { data: account } = await db
        .from('instagram_accounts')
        .select('id')
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle()

      if (account) {
        await db.from('instagram_accounts').update({
          access_token: null,
          webhook_subscribed: false,
          status: 'disconnected',
        }).eq('id', account.id)
      }
      await logAutomationEvent(db, 'oauth_disconnect', 'info', 'Disconnected Instagram account')
      return jsonResponse({ success: true })
    }

    return jsonResponse({ error: `Unknown action: ${action}` }, 400)
  } catch (err) {
    console.error('[ig-oauth] error:', err)
    await logAutomationEvent(db, 'oauth_error', 'error', String(err))
    return jsonResponse({ error: String(err) }, 500)
  }
})
