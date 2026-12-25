import { useEffect, useState } from "react";
import { Save } from "lucide-react";
import { toast } from "sonner";
import AdminLayout from "@/components/admin/AdminLayout";
import { igSupabase, formatShortDate } from "@/lib/instagramAutomation";

interface SettingsRow {
  default_reply_language: string;
  require_manual_approval: boolean;
  auto_analyze_new_reels: boolean;
  max_retry_attempts: number;
  advisor_name: string;
  advisor_title: string;
  advisor_phone: string;
  advisor_whatsapp: string;
  advisor_email: string;
  advisor_address: string;
  default_disclaimer: string;
}

interface LogRow {
  id: string;
  event_type: string;
  level: string;
  message: string;
  created_at: string;
}

export default function SettingsPage() {
  const [settings, setSettings] = useState<SettingsRow | null>(null);
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [levelFilter, setLevelFilter] = useState("all");
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const [sRes, lRes] = await Promise.all([
      igSupabase.from("automation_settings").select("*").eq("id", 1).maybeSingle(),
      igSupabase.from("automation_logs").select("id,event_type,level,message,created_at").order("created_at", { ascending: false }).limit(80),
    ]);
    if (sRes.data) setSettings(sRes.data);
    setLogs(lRes.data || []);
  };

  useEffect(() => {
    load();
  }, []);

  const save = async () => {
    if (!settings) return;
    setSaving(true);
    const { error } = await igSupabase.from("automation_settings").update(settings).eq("id", 1);
    setSaving(false);
    if (error) toast.error(error.message);
    else toast.success("Automation settings saved.");
  };

  const filteredLogs = logs.filter((l) => levelFilter === "all" || l.level === levelFilter);

  return (
    <AdminLayout>
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="font-display text-3xl font-normal text-[hsl(222,68%,17%)]">Automation Settings & Logs</h1>
          <p className="mt-1 text-sm text-neutral-500">Configure safety approvals, advisor branding for PDF/DOCX exports, and inspect automation logs.</p>
        </div>
        {settings && (
          <button onClick={save} disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-[hsl(222,68%,17%)] px-4 py-2 text-xs font-bold uppercase tracking-wider text-white disabled:opacity-50">
            <Save className="h-3.5 w-3.5" /> {saving ? "Saving..." : "Save Settings"}
          </button>
        )}
      </div>

      {settings && (
        <div className="grid gap-6 lg:grid-cols-2 mb-8">
          <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm space-y-4">
            <h2 className="font-display text-lg text-neutral-900">Automation Rules</h2>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Default Reply Language</label>
              <select
                value={settings.default_reply_language}
                onChange={(e) => setSettings({ ...settings, default_reply_language: e.target.value })}
                className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-sm"
              >
                <option value="bilingual">Bilingual (Tamil + English)</option>
                <option value="tamil">Tamil</option>
                <option value="english">English</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Max DM Retry Attempts</label>
              <input
                type="number"
                min={1}
                max={5}
                value={settings.max_retry_attempts}
                onChange={(e) => setSettings({ ...settings, max_retry_attempts: Number(e.target.value) })}
                className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-sm"
              />
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-neutral-700 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.require_manual_approval}
                onChange={(e) => setSettings({ ...settings, require_manual_approval: e.target.checked })}
              />
              Require manual admin approval before enabling auto-DM for each Reel
            </label>
            <label className="flex items-center gap-2 text-xs font-medium text-neutral-700 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.auto_analyze_new_reels}
                onChange={(e) => setSettings({ ...settings, auto_analyze_new_reels: e.target.checked })}
              />
              Automatically queue newly synced Reels for audio analysis
            </label>
          </div>

          <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm space-y-3">
            <h2 className="font-display text-lg text-neutral-900">Advisor Branding (PDF & DOCX)</h2>
            <input value={settings.advisor_name} onChange={(e) => setSettings({ ...settings, advisor_name: e.target.value })} placeholder="Advisor Name" className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-sm" />
            <div className="grid grid-cols-2 gap-3">
              <input value={settings.advisor_phone} onChange={(e) => setSettings({ ...settings, advisor_phone: e.target.value })} placeholder="Phone" className="rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-sm" />
              <input value={settings.advisor_whatsapp} onChange={(e) => setSettings({ ...settings, advisor_whatsapp: e.target.value })} placeholder="WhatsApp" className="rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-sm" />
            </div>
            <input value={settings.advisor_email} onChange={(e) => setSettings({ ...settings, advisor_email: e.target.value })} placeholder="Email" className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-sm" />
            <input value={settings.advisor_address} onChange={(e) => setSettings({ ...settings, advisor_address: e.target.value })} placeholder="Address" className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-sm" />
            <textarea rows={2} value={settings.default_disclaimer} onChange={(e) => setSettings({ ...settings, default_disclaimer: e.target.value })} placeholder="Disclaimer" className="w-full rounded-xl border border-neutral-200 bg-neutral-50 p-2.5 text-xs" />
          </div>
        </div>
      )}

      {/* Automation Logs */}
      <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-lg text-[hsl(222,68%,17%)]">Automation Logs</h2>
          <select value={levelFilter} onChange={(e) => setLevelFilter(e.target.value)} className="rounded-xl border border-neutral-200 px-3 py-1.5 text-xs">
            <option value="all">All Levels</option>
            <option value="info">Info</option>
            <option value="warn">Warning</option>
            <option value="error">Error</option>
          </select>
        </div>
        {filteredLogs.length === 0 ? (
          <p className="py-10 text-center text-xs text-neutral-400">No logs recorded yet.</p>
        ) : (
          <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
            {filteredLogs.map((l) => (
              <div key={l.id} className="flex items-start justify-between gap-3 rounded-xl border border-neutral-100 bg-neutral-50 px-3.5 py-2.5 text-xs">
                <div>
                  <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                    l.level === "error" ? "bg-red-100 text-red-700" : l.level === "warn" ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700"
                  }`}>
                    {l.event_type}
                  </span>
                  <p className="mt-1 text-neutral-700">{l.message}</p>
                </div>
                <span className="shrink-0 text-[10px] text-neutral-400">{formatShortDate(l.created_at)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
