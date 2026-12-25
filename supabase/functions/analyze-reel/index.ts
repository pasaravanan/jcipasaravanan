import { corsHeaders, getServiceClient, jsonResponse, logAutomationEvent, requireAdmin } from '../_shared/auth.ts'
import { PDFDocument, StandardFonts, rgb } from 'npm:pdf-lib@1.17.1'

// AUDIO-ONLY AI ANALYSIS PIPELINE
// Uses Gemini 3.5 Flash-Lite audio input (no image or video frame reading API required).
const GEMINI_MODEL = 'gemini-3.5-flash-lite'
const GEMINI_BASE = 'https://generativelanguage.googleapis.com'

function wrapText(text: string, maxChars: number): string[] {
  const safe = String(text || '').replace(/[^\x20-\x7E\n]/g, ' ').replace(/\s+/g, ' ').trim()
  if (!safe) return []
  const words = safe.split(' ')
  const lines: string[] = []
  let line = ''
  for (const w of words) {
    if ((line + ' ' + w).trim().length > maxChars) {
      if (line) lines.push(line)
      line = w
    } else {
      line = (line + ' ' + w).trim()
    }
  }
  if (line) lines.push(line)
  return lines
}

async function generateReelPdfBytes(opts: {
  title: string
  insurer: string
  planNumber?: string | null
  category?: string | null
  overview: string
  benefits: { label: string; value: string }[]
  faqs: { question: string; answer: string }[]
  advisorName: string
  phone: string
  whatsapp: string
  email: string
  address: string
  disclaimer: string
}): Promise<Uint8Array> {
  const pdf = await PDFDocument.create()
  const page = pdf.addPage([595.28, 841.89]) // A4
  const { width, height } = page.getSize()
  const font = await pdf.embedFont(StandardFonts.Helvetica)
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold)

  const navy = rgb(0.047, 0.078, 0.173)
  const gold = rgb(0.788, 0.573, 0.165)
  const textDark = rgb(0.18, 0.22, 0.28)
  const textMuted = rgb(0.45, 0.49, 0.55)
  const lightBg = rgb(0.965, 0.973, 0.988)

  // Top branding bar
  page.drawRectangle({ x: 0, y: height - 14, width, height: 14, color: navy })
  page.drawRectangle({ x: 0, y: height - 18, width, height: 4, color: gold })

  // Advisor header
  page.drawText(opts.advisorName.replace(/[^\x20-\x7E]/g, ''), { x: 40, y: height - 48, size: 17, font: bold, color: navy })
  page.drawText('Financial Consultant  |  HRD Trainer  |  LIC of India', { x: 40, y: height - 64, size: 9, font, color: textMuted })
  page.drawText(`Call: ${opts.phone}  |  WhatsApp: ${opts.whatsapp}`, { x: 40, y: height - 78, size: 8.5, font, color: textMuted })

  // Divider
  page.drawLine({ start: { x: 40, y: height - 90 }, end: { x: width - 40, y: height - 90 }, thickness: 1, color: navy })

  // Title Card
  page.drawRectangle({ x: 40, y: height - 166, width: width - 80, height: 64, color: lightBg, borderColor: gold, borderWidth: 1 })
  page.drawText((opts.insurer || 'LIC of India').toUpperCase(), { x: 54, y: height - 122, size: 8, font: bold, color: gold })
  const titleLines = wrapText(`${opts.title}${opts.planNumber ? ` (Plan ${opts.planNumber})` : ''}`, 52).slice(0, 2)
  titleLines.forEach((ln, i) => {
    page.drawText(ln, { x: 54, y: height - 140 - i * 16, size: 14, font: bold, color: navy })
  })

  let y = height - 192
  page.drawText('Overview (From This Video)', { x: 40, y, size: 11, font: bold, color: navy })
  y -= 16
  for (const ln of wrapText(opts.overview, 86).slice(0, 7)) {
    page.drawText(ln, { x: 40, y, size: 9.2, font, color: textDark })
    y -= 13
  }

  y -= 10
  page.drawText('Key Plan Details & Benefits', { x: 40, y, size: 11, font: bold, color: navy })
  y -= 16
  for (const b of opts.benefits.slice(0, 7)) {
    if (y < 140) break
    page.drawText(`${b.label}:`, { x: 40, y, size: 9, font: bold, color: navy })
    const valLines = wrapText(b.value || 'Verify with official brochure', 58).slice(0, 2)
    valLines.forEach((ln, i) => {
      page.drawText(ln, { x: 185, y: y - i * 12, size: 8.8, font, color: textDark })
    })
    y -= Math.max(16, valLines.length * 12 + 6)
  }

  if (opts.faqs.length > 0 && y > 170) {
    y -= 8
    page.drawText('Frequently Asked Questions', { x: 40, y, size: 11, font: bold, color: navy })
    y -= 15
    for (const f of opts.faqs.slice(0, 3)) {
      if (y < 110) break
      const qLines = wrapText(`Q: ${f.question}`, 84).slice(0, 2)
      qLines.forEach((ln) => {
        page.drawText(ln, { x: 40, y, size: 8.8, font: bold, color: textDark })
        y -= 12
      })
      const aLines = wrapText(`A: ${f.answer}`, 84).slice(0, 2)
      aLines.forEach((ln) => {
        page.drawText(ln, { x: 40, y, size: 8.5, font, color: textMuted })
        y -= 11
      })
      y -= 5
    }
  }

  // Disclaimer
  const discY = 62
  wrapText(opts.disclaimer, 102).slice(0, 3).forEach((ln, i) => {
    page.drawText(ln, { x: 40, y: discY - i * 9, size: 7, font, color: textMuted })
  })

  // Footer
  page.drawRectangle({ x: 0, y: 0, width, height: 28, color: navy })
  page.drawText(opts.address.replace(/[^\x20-\x7E]/g, '-'), { x: 40, y: 10, size: 7.5, font, color: rgb(1, 1, 1) })
  page.drawText('Follow @lifecarecenterpasaravanan', { x: width - 190, y: 10, size: 7.5, font: bold, color: gold })

  return await pdf.save()
}

