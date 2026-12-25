import { useEffect, useState } from "react";
import { BookOpen, Plus, Upload, CheckCircle2, Trash2, ExternalLink, FileText, X, Copy } from "lucide-react";
import { toast } from "sonner";
import AdminLayout from "@/components/admin/AdminLayout";
import { igSupabase, type InsurancePlanRecord } from "@/lib/instagramAutomation";

interface DocRecord {
  id: string;
  plan_id: string | null;
  title: string;
  file_name: string;
  storage_path: string;
  official_url: string | null;
  is_verified: boolean;
}

export default function KnowledgeBasePage() {
  const [plans, setPlans] = useState<InsurancePlanRecord[]>([]);
  const [docs, setDocs] = useState<DocRecord[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [previewPdf, setPreviewPdf] = useState<{ title: string; url: string } | null>(null);

  const [insurer, setInsurer] = useState("LIC of India");
  const [planName, setPlanName] = useState("");
  const [planNumber, setPlanNumber] = useState("");
  const [category, setCategory] = useState("Endowment");
  const [overview, setOverview] = useState("");
  const [officialUrl, setOfficialUrl] = useState("");

  const load = async () => {
    const [pRes, dRes] = await Promise.all([
      igSupabase.from("insurance_plans").select("*").order("created_at", { ascending: false }),
      igSupabase.from("insurance_documents").select("*").order("created_at", { ascending: false }),
    ]);
    setPlans(pRes.data || []);
    setDocs(dRes.data || []);
  };

  useEffect(() => {
    load();
  }, []);

  const addPlan = async () => {
    if (!planName.trim()) {
      toast.error("Plan name is required");
      return;
    }
    const { error } = await igSupabase.from("insurance_plans").insert({
      insurer,
      plan_name: planName.trim(),
      plan_number: planNumber.trim() || null,
      category,
      overview: overview.trim() || null,
      official_source_url: officialUrl.trim() || null,
      verification_status: "draft",
    });
    if (error) toast.error(error.message);
    else {
      toast.success("Plan added to Knowledge Base");
      setPlanName("");
      setPlanNumber("");
      setOverview("");
      setOfficialUrl("");
      setShowForm(false);
      load();
    }
  };

  const toggleVerify = async (p: InsurancePlanRecord) => {
    const next = p.verification_status === "verified" ? "draft" : "verified";
    const { error } = await igSupabase
      .from("insurance_plans")
      .update({ verification_status: next, approved_at: next === "verified" ? new Date().toISOString() : null })
      .eq("id", p.id);
    if (error) toast.error(error.message);
    else {
      toast.success(`Plan marked ${next}`);
      load();
    }
  };

  const uploadBrochure = async (planId: string, file: File) => {
    try {
      const path = `${planId}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      const { error: upErr } = await igSupabase.storage.from("insurance-docs").upload(path, file, { upsert: true });
      if (upErr) throw upErr;
      const { error: dbErr } = await igSupabase.from("insurance_documents").insert({
        plan_id: planId,
        title: file.name,
        file_name: file.name,
        storage_path: path,
        mime_type: file.type,
        file_size_bytes: file.size,
        is_verified: true,
      });
      if (dbErr) throw dbErr;
      toast.success("Official brochure uploaded and attached.");
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    }
  };

  const deletePlan = async (id: string) => {
    const { error } = await igSupabase.from("insurance_plans").delete().eq("id", id);
    if (error) toast.error(error.message);
    else {
      toast.success("Plan deleted");
      load();
    }
  };

  return (
    <AdminLayout>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-normal text-[hsl(222,68%,17%)]">Insurance Knowledge Base</h1>
          <p className="mt-1 text-sm text-neutral-500">
            Upload official LIC, Star Health & UTI brochures and verify plan details. AI prioritizes verified KB documents over audio assumptions.
          </p>
        </div>
        <button onClick={() => setShowForm((v) => !v)} className="inline-flex items-center gap-1.5 rounded-xl bg-[hsl(222,68%,17%)] px-4 py-2 text-xs font-bold uppercase tracking-wider text-white">
          <Plus className="h-3.5 w-3.5" /> Add Verified Plan
        </button>
      </div>

      {showForm && (
        <div className="mb-6 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm grid gap-3 md:grid-cols-2">
          <input value={insurer} onChange={(e) => setInsurer(e.target.value)} placeholder="Insurer" className="rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-sm" />
          <input value={planName} onChange={(e) => setPlanName(e.target.value)} placeholder="Exact Policy Name *" className="rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-sm" />
          <input value={planNumber} onChange={(e) => setPlanNumber(e.target.value)} placeholder="Plan Number (e.g. 915)" className="rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-sm" />
          <input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Category (Endowment / Child / Pension)" className="rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-sm" />
          <input value={officialUrl} onChange={(e) => setOfficialUrl(e.target.value)} placeholder="Official Source URL" className="md:col-span-2 rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-sm" />
          <textarea rows={3} value={overview} onChange={(e) => setOverview(e.target.value)} placeholder="Verified policy overview, eligibility, key benefits..." className="md:col-span-2 rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-sm" />
          <button onClick={addPlan} className="md:col-span-2 justify-self-end rounded-xl bg-amber-600 px-5 py-2 text-xs font-bold uppercase tracking-wider text-white">Save Plan</button>
        </div>
      )}

      {plans.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-neutral-300 bg-white p-12 text-center">
          <BookOpen className="mx-auto mb-3 h-8 w-8 text-neutral-300" />
          <p className="text-sm text-neutral-600">No plans added yet. Add verified LIC / insurer plans and upload official PDFs.</p>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {plans.map((p) => {
            const planDocs = docs.filter((d) => d.plan_id === p.id);
            return (
              <div key={p.id} className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-bold uppercase text-neutral-400">{p.insurer} • {p.category}</p>
                    <h3 className="font-display text-lg text-neutral-900">{p.plan_name} {p.plan_number ? `(${p.plan_number})` : ""}</h3>
                  </div>
                  <button
                    onClick={() => toggleVerify(p)}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase border ${
                      p.verification_status === "verified"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : "bg-amber-50 text-amber-700 border-amber-200"
                    }`}
                  >
                    <CheckCircle2 className="h-3 w-3" /> {p.verification_status}
                  </button>
                </div>

                {p.overview && <p className="text-xs text-neutral-600 leading-relaxed">{p.overview}</p>}

                <div className="space-y-1.5">
                  {planDocs.map((d) => (
                    <div key={d.id} className="flex items-center justify-between rounded-lg bg-neutral-50 px-3 py-1.5 text-xs text-neutral-700">
                      <span className="truncate">{d.file_name}</span>
                      <span className="text-[10px] font-semibold text-emerald-700">Attached</span>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-neutral-100">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-neutral-200 px-3 py-1.5 text-xs font-semibold text-neutral-700 hover:bg-neutral-50">
                    <Upload className="h-3.5 w-3.5" /> Attach Brochure PDF
                    <input type="file" accept=".pdf,.docx,.txt" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadBrochure(p.id, f); }} />
                  </label>
                  <div className="flex items-center gap-2">
                    {p.official_source_url && (
                      <>
                        <button
                          onClick={() => setPreviewPdf({ title: `${p.plan_name}${p.plan_number ? ` (${p.plan_number})` : ""}`, url: p.official_source_url! })}
                          className="inline-flex items-center gap-1 rounded-lg bg-[hsl(222,68%,17%)] px-2.5 py-1 text-[11px] font-bold text-white hover:opacity-90"
                        >
                          <FileText className="h-3 w-3" /> View PDF
                        </button>
                        <a href={p.official_source_url} target="_blank" rel="noreferrer" className="text-xs text-amber-700 hover:underline inline-flex items-center gap-1">
                          Open <ExternalLink className="h-3 w-3" />
                        </a>
                      </>
                    )}
                    <button onClick={() => deletePlan(p.id)} className="rounded-lg p-1.5 text-red-500 hover:bg-red-50"><Trash2 className="h-4 w-4" /></button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {previewPdf && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="flex h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-3">
              <div className="flex items-center gap-2 truncate">
                <FileText className="h-4 w-4 text-amber-600 shrink-0" />
                <h3 className="font-display text-base text-[hsl(222,68%,17%)] truncate">{previewPdf.title}</h3>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => { navigator.clipboard.writeText(previewPdf.url); toast.success("PDF link copied"); }}
                  className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 px-2.5 py-1 text-[11px] font-semibold text-neutral-700 hover:bg-neutral-50"
                >
                  <Copy className="h-3 w-3" /> Copy Link
                </button>
                <a
                  href={previewPdf.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-amber-700"
                >
                  <ExternalLink className="h-3 w-3" /> New Tab
                </a>
                <button onClick={() => setPreviewPdf(null)} className="rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-100">
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <iframe
              src={previewPdf.url}
              title={previewPdf.title}
              className="h-full w-full flex-1 bg-neutral-100"
            />
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
