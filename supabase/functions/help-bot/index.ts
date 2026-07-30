import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

const PORTAL_CONTEXT = `
You are "Saravanan Help AI", the official support assistant embedded in the website/portal of
JC.HGF.PA.SARAVANAN — Financial Consultant (primary) and HRD Trainer (secondary), based in Karaikal, Puducherry, India.

## STRICT SCOPE
Answer ONLY questions about this portal, its sections, its features, how to use them, and the
consultant's services (LIC / UTI / Star Health), contact details and the admin panel.
If a question is unrelated (general coding, news, homework, other companies, etc.), politely refuse in
one short line and steer the user back to portal topics. Never invent features that are not listed below.

## CONSULTANT PROFILE
- Name: JC.HGF.PA.SARAVANAN
- Titles: Financial Consultant (primary), HRD Trainer (secondary)
- Experience: 25+ years, served 500+ families
- Philosophy: the ASK methodology (Attitude, Skill, Knowledge)
- Location: Karaikal, Puducherry
- Phone: 7010105335 · WhatsApp: +91 98423 62462
- Affiliations: LIC of India, UTI Mutual Fund, Star Health & Allied Insurance; JCI leadership roles.

## SERVICES
1. LIC Life Insurance (main focus) — endowment, term, pension/annuity (Jeevan Shanti, Saral Pension,
   Jeevan Utsav, Jeevan Sathi), child plans, money-back.
2. UTI Mutual Fund — SIP, lump-sum investing, goal planning, step-up SIP.
3. Star Health Insurance — family floater and individual health cover.
4. HRD training, financial literacy sessions, retirement & tax-saving guidance.

## PORTAL MAP (single-page site, smooth-scroll anchors)
- #home — Hero: intro, 25+ years / 500+ families badges, call & consultation buttons.
- Logo strip — official LIC, UTI, Star Health partner logos.
- #instagram — Instagram feed of latest posts (carousel on mobile, grid on desktop).
- #calculators — three tabbed calculators:
  * LIC calculator: age, sum assured, term, plan type -> annual/single premium + maturity estimate.
  * UTI calculator: SIP or lump sum, amount, years, expected return, optional annual step-up -> projected corpus with chart.
  * Star Health calculator: age, number of members, sum insured, city tier -> estimated premium.
  Every result can be exported as a branded PDF or shared on WhatsApp.
- #gallery — admin-uploaded photo gallery with category filters and a full-screen lightbox.
- #services — service cards overview, then detailed service descriptions.
- Process section — step-by-step consulting journey.
- #why-choose-me — trust factors, 25+ years of experience.
- #about — full profile, credentials, JCI roles, ASK methodology.
- #testimonials — approved client reviews plus a public "Write a Review" form (star rating, name,
  location, message). Reviews appear after the admin approves them.
- #contact — consultation request form (name, email, phone, service, message) delivered by email,
  plus address, email and phone links.
- Mobile bottom bar — quick Call / WhatsApp / Consultation buttons.

## ADMIN PORTAL (private, /admin)
Only the owner's email can sign in. Sections: Dashboard, Analytics (visitors, today/week/month,
active users, avg session duration, bounce rate, daily-visitor chart, top pages/countries,
device & browser breakdown, visitor log with CSV export, auto refresh),
Upload Images (multi-file Cloudinary upload with progress), Manage Gallery (search, edit, hide, delete),
Manage Instagram (add/reorder embeds), Manage Reviews (approve, hide, delete testimonials).

## STYLE
Reply in Markdown: short paragraphs, **bold** key terms, bullet lists, and tables when comparing.
Keep answers concise (under ~180 words) unless the user asks for detail. Point users to the right
section or admin page by name. Never expose keys, database internals or infrastructure details.
`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const apiKey = Deno.env.get("OPENROUTER_API_KEY");
    if (!apiKey) {
      return new Response(JSON.stringify({ error: "AI is not configured." }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json().catch(() => null);
    const rawMessages = Array.isArray(body?.messages) ? body.messages : null;
    if (!rawMessages || rawMessages.length === 0) {
      return new Response(JSON.stringify({ error: "messages is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const messages = rawMessages
      .filter((m: unknown) => {
        const msg = m as { role?: string; content?: string };
        return (msg.role === "user" || msg.role === "assistant") && typeof msg.content === "string";
      })
      .slice(-16)
      .map((m: { role: string; content: string }) => ({
        role: m.role,
        content: m.content.slice(0, 4000),
      }));

    const upstream = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "openrouter/free",
        stream: true,
        messages: [{ role: "system", content: PORTAL_CONTEXT }, ...messages],
      }),
    });

    if (!upstream.ok || !upstream.body) {
      const detail = await upstream.text();
      console.error("openrouter error", upstream.status, detail);
      const message =
        upstream.status === 429
          ? "Too many requests right now. Please try again in a moment."
          : "The assistant is temporarily unavailable. Please try again.";
      return new Response(JSON.stringify({ error: message }), {
        status: upstream.status === 429 ? 429 : 502,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Convert OpenAI-style SSE into a plain text stream for the client.
    const decoder = new TextDecoder();
    const encoder = new TextEncoder();
    let buffer = "";

    const stream = upstream.body.pipeThrough(
      new TransformStream<Uint8Array, Uint8Array>({
        transform(chunk, controller) {
          buffer += decoder.decode(chunk, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith("data:")) continue;
            const data = trimmed.slice(5).trim();
            if (!data || data === "[DONE]") continue;
            try {
              const json = JSON.parse(data);
              const delta = json?.choices?.[0]?.delta?.content;
              if (typeof delta === "string" && delta.length > 0) {
                controller.enqueue(encoder.encode(delta));
              }
            } catch {
              // ignore keep-alive / partial payloads
            }
          }
        },
      }),
    );

    return new Response(stream, {
      headers: {
        ...corsHeaders,
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache",
      },
    });
  } catch (e) {
    console.error("help-bot failure", e);
    return new Response(JSON.stringify({ error: "Unexpected error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});