async function uploadPdfToCloudinary(pdfBytes: Uint8Array, publicId: string): Promise<string | null> {
  const cloudName = Deno.env.get('PDF_CLOUDINARY_CLOUD_NAME') || ''
  const apiKey = Deno.env.get('PDF_CLOUDINARY_API_KEY') || ''
  const apiSecret = Deno.env.get('PDF_CLOUDINARY_API_SECRET') || ''
  if (!cloudName || !apiKey || !apiSecret) return null

  const folder = 'saravanan-plan-pdfs'
  const timestamp = Math.floor(Date.now() / 1000)
  const toSign = `folder=${folder}&public_id=${publicId}&timestamp=${timestamp}${apiSecret}`
  const hashBuf = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(toSign))
  const signature = Array.from(new Uint8Array(hashBuf)).map((b) => b.toString(16).padStart(2, '0')).join('')

  const form = new FormData()
  form.append('file', new Blob([pdfBytes], { type: 'application/pdf' }), `${publicId}.pdf`)
  form.append('api_key', apiKey)
  form.append('timestamp', String(timestamp))
  form.append('folder', folder)
  form.append('public_id', publicId)
  form.append('signature', signature)

  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
    method: 'POST',
    body: form,
  })
  if (!res.ok) {
    console.error('[analyze-reel] Cloudinary PDF upload failed:', await res.text())
    return null
  }
  const data = await res.json()
  return (data.secure_url as string) || null
}

function guessAudioMime(pathOrUrl: string, fallback = 'audio/mpeg'): string {
  const lower = pathOrUrl.toLowerCase().split('?')[0]
  if (lower.endsWith('.mp3')) return 'audio/mpeg'
  if (lower.endsWith('.m4a')) return 'audio/mp4'
  if (lower.endsWith('.wav')) return 'audio/wav'
  if (lower.endsWith('.ogg')) return 'audio/ogg'
  if (lower.endsWith('.aac')) return 'audio/aac'
  if (lower.endsWith('.flac')) return 'audio/flac'
  if (lower.endsWith('.webm')) return 'audio/webm'
  if (lower.endsWith('.mp4')) return 'audio/mp4'
  return fallback
}

