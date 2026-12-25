import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CheckCircle2, XCircle, FileDown, FileText, Sparkles, ShieldAlert, Mic, Eye, X, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import AdminLayout from "@/components/admin/AdminLayout";
import {
  igSupabase,
  invokeEdgeFunction,
  PROCESSING_STATUS_STYLES,
  type ReelRecord,
  type VideoAnalysisRecord,
  type GeneratedContentRecord,
} from "@/lib/instagramAutomation";
import { downloadPlanDOCX, downloadPlanPDF } from "@/lib/planDocExport";

export default function VideoAnalysisPage() {
  const [params] = useSearchParams();
  const [reels, setReels] = useState<ReelRecord[]>([]);
  const [selectedReelId, setSelectedReelId] = useState<string>("");
  const [analysis, setAnalysis] = useState<VideoAnalysisRecord | null>(null);
  const [content, setContent] = useState<GeneratedContentRecord | null>(null);
  const [manualTranscript, setManualTranscript] = useState("");
  const [busy, setBusy] = useState(false);
  const [viewPdfUrl, setViewPdfUrl] = useState<string | null>(null);

  const loadReels = async () => {
    const { data } = await igSupabase
      .from("instagram_reels")
      .select("*")
      .order("published_at", { ascending: false, nullsFirst: false });
    const list = (data || []) as ReelRecord[];
    setReels(list);
    const paramId = params.get("reel");
    if (paramId && list.some((r) => r.id === paramId)) setSelectedReelId(paramId);
    else if (!selectedReelId && list.length > 0) setSelectedReelId(list[0].id);
  };

  const loadDetail = async (reelId: string) => {
    if (!reelId) return;
    const [aRes, cRes] = await Promise.all([
      igSupabase.from("video_analysis").select("*").eq("reel_id", reelId).maybeSingle(),
      igSupabase.from("generated_content").select("*").eq("reel_id", reelId).maybeSingle(),
    ]);
    setAnalysis(aRes.data || null);
    setContent(cRes.data || null);
  };

  useEffect(() => {
    loadReels();
  }, []);

  useEffect(() => {
    if (selectedReelId) loadDetail(selectedReelId);
  }, [selectedReelId]);

  const selectedReel = reels.find((r) => r.id === selectedReelId) || null;

  const runAnalysis = async () => {
    if (!selectedReelId) return;
    try {
      setBusy(true);
      await invokeEdgeFunction("analyze-reel", {
        reel_id: selectedReelId,
        manual_transcript: manualTranscript.trim() || undefined,
      });
      toast.success("Audio analysis completed!");
      await loadReels();
      await loadDetail(selectedReelId);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Analysis failed");
    } finally {
      setBusy(false);
    }
  };

  const saveContentEdits = async () => {
    if (!content) return;
    const { error } = await igSupabase
      .from("generated_content")
      .update({
        detailed_summary: content.detailed_summary,
        tamil_explanation: content.tamil_explanation,
        english_explanation: content.english_explanation,
        customer_friendly_explanation: content.customer_friendly_explanation,
        instagram_caption: content.instagram_caption,
        dm_response_text: content.dm_response_text,
      })
      .eq("id", content.id);
    if (error) toast.error(error.message);
    else toast.success("Edits saved.");
  };

  const approveReel = async (approved: boolean) => {
    if (!selectedReelId) return;
    try {
      setBusy(true);
      if (approved && content) {
        await saveContentEdits();
      }
      await igSupabase
        .from("instagram_reels")
        .update({
          processing_status: approved ? "APPROVED" : "REVIEW_REQUIRED",
          automation_enabled: approved,
          approved_at: approved ? new Date().toISOString() : null,
        })
        .eq("id", selectedReelId);

      if (content) {
        await igSupabase
          .from("generated_content")
          .update({ status: approved ? "approved" : "rejected", approved_at: approved ? new Date().toISOString() : null })
          .eq("id", content.id);
      }

      if (approved) {
        await igSupabase
          .from("dm_templates")
          .update({ is_approved: true })
          .eq("reel_id", selectedReelId);
      }

      toast.success(approved ? "Reel APPROVED & Comment-to-DM automation enabled!" : "Marked for manual review.");
      await loadReels();
      await loadDetail(selectedReelId);
    } finally {
      setBusy(false);
    }
  };

  const buildDocData = async () => {
    const { data: settings } = await igSupabase.from("automation_settings").select("*").eq("id", 1).maybeSingle();
    return {
      policyName: analysis?.exact_policy_name || selectedReel?.caption || "Insurance Plan Summary",
      insurer: analysis?.insurance_company || "LIC of India",
      planNumber: analysis?.policy_number,
      category: analysis?.policy_category,
      overview: content?.detailed_summary || analysis?.father_explanation || "",
      englishExplanation: content?.english_explanation,
      tamilExplanation: content?.tamil_explanation,
      benefits: [
        { label: "Entry Age", value: [analysis?.entry_age_min, analysis?.entry_age_max].filter(Boolean).join(" – ") || "Verify with official brochure" },
        { label: "Premium Paying Term", value: analysis?.premium_payment_terms || "Verify with official brochure" },
        { label: "Policy Term", value: analysis?.policy_duration || "Verify with official brochure" },
        { label: "Maturity Benefits", value: analysis?.maturity_benefits || "Verify with official brochure" },
        { label: "Death Benefits", value: analysis?.death_benefits || "Verify with official brochure" },
        { label: "Tax Information", value: analysis?.tax_information || "Subject to prevailing tax laws" },
        { label: "Riders", value: analysis?.riders || "—" },
      ],
      eligibility: analysis?.eligibility,
      premiumDetails: analysis?.example_calculations,
      conditions: analysis?.important_conditions,
      faqs: content?.faqs || [],
      sourceReferences: content?.source_references || [],
      advisor: {
        name: settings?.advisor_name || "JC.HGF.PA.SARAVANAN",
        title: settings?.advisor_title || "Financial Consultant | HRD Trainer",
        phone: settings?.advisor_phone || "+91 7010105335",
        whatsapp: settings?.advisor_whatsapp || "+91 98423 62462",
        email: settings?.advisor_email || "pasaravananlic@gmail.com",
        address: settings?.advisor_address || "LIC Premium Point, Anantham Illam, 22, Besant Nagar, Karaikal – 609602",
      },
      disclaimer:
        settings?.default_disclaimer ||
        "Policy benefits and returns are subject to official insurer terms and conditions. Verify against official brochures before purchase.",
    };
  };

  const handleExportPdf = async () => {
    downloadPlanPDF(await buildDocData());
    toast.success("Downloaded customer PDF brochure");
  };

  const handleExportDocx = async () => {
    await downloadPlanDOCX(await buildDocData());
    toast.success("Downloaded customer DOCX brochure");
  };

  return (
    <AdminLayout>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-normal text-[hsl(222,68%,17%)]">AI Audio Analysis & Review</h1>
          <p className="mt-1 text-sm text-neutral-500">
            Audio-only Gemini speech understanding (Tamil / English / Tanglish) with 3-tier verification before enabling DMs.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={selectedReelId}
            onChange={(e) => setSelectedReelId(e.target.value)}
            className="rounded-xl border border-neutral-200 bg-white px-3.5 py-2 text-sm min-w-[240px]"
          >
            {reels.length === 0 && <option value="">No Reels yet</option>}
            {reels.map((r) => (
              <option key={r.id} value={r.id}>
                {r.published_at ? `[${new Date(r.published_at).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}] ` : ""}
                {(r.caption || r.ig_media_id).slice(0, 42)} ({r.processing_status})
              </option>
            ))}
          </select>
          {analysis && (
            <>
              {(content as { pdf_storage_path?: string } | null)?.pdf_storage_path && (
                <button
                  onClick={() => setViewPdfUrl((content as { pdf_storage_path?: string }).pdf_storage_path!)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold uppercase text-white hover:bg-amber-700"
                >
                  <Eye className="h-3.5 w-3.5" /> View Matched PDF
                </button>
              )}
              <button onClick={handleExportPdf} className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3.5 py-2 text-xs font-bold uppercase text-neutral-700 hover:bg-neutral-50">
                <FileDown className="h-3.5 w-3.5" /> PDF
              </button>
              <button onClick={handleExportDocx} className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3.5 py-2 text-xs font-bold uppercase text-neutral-700 hover:bg-neutral-50">
                <FileText className="h-3.5 w-3.5" /> DOCX
              </button>
            </>
          )}
        </div>
      </div>

      {/* Transcript / Run Audio Analysis Bar */}
      {selectedReel && (
        <div className="mb-6 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Mic className="h-4 w-4 text-amber-600" />
              <span className="text-sm font-semibold text-neutral-800">{selectedReel.caption || selectedReel.ig_media_id}</span>
              <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${PROCESSING_STATUS_STYLES[selectedReel.processing_status].className}`}>
                {selectedReel.processing_status}
              </span>
            </div>
            <div className="flex gap-2">
              <button
                onClick={runAnalysis}
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[hsl(222,68%,17%)] px-4 py-2 text-xs font-bold uppercase tracking-wider text-white disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" /> {busy ? "Running..." : "Analyze Audio"}
              </button>
              {analysis && (
                <>
                  <button
                    onClick={() => approveReel(true)}
                    disabled={busy}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold uppercase tracking-wider text-white hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Approve & Enable DM
                  </button>
                  <button
                    onClick={() => approveReel(false)}
                    disabled={busy}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 px-3.5 py-2 text-xs font-bold uppercase text-red-600 hover:bg-red-50"
                  >
                    <XCircle className="h-3.5 w-3.5" /> Hold for Review
                  </button>
                </>
              )}
            </div>
          </div>
          <textarea
            value={manualTranscript}
            onChange={(e) => setManualTranscript(e.target.value)}
            rows={2}
            placeholder="Optional: Paste Tamil/English transcript here if running analysis without an audio file..."
            className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-xs outline-none focus:border-amber-600 focus:bg-white"
          />
        </div>
      )}

      {!analysis ? (
        <div className="rounded-2xl border border-dashed border-neutral-300 bg-white p-12 text-center text-sm text-neutral-500">
          Select a Reel with uploaded or accessible audio and click <strong>Analyze Audio</strong> to extract policy details.
        </div>
      ) : (
        <div className="space-y-6">
          {analysis.needs_manual_review && (
            <div className="flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
              <ShieldAlert className="h-5 w-5 shrink-0 text-amber-600" />
              <div>
                <strong>Manual Review Required</strong> (Confidence: {Math.round((analysis.confidence_score || 0) * 100)}%)
                <p className="mt-0.5">{analysis.review_reason || "Verify policy name and figures against official insurer brochures before approving auto-DMs."}</p>
              </div>
            </div>
          )}

          {/* Identified Policy Summary */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-neutral-200 bg-white p-4"><p className="text-[11px] font-bold uppercase text-neutral-400">Insurer</p><p className="mt-1 font-medium text-neutral-900">{analysis.insurance_company || "Unknown"}</p></div>
            <div className="rounded-2xl border border-neutral-200 bg-white p-4"><p className="text-[11px] font-bold uppercase text-neutral-400">Policy Name</p><p className="mt-1 font-medium text-neutral-900">{analysis.exact_policy_name || "Unidentified"}</p></div>
            <div className="rounded-2xl border border-neutral-200 bg-white p-4"><p className="text-[11px] font-bold uppercase text-neutral-400">Plan Number</p><p className="mt-1 font-medium text-neutral-900">{analysis.policy_number || "—"}</p></div>
            <div className="rounded-2xl border border-neutral-200 bg-white p-4"><p className="text-[11px] font-bold uppercase text-neutral-400">Language / Confidence</p><p className="mt-1 font-medium text-neutral-900">{analysis.detected_language || "—"} ({Math.round((analysis.confidence_score || 0) * 100)}%)</p></div>
          </div>

          {/* 3-Column Claim Verification */}
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="rounded-2xl border border-blue-200 bg-white p-5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-blue-700 mb-3">A. Mentioned in Audio</h3>
              <ul className="space-y-2 text-xs text-neutral-700">
                {(analysis.mentioned_claims || []).length === 0 && <li className="text-neutral-400">None listed.</li>}
                {(analysis.mentioned_claims || []).map((c, i) => (
                  <li key={i} className="rounded-lg bg-blue-50/70 p-2">{c.claim}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl border border-emerald-200 bg-white p-5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-700 mb-3">B. Verified via Official Docs</h3>
              <ul className="space-y-2 text-xs text-neutral-700">
                {(analysis.verified_claims || []).length === 0 && <li className="text-neutral-400">No KB-verified claims yet.</li>}
                {(analysis.verified_claims || []).map((c, i) => (
                  <li key={i} className="rounded-lg bg-emerald-50/70 p-2">
                    {c.claim}
                    {c.source && <span className="block text-[10px] text-emerald-700 mt-1">Source: {c.source}</span>}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl border border-amber-200 bg-white p-5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-700 mb-3">C. Unverified / Check Needed</h3>
              <ul className="space-y-2 text-xs text-neutral-700">
                {(analysis.unverified_claims || []).length === 0 && <li className="text-neutral-400">No unverified claims flagged.</li>}
                {(analysis.unverified_claims || []).map((c, i) => (
                  <li key={i} className="rounded-lg bg-amber-50/70 p-2">
                    {c.claim}
                    {c.reason && <span className="block text-[10px] text-amber-800 mt-1">{c.reason}</span>}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Transcript */}
          <div className="rounded-2xl border border-neutral-200 bg-white p-5">
            <h3 className="font-display text-lg text-[hsl(222,68%,17%)] mb-2">Audio Transcript (Tamil / English)</h3>
            <p className="whitespace-pre-wrap text-xs leading-relaxed text-neutral-700 bg-neutral-50 rounded-xl p-4">
              {analysis.transcript || "No transcript stored."}
            </p>
          </div>

          {/* Editable Generated Content */}
          {content && (
            <div className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg text-[hsl(222,68%,17%)]">Generated Content & DM Reply</h3>
                <button onClick={saveContentEdits} className="rounded-xl bg-[hsl(222,68%,17%)] px-4 py-2 text-xs font-bold uppercase tracking-wider text-white">
                  Save Edits
                </button>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-neutral-600 mb-1">Tamil Explanation</label>
                  <textarea rows={4} value={content.tamil_explanation || ""} onChange={(e) => setContent({ ...content, tamil_explanation: e.target.value })} className="w-full rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-600 mb-1">English Explanation</label>
                  <textarea rows={4} value={content.english_explanation || ""} onChange={(e) => setContent({ ...content, english_explanation: e.target.value })} className="w-full rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-600 mb-1">Detailed Summary</label>
                  <textarea rows={3} value={content.detailed_summary || ""} onChange={(e) => setContent({ ...content, detailed_summary: e.target.value })} className="w-full rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-600 mb-1">Tailored Instagram DM Reply</label>
                  <textarea rows={3} value={content.dm_response_text || ""} onChange={(e) => setContent({ ...content, dm_response_text: e.target.value })} className="w-full rounded-xl border border-amber-300 bg-amber-50/40 p-3 text-xs" />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-neutral-600 mb-1">Instagram Caption</label>
                  <textarea rows={2} value={content.instagram_caption || ""} onChange={(e) => setContent({ ...content, instagram_caption: e.target.value })} className="w-full rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs" />
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {viewPdfUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="flex h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-3">
              <div className="flex items-center gap-2 truncate">
                <FileText className="h-4 w-4 text-amber-600 shrink-0" />
                <h3 className="font-display text-base text-[hsl(222,68%,17%)] truncate">Matched Plan PDF</h3>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a href={viewPdfUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-amber-700">
                  <ExternalLink className="h-3 w-3" /> New Tab
                </a>
                <button onClick={() => setViewPdfUrl(null)} className="rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-100">
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <iframe src={viewPdfUrl} title="Matched Plan PDF" className="h-full w-full flex-1 bg-neutral-100" />
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
