import { useEffect, useState } from "react";
import { Plus, CheckCircle2, Trash2, MessageSquareText } from "lucide-react";
import { toast } from "sonner";
import AdminLayout from "@/components/admin/AdminLayout";
import { igSupabase, renderDmTemplate } from "@/lib/instagramAutomation";

interface TemplateRow {
  id: string;
  reel_id: string | null;
  name: string;
  language: string;
  body: string;
  is_default: boolean;
  is_approved: boolean;
  is_active: boolean;
}

const SAMPLE_VARS = {
  policy_name: "LIC New Jeevan Anand (Plan 915)",
  plan_number: "915",
  reel_summary: "Double-benefit endowment plan with lifelong cover.",
  contact_phone: "+91 7010105335",
  contact_whatsapp: "+91 98423 62462",
  username: "customer_ig",
};

export default function DmTemplatesPage() {
  const [templates, setTemplates] = useState<TemplateRow[]>([]);
  const [name, setName] = useState("");
  const [language, setLanguage] = useState("bilingual");
  const [body, setBody] = useState(
    "Vanakkam! Thank you for your interest in {{policy_name}}.\n\nIn this video, I explained the policy benefits, eligibility, and premium details.\n\nWould you like a personalized illustration? Reply here or WhatsApp {{contact_whatsapp}}.",
  );

  const load = async () => {
    const { data } = await igSupabase.from("dm_templates").select("*").order("created_at", { ascending: false });
    setTemplates(data || []);
  };

  useEffect(() => {
    load();
  }, []);

  const createTemplate = async () => {
    if (!name.trim() || !body.trim()) {
      toast.error("Template name and body are required.");
      return;
    }
    const { error } = await igSupabase.from("dm_templates").insert({
      name: name.trim(),
      language,
      body: body.trim(),
      is_approved: true,
      is_active: true,
    });
    if (error) toast.error(error.message);
    else {
      toast.success("DM template created");
      setName("");
      load();
    }
  };

  const toggleApprove = async (t: TemplateRow) => {
    await igSupabase.from("dm_templates").update({ is_approved: !t.is_approved }).eq("id", t.id);
    load();
  };

  const remove = async (id: string) => {
    await igSupabase.from("dm_templates").delete().eq("id", id);
    toast.success("Template deleted");
    load();
  };

  return (
    <AdminLayout>
      <div className="mb-8">
        <h1 className="font-display text-3xl font-normal text-[hsl(222,68%,17%)]">DM Templates</h1>
        <p className="mt-1 text-sm text-neutral-500">Configure Tamil, English, or bilingual private-reply templates with dynamic variables.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2 mb-8">
        <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm space-y-3">
          <h2 className="font-display text-lg text-neutral-900">Create New Template</h2>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Template Name *" className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-sm" />
          <select value={language} onChange={(e) => setLanguage(e.target.value)} className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-sm">
            <option value="bilingual">Bilingual (Tamil + English)</option>
            <option value="tamil">Tamil</option>
            <option value="english">English</option>
          </select>
          <textarea rows={6} value={body} onChange={(e) => setBody(e.target.value)} className="w-full rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-sm" />
          <div className="flex flex-wrap gap-1.5 text-[10px]">
            {["{{policy_name}}", "{{plan_number}}", "{{reel_summary}}", "{{contact_whatsapp}}", "{{username}}"].map((v) => (
              <button key={v} onClick={() => setBody((b) => `${b} ${v}`)} className="rounded-full bg-neutral-100 px-2.5 py-1 font-mono text-neutral-600 hover:bg-neutral-200">
                + {v}
              </button>
            ))}
          </div>
          <button onClick={createTemplate} className="inline-flex items-center gap-1.5 rounded-xl bg-[hsl(222,68%,17%)] px-4 py-2 text-xs font-bold uppercase tracking-wider text-white">
            <Plus className="h-3.5 w-3.5" /> Save Template
          </button>
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
          <h2 className="font-display text-lg text-neutral-900 mb-4">Live Instagram DM Preview</h2>
          <div className="rounded-2xl bg-neutral-100 p-4 min-h-[220px] flex flex-col justify-end">
            <div className="self-end mb-3 rounded-2xl rounded-br-sm bg-neutral-300 px-3.5 py-2 text-xs text-neutral-800">
              PLAN
            </div>
            <div className="max-w-[90%] rounded-2xl rounded-bl-sm bg-[hsl(222,68%,17%)] px-4 py-3 text-xs leading-relaxed text-white whitespace-pre-wrap shadow">
              {renderDmTemplate(body, SAMPLE_VARS)}
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-3">
        {templates.map((t) => (
          <div key={t.id} className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2">
                <MessageSquareText className="h-4 w-4 text-amber-600" />
                <span className="font-medium text-neutral-900">{t.name}</span>
                <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-bold uppercase text-neutral-600">{t.language}</span>
                {t.is_default && <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold uppercase text-blue-700">Default</span>}
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => toggleApprove(t)}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase ${
                    t.is_approved ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-amber-50 text-amber-700 border-amber-200"
                  }`}
                >
                  <CheckCircle2 className="h-3 w-3" /> {t.is_approved ? "Approved" : "Draft"}
                </button>
                <button onClick={() => remove(t.id)} className="rounded-lg p-1.5 text-red-500 hover:bg-red-50"><Trash2 className="h-4 w-4" /></button>
              </div>
            </div>
            <p className="whitespace-pre-wrap text-xs text-neutral-600 bg-neutral-50 rounded-xl p-3">{t.body}</p>
          </div>
        ))}
      </div>
    </AdminLayout>
  );
}