async function uploadToGeminiFileApi(bytes: Uint8Array, mimeType: string, displayName: string, apiKey: string) {
  const startRes = await fetch(`${GEMINI_BASE}/upload/v1beta/files?key=${encodeURIComponent(apiKey)}`, {
    method: 'POST',
    headers: {
      'X-Goog-Upload-Protocol': 'resumable',
      'X-Goog-Upload-Command': 'start',
      'X-Goog-Upload-Header-Content-Length': String(bytes.byteLength),
      'X-Goog-Upload-Header-Content-Type': mimeType,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ file: { display_name: displayName } }),
  })
  if (!startRes.ok) {
    throw new Error(`Gemini File API start failed: ${await startRes.text()}`)
  }
  const uploadUrl = startRes.headers.get('x-goog-upload-url')
  if (!uploadUrl) throw new Error('Gemini File API did not return upload URL')

  const uploadRes = await fetch(uploadUrl, {
    method: 'POST',
    headers: {
      'Content-Length': String(bytes.byteLength),
      'X-Goog-Upload-Offset': '0',
      'X-Goog-Upload-Command': 'upload, finalize',
    },
    body: bytes,
  })
  if (!uploadRes.ok) {
    throw new Error(`Gemini File API upload failed: ${await uploadRes.text()}`)
  }
  const meta = await uploadRes.json()
  return meta.file as { name: string; uri: string; mimeType: string; state?: string }
}

