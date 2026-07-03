// Public endpoint — no JWT verification. Records visitor sessions & pageviews.
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

async function lookupGeo(ip: string): Promise<{ country?: string; city?: string }> {
  if (!ip || ip === "127.0.0.1" || ip.startsWith("::")) return {};
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 1500);
    const r = await fetch(`https://ipapi.co/${ip}/json/`, { signal: ctrl.signal });
    clearTimeout(t);
    if (!r.ok) return {};
    const j = await r.json();
    return { country: j.country_name || undefined, city: j.city || undefined };
  } catch {
    return {};
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const body = await req.json();
    const {
      visitor_id,
      session_id,
      event,
      page_path,
      page_url,
      referrer,
      device_type,
      browser,
      os,
      duration_seconds,
    } = body ?? {};

    if (!visitor_id || !session_id || !event) {
      return new Response(JSON.stringify({ error: "missing fields" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch existing session
    const { data: existing } = await supabase
      .from("visitor_sessions")
      .select("id, page_views, started_at, is_bounce")
      .eq("session_id", session_id)
      .maybeSingle();

    if (!existing) {
      // First hit — geo lookup
      const ip =
        (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() ||
        req.headers.get("x-real-ip") ||
        "";
      const geo = await lookupGeo(ip);

      await supabase.from("visitor_sessions").insert({
        visitor_id,
        session_id,
        device_type: device_type || null,
        browser: browser || null,
        os: os || null,
        country: geo.country || null,
        city: geo.city || null,
        referrer: referrer || null,
        landing_page: page_path || null,
        page_views: 1,
        is_bounce: true,
        duration_seconds: 0,
      });

      if (event === "pageview") {
        await supabase.from("visitor_pageviews").insert({
          session_id,
          visitor_id,
          page_url: page_url || null,
          page_path: page_path || null,
          referrer: referrer || null,
        });
      }
    } else {
      const nextPageViews =
        event === "pageview" ? (existing.page_views ?? 1) + 1 : existing.page_views ?? 1;
      const dur = Math.max(0, Math.floor(duration_seconds ?? 0));
      const isBounce = existing.is_bounce && nextPageViews <= 1 && dur < 30;

      await supabase
        .from("visitor_sessions")
        .update({
          last_seen_at: new Date().toISOString(),
          page_views: nextPageViews,
          duration_seconds: dur,
          is_bounce: isBounce,
        })
        .eq("session_id", session_id);

      if (event === "pageview") {
        await supabase.from("visitor_pageviews").insert({
          session_id,
          visitor_id,
          page_url: page_url || null,
          page_path: page_path || null,
          referrer: referrer || null,
        });
      }
    }

    return new Response(JSON.stringify({ ok: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});