import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2'

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-hub-signature-256',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

export function getServiceClient(): SupabaseClient {
  const url = Deno.env.get('SUPABASE_URL')!
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  return createClient(url, key)
}

export async function requireAdmin(req: Request, db: SupabaseClient): Promise<{ userId: string } | Response> {
  const authHeader = req.headers.get('Authorization')
  if (!authHeader?.startsWith('Bearer ')) {
    return jsonResponse({ error: 'Unauthorized: Missing Authorization header' }, 401)
  }
  const token = authHeader.replace('Bearer ', '')
  const authClient = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    { global: { headers: { Authorization: authHeader } } },
  )
  const { data: userData, error: userErr } = await authClient.auth.getUser(token)
  if (userErr || !userData?.user) {
    return jsonResponse({ error: 'Unauthorized: Invalid session token' }, 401)
  }
  const { data: roleRow } = await db
    .from('user_roles')
    .select('role')
    .eq('user_id', userData.user.id)
    .eq('role', 'admin')
    .maybeSingle()

  if (!roleRow) {
    return jsonResponse({ error: 'Forbidden: Admin role required' }, 403)
  }
  return { userId: userData.user.id }
}

export async function logAutomationEvent(
  db: SupabaseClient,
  eventType: string,
  level: 'info' | 'warn' | 'error',
  message: string,
  metadata: Record<string, unknown> = {},
  refs: { reel_id?: string | null; comment_id?: string | null } = {},
): Promise<void> {
  try {
    await db.from('automation_logs').insert({
      event_type: eventType,
      level,
      message,
      metadata,
      reel_id: refs.reel_id ?? null,
      comment_id: refs.comment_id ?? null,
    })
  } catch (err) {
    console.error('[automation_logs] write failed:', err)
  }
}

export function renderTemplate(body: string, vars: Record<string, string | null | undefined>): string {
  return body.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, key) => {
    const val = vars[key]
    return val !== undefined && val !== null && val !== '' ? String(val) : ''
  })
}