async function deleteGeminiFile(fileName: string, apiKey: string) {
  try {
    await fetch(`${GEMINI_BASE}/v1beta/${fileName}?key=${encodeURIComponent(apiKey)}`, { method: 'DELETE' })
  } catch {
    // non-fatal cleanup
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  const db = getServiceClient()

  // Allow either service_role (from ig-sync-reels auto-queue) or authenticated admin JWT
  const authHeader = req.headers.get('Authorization') || ''
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''
  const isServiceCall = Boolean(serviceKey && authHeader === `Bearer ${serviceKey}`)
  if (!isServiceCall) {
    const adminCheck = await requireAdmin(req, db)
    if (adminCheck instanceof Response) return adminCheck
  }

  let reelId: string | null = null
  let uploadedFileName: string | null = null
  const geminiKey = Deno.env.get('GEMINI_API_KEY')

  try {
    if (!geminiKey) {
      return jsonResponse({ error: 'GEMINI_API_KEY is not configured in Supabase Edge Function Secrets yet.' }, 400)
    }

    const body = await req.json().catch(() => ({}))
    reelId = body.reel_id || null
    const manualTranscript = typeof body.manual_transcript === 'string' ? body.manual_transcript.trim() : ''

    if (!reelId) return jsonResponse({ error: 'reel_id is required' }, 400)

    const { data: reel, error: reelErr } = await db
      .from('instagram_reels')
      .select('*')
      .eq('id', reelId)
      .maybeSingle()

    if (reelErr || !reel) return jsonResponse({ error: 'Reel not found' }, 404)

    await db.from('instagram_reels').update({ processing_status: 'PROCESSING', last_error: null }).eq('id', reelId)

    // Load verified Knowledge Base plans for grounding
    const { data: kbPlans } = await db
      .from('insurance_plans')
      .select('id,insurer,plan_name,plan_number,category,min_entry_age,max_entry_age,premium_paying_term,policy_term,maturity_benefits,death_benefits,tax_information,eligibility,riders,important_conditions,official_source_url,verification_status')
      .eq('verification_status', 'verified')
      .limit(40)

    const { data: settings } = await db.from('automation_settings').select('*').eq('id', 1).maybeSingle()

    // Obtain audio bytes (ONLY audio — never video frame/image reading)
    let audioBytes: Uint8Array | null = null
    let audioMime = 'audio/mpeg'
    let analysisSource = 'audio_only'

    if (reel.fallback_audio_path) {
      const { data: fileData, error: dlErr } = await db.storage
        .from('reel-audio-fallback')
        .download(reel.fallback_audio_path)
      if (!dlErr && fileData) {
        audioBytes = new Uint8Array(await fileData.arrayBuffer())
        audioMime = guessAudioMime(reel.fallback_audio_path, fileData.type || 'audio/mpeg')
      }
    } else if (reel.media_url) {
      const resp = await fetch(reel.media_url)
      if (resp.ok) {
        audioBytes = new Uint8Array(await resp.arrayBuffer())
        audioMime = guessAudioMime(reel.media_url, resp.headers.get('content-type') || 'audio/mp4')
      }
    }

    if (!audioBytes && !manualTranscript) {
      await db.from('instagram_reels').update({
        processing_status: 'FAILED',
        last_error: 'No accessible audio stream found. Please upload an audio file (.mp3/.m4a/.wav) or paste a transcript.',
      }).eq('id', reelId)
      return jsonResponse({ error: 'No accessible audio file or manual transcript available for this Reel.' }, 400)
    }

    if (!audioBytes && manualTranscript) {
      analysisSource = 'transcript_only'
    }

    const parts: any[] = []

    if (audioBytes) {
      const uploaded = await uploadToGeminiFileApi(audioBytes, audioMime, `reel-${reel.ig_media_id}`, geminiKey)
      uploadedFileName = uploaded.name
      parts.push({
        file_data: {
          mime_type: uploaded.mimeType || audioMime,
          file_uri: uploaded.uri,
        },
      })
    }

    const systemPrompt = `You are an expert LIC / Insurance Compliance & Audio Analyst for ${settings?.advisor_name || 'JC.HGF.PA.SARAVANAN'} (Karaikal, Puducherry).
Analyze ONLY the SPOKEN AUDIO (and optional caption/transcript provided). Do NOT assume any visual/on-screen slides.
The speaker may speak in Tamil, English, or Tanglish (mixed Tamil + English).

STRICT RULES:
1. NEVER fabricate premiums, maturity amounts, bonuses, returns, or guarantees.
2. Separate every claim strictly into:
   - mentioned_claims: what the speaker ACTUALLY said in the audio
   - verified_claims: claims corroborated by the VERIFIED KNOWLEDGE BASE below (include source reference)
   - unverified_claims: claims mentioned or implied that could NOT be verified from the KB
3. Prioritize VERIFIED KNOWLEDGE BASE documents over spoken assumptions.
4. If the exact insurance policy cannot be identified confidently, set needs_manual_review=true and explain in review_reason.
5. Output ONLY valid JSON matching the exact schema below.

REEL CAPTION:
${reel.caption || '(none)'}

${manualTranscript ? `MANUAL TRANSCRIPT PROVIDED:\n${manualTranscript}\n` : ''}

VERIFIED KNOWLEDGE BASE (use to ground verified_claims):
${JSON.stringify(kbPlans || [], null, 2)}

ADVISOR CONTACT:
Name: ${settings?.advisor_name || 'JC.HGF.PA.SARAVANAN'}
Phone: ${settings?.advisor_phone || '+91 7010105335'}
WhatsApp: ${settings?.advisor_whatsapp || '+91 98423 62462'}
Email: ${settings?.advisor_email || 'pasaravananlic@gmail.com'}

REQUIRED JSON SCHEMA:
{
  "detected_language": "Tamil | English | Tanglish",
  "transcript": "Full accurate transcript of spoken audio",
  "insurance_company": "e.g. LIC of India | Star Health | UTI | Unknown",
  "exact_policy_name": "Exact policy name or null if uncertain",
  "policy_number": "Plan number or null",
  "policy_category": "Endowment | Whole Life | Child Plan | Pension | Term | Health | Mutual Fund | Unknown",
  "matched_kb_plan_id": "UUID from KB if matched else null",
  "entry_age_min": "string or null",
  "entry_age_max": "string or null",
  "premium_payment_terms": "string or null",
  "policy_duration": "string or null",
  "maturity_benefits": "string or null",
  "death_benefits": "string or null",
  "tax_information": "string or null",
  "eligibility": "string or null",
  "riders": "string or null",
  "important_conditions": "string or null",
  "example_calculations": "string or null",
  "father_explanation": "Clear summary of how the speaker explained it",
  "customer_questions_answered": ["..."],
  "enquiry_instructions": "string or null",
  "mentioned_claims": [{"claim": "...", "source": "audio"}],
  "verified_claims": [{"claim": "...", "source": "KB Plan / Official Source"}],
  "unverified_claims": [{"claim": "...", "reason": "..."}],
  "confidence_score": 0.0,
  "needs_manual_review": true,
  "review_reason": "string or null",
  "generated_content": {
    "detailed_summary": "...",
    "tamil_explanation": "Clear Tamil explanation for customers",
    "english_explanation": "Clear English explanation for customers",
    "customer_friendly_explanation": "Warm, easy-to-understand explanation",
    "faqs": [{"question": "...", "answer": "..."}],
    "instagram_caption": "Engaging caption matching the policy",
    "hashtags": ["#LIC", "#Insurance"],
    "dm_response_text": "Warm Instagram DM reply containing: (1) Vanakkam welcome, (2) polite invite to follow @lifecarecenterpasaravanan, (3) specific summary of the plan/topic explained in THIS video, (4) call-to-action with WhatsApp {{contact_whatsapp}} and placeholder {{pdf_url}} for the PDF brochure link"
  }
}`

    parts.push({ text: systemPrompt })

    const aiRes = await fetch(
      `${GEMINI_BASE}/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(geminiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.2,
          },
        }),
      },
    )

    if (!aiRes.ok) {
      const errText = await aiRes.text()
      throw new Error(`Gemini API error (${aiRes.status}): ${errText}`)
    }

    const aiJson = await aiRes.json()
    const rawText = aiJson?.candidates?.[0]?.content?.parts?.[0]?.text || '{}'
    const parsed = JSON.parse(rawText)

    const confidence = Math.max(0, Math.min(1, Number(parsed.confidence_score) || 0))
    const requireManual = Boolean(settings?.require_manual_approval)
    const needsReview = Boolean(parsed.needs_manual_review) || !parsed.exact_policy_name || confidence < 0.75
    const autoApprove = !requireManual
    const nextStatus = autoApprove ? 'APPROVED' : (needsReview ? 'REVIEW_REQUIRED' : 'ANALYZED')

    // Validate matched_kb_plan_id exists in kbPlans
    const validPlanId = (kbPlans || []).some((p: any) => p.id === parsed.matched_kb_plan_id)
      ? parsed.matched_kb_plan_id
      : null

    await db.from('video_analysis').upsert({
      reel_id: reelId,
      plan_id: validPlanId,
      analysis_source: analysisSource,
      detected_language: parsed.detected_language || null,
      transcript: parsed.transcript || manualTranscript || null,
      insurance_company: parsed.insurance_company || null,
      exact_policy_name: parsed.exact_policy_name || null,
      policy_number: parsed.policy_number || null,
      policy_category: parsed.policy_category || null,
      entry_age_min: parsed.entry_age_min || null,
      entry_age_max: parsed.entry_age_max || null,
      premium_payment_terms: parsed.premium_payment_terms || null,
      policy_duration: parsed.policy_duration || null,
      maturity_benefits: parsed.maturity_benefits || null,
      death_benefits: parsed.death_benefits || null,
      tax_information: parsed.tax_information || null,
      eligibility: parsed.eligibility || null,
      riders: parsed.riders || null,
      important_conditions: parsed.important_conditions || null,
      example_calculations: parsed.example_calculations || null,
      father_explanation: parsed.father_explanation || null,
      customer_questions_answered: parsed.customer_questions_answered || [],
      enquiry_instructions: parsed.enquiry_instructions || null,
      mentioned_claims: parsed.mentioned_claims || [],
      verified_claims: parsed.verified_claims || [],
      unverified_claims: parsed.unverified_claims || [],
      confidence_score: confidence,
      needs_manual_review: needsReview,
      review_reason: parsed.review_reason || (needsReview ? 'Low confidence or policy needs admin verification.' : null),
      raw_ai_response: parsed,
    }, { onConflict: 'reel_id' })

    const gc = parsed.generated_content || {}
    // Automatically wire this Reel to its MATCHING pre-uploaded Cloudinary Plan PDF from insurance_plans!
    const masterPdfUrl = 'https://res.cloudinary.com/se9tezcj/image/upload/v1798182200/saravanan-plan-pdfs/life-care-center-master-guide.pdf'
    const nriPdfUrl = 'https://res.cloudinary.com/se9tezcj/image/upload/v1798186336/saravanan-plan-pdfs/nri-lic-plan-guide-2026-12-24.pdf'

    let matchedPlanPdfUrl: string | null = null
    if (validPlanId) {
      const matched = (kbPlans || []).find((p: any) => p.id === validPlanId)
      if (matched?.official_source_url) matchedPlanPdfUrl = matched.official_source_url
    }
    if (!matchedPlanPdfUrl && (parsed.policy_number || parsed.exact_policy_name)) {
      const pNum = String(parsed.policy_number || '').trim()
      const pName = String(parsed.exact_policy_name || '').toLowerCase()
      const fuzzy = (kbPlans || []).find((p: any) =>
        (pNum && p.plan_number && String(p.plan_number) === pNum) ||
        (pName && p.plan_name && (pName.includes(String(p.plan_name).toLowerCase()) || String(p.plan_name).toLowerCase().includes(pName))),
      )
      if (fuzzy?.official_source_url) matchedPlanPdfUrl = fuzzy.official_source_url
    }
    if (!matchedPlanPdfUrl) {
      const ctx = `${reel.caption || ''} ${parsed.father_explanation || ''} ${parsed.exact_policy_name || ''} ${parsed.insurance_company || ''}`
      if (/\b(uti|mutual fund|sip)\b/i.test(ctx)) {
        const utiPlan = (kbPlans || []).find((p: any) => p.plan_number === 'UTI-MF')
        if (utiPlan?.official_source_url) matchedPlanPdfUrl = utiPlan.official_source_url
      } else if (/\b(star health|mediclaim|family floater|health insurance)\b/i.test(ctx)) {
        const starPlan = (kbPlans || []).find((p: any) => p.plan_number === 'STAR-HEALTH')
        if (starPlan?.official_source_url) matchedPlanPdfUrl = starPlan.official_source_url
      } else if (/\bnri\b/i.test(ctx)) {
        matchedPlanPdfUrl = nriPdfUrl
      }
    }
    const cloudinaryPdfUrl: string = matchedPlanPdfUrl || masterPdfUrl

    await db.from('generated_content').upsert({
      reel_id: reelId,
      detailed_summary: gc.detailed_summary || null,
      tamil_explanation: gc.tamil_explanation || null,
      english_explanation: gc.english_explanation || null,
      plan_details_json: {
        insurance_company: parsed.insurance_company,
        exact_policy_name: parsed.exact_policy_name,
        policy_number: parsed.policy_number,
        policy_category: parsed.policy_category,
        entry_age_min: parsed.entry_age_min,
        entry_age_max: parsed.entry_age_max,
        premium_payment_terms: parsed.premium_payment_terms,
        policy_duration: parsed.policy_duration,
        maturity_benefits: parsed.maturity_benefits,
        death_benefits: parsed.death_benefits,
        tax_information: parsed.tax_information,
        eligibility: parsed.eligibility,
        riders: parsed.riders,
        important_conditions: parsed.important_conditions,
      },
      customer_friendly_explanation: gc.customer_friendly_explanation || null,
      faqs: gc.faqs || [],
      instagram_caption: gc.instagram_caption || null,
      hashtags: Array.isArray(gc.hashtags) ? gc.hashtags : [],
      dm_response_text: gc.dm_response_text || null,
      pdf_storage_path: cloudinaryPdfUrl,
      source_references: (parsed.verified_claims || []).map((c: any) => c.source).filter(Boolean),
      status: autoApprove ? 'approved' : 'draft',
      approved_at: autoApprove ? new Date().toISOString() : null,
    }, { onConflict: 'reel_id' })

    // Create/update a per-Reel DM template
    if (gc.dm_response_text) {
      const { data: existingTpl } = await db
        .from('dm_templates')
        .select('id')
        .eq('reel_id', reelId)
        .limit(1)
        .maybeSingle()

      if (!existingTpl) {
        await db.from('dm_templates').insert({
          reel_id: reelId,
          name: `Auto — ${parsed.exact_policy_name || reel.ig_media_id}`,
          language: parsed.detected_language === 'Tamil' ? 'tamil' : parsed.detected_language === 'English' ? 'english' : 'bilingual',
          body: gc.dm_response_text,
          is_default: false,
          is_approved: autoApprove,
          is_active: true,
        })
      } else if (autoApprove) {
        await db.from('dm_templates').update({ is_approved: true, body: gc.dm_response_text }).eq('id', existingTpl.id)
      }
    }

    await db.from('instagram_reels').update({
      processing_status: nextStatus,
      automation_enabled: autoApprove,
      approved_at: autoApprove ? new Date().toISOString() : null,
      detected_language: parsed.detected_language || null,
      plan_id: validPlanId,
      analyzed_at: new Date().toISOString(),
      last_error: null,
    }).eq('id', reelId)

    await logAutomationEvent(
      db,
      'audio_analysis_complete',
      needsReview ? 'warn' : 'info',
      `Analyzed Reel (${analysisSource}) -> ${nextStatus} (${parsed.exact_policy_name || 'Unidentified'})`,
      { confidence, detected_language: parsed.detected_language },
      { reel_id: reelId },
    )

    return jsonResponse({ success: true, status: nextStatus, policy_name: parsed.exact_policy_name, confidence })
  } catch (err) {
    console.error('[analyze-reel] error:', err)
    if (reelId) {
      await db.from('instagram_reels').update({
        processing_status: 'FAILED',
        last_error: String(err),
      }).eq('id', reelId)
      await logAutomationEvent(db, 'audio_analysis_failed', 'error', String(err), {}, { reel_id: reelId })
    }
    return jsonResponse({ error: String(err) }, 500)
  } finally {
    if (uploadedFileName && geminiKey) {
      await deleteGeminiFile(uploadedFileName, geminiKey)
    }
  }
})
