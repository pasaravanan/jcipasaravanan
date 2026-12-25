import { useEffect, useState } from "react";
import { Plus, Trash2, RotateCw, Zap } from "lucide-react";
import { toast } from "sonner";
import AdminLayout from "@/components/admin/AdminLayout";
import { igSupabase, invokeEdgeFunction, MESSAGE_STATUS_STYLES, formatShortDate } from "@/lib/instagramAutomation";

interface RuleRow {
  id: string;
  reel_id: string | null;
  name: string;
  keywords: string[];
  match_type: string;
  language: string;
  priority: number;
  is_active: boolean;
}

interface CommentRow {
  id: string;
  reel_id: string | null;
  ig_media_id: string;
  ig_comment_id: string;
  commenter_username: string | null;
  commenter_ig_id: string | null;
  comment_text: string;
  matched_keyword: string | null;
  processing_status: string;
  commented_at: string;
}

interface MsgRow {
  id: string;
  comment_id: string | null;
  status: string;
  message_text: string;
  error_message: string | null;
  idempotency_key: string;
  retry_count: number;
}

export default function CommentAutomationPage() {
  const [rules, setRules] = useState<RuleRow[]>([]);
  const [comments, setComments] = useState<CommentRow[]>([]);
  const [messages, setMessages] = useState<MsgRow[]>([]);
  const [name, setName] = useState("");
  const [keywordsText, setKeywordsText] = useState("PLAN, DETAILS, INTERESTED, PREMIUM, INFO, விவரம், திட்டம்");
  const [matchType, setMatchType] = useState("contains");

  const load = async () => {
    const [rRes, cRes, mRes] = await Promise.all([
      igSupabase.from("automation_rules").select("*").order("priority", { ascending: true }),
      igSupabase.from("instagram_comments").select("*").order("commented_at", { ascending: false }).limit(50),
      igSupabase.from("instagram_messages").select("*").eq("direction", "outbound").order("created_at", { ascending: false }).limit(50),
    ]);
    setRules(rRes.data || []);
    setComments(cRes.data || []);
    setMessages(mRes.data || []);
  };

  useEffect(() => {
    load();
  }, []);

  const addRule = async () => {
    const keywords = keywordsText
      .split(",")
      .map((k) => k.trim())
      .filter(Boolean);
    if (!name.trim() || keywords.length === 0) {
      toast.error("Rule name and at least one keyword are required.");
      return;
    }
    const { error } = await igSupabase.from("automation_rules").insert({
      name: name.trim(),
      keywords,
      match_type: matchType,
      language: "both",
      priority: 20,
      is_active: true,
    });
    if (error) toast.error(error.message);
    else {
      toast.success("Keyword rule added");
      setName("");
      load();
    }
  };

  const toggleRule = async (r: RuleRow) => {
    await igSupabase.from("automation_rules").update({ is_active: !r.is_active }).eq("id", r.id);
    load();
  };

  const deleteRule = async (id: string) => {
    await igSupabase.from("automation_rules").delete().eq("id", id);
    toast.success("Rule deleted");
    load();
  };

  const retryDm = async (c: CommentRow, m?: MsgRow) => {
    try {
      await invokeEdgeFunction("ig-send-dm", {
        reel_id: c.reel_id,
        comment_id: c.id,
        ig_comment_id: c.ig_comment_id,
        recipient_ig_id: c.commenter_ig_id,
        recipient_username: c.commenter_username,
        message_text: m?.message_text || "Vanakkam! Thank you for your enquiry. Reply here for complete plan details.",
        idempotency_key: `comment:${c.ig_comment_id}`,
      });
      toast.success("Retry sent!");
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Retry failed");
    }
  };

  return (
    <AdminLayout>
      <div className="mb-8">
        <h1 className="font-display text-3xl font-normal text-[hsl(222,68%,17%)]">Comment-to-DM Automation</h1>
        <p className="mt-1 text-sm text-neutral-500">
          Manage Tamil & English keyword trigger rules and track every incoming comment and private reply delivery.
        </p>
      </div>

      {/* Add Rule */}
      <div className="mb-6 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm grid gap-3 md:grid-cols-4">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Rule Name (e.g. Child Plan Keywords)" className="rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-sm" />
        <input value={keywordsText} onChange={(e) => setKeywordsText(e.target.value)} placeholder="Comma-separated keywords" className="md:col-span-2 rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-sm" />
        <select value={matchType} onChange={(e) => setMatchType(e.target.value)} className="rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-sm">
          <option value="contains">Contains (case-insensitive)</option>
          <option value="word">Whole word</option>
          <option value="exact">Exact match</option>
        </select>
        <button onClick={addRule} className="md:col-span-4 justify-self-end inline-flex items-center gap-1.5 rounded-xl bg-[hsl(222,68%,17%)] px-4 py-2 text-xs font-bold uppercase tracking-wider text-white">
          <Plus className="h-3.5 w-3.5" /> Add Keyword Rule
        </button>
      </div>

      {/* Active Rules */}
      <div className="mb-8 space-y-2.5">
        <h2 className="text-xs font-bold uppercase tracking-wider text-neutral-400">Trigger Rules</h2>
        {rules.map((r) => (
          <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-white px-5 py-3.5 shadow-sm">
            <div>
              <div className="flex items-center gap-2">
                <Zap className="h-4 w-4 text-amber-600" />
                <span className="font-medium text-neutral-900 text-sm">{r.name}</span>
                <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-bold uppercase text-neutral-600">{r.match_type}</span>
                <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                  {r.reel_id ? "Reel-specific" : "Global"}
                </span>
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {(r.keywords || []).map((k) => (
                  <span key={k} className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 border border-amber-100">
                    {k}
                  </span>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                <input type="checkbox" checked={r.is_active} onChange={() => toggleRule(r)} />
                Active
              </label>
              <button onClick={() => deleteRule(r.id)} className="rounded-lg p-1.5 text-red-500 hover:bg-red-50"><Trash2 className="h-4 w-4" /></button>
            </div>
          </div>
        ))}
      </div>

      {/* Incoming Comments & Delivery Log */}
      <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
        <h2 className="font-display text-lg text-[hsl(222,68%,17%)] mb-4">Incoming Comments & DM Status</h2>
        {comments.length === 0 ? (
          <p className="py-10 text-center text-xs text-neutral-400">No webhook comments received yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-neutral-200 text-[10px] uppercase tracking-wider text-neutral-500">
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">User</th>
                  <th className="py-2 pr-3">Comment</th>
                  <th className="py-2 pr-3">Keyword</th>
                  <th className="py-2 pr-3">DM Status</th>
                  <th className="py-2">Action</th>
                </tr>
              </thead>
              <tbody>
                {comments.map((c) => {
                  const msg = messages.find((m) => m.comment_id === c.id);
                  return (
                    <tr key={c.id} className="border-b border-neutral-100">
                      <td className="py-2.5 pr-3 text-neutral-500">{formatShortDate(c.commented_at)}</td>
                      <td className="py-2.5 pr-3 font-medium">@{c.commenter_username || c.commenter_ig_id || "unknown"}</td>
                      <td className="py-2.5 pr-3 max-w-[240px] truncate">{c.comment_text}</td>
                      <td className="py-2.5 pr-3">{c.matched_keyword ? <span className="rounded bg-amber-50 px-2 py-0.5 text-amber-800">{c.matched_keyword}</span> : "—"}</td>
                      <td className="py-2.5 pr-3">
                        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${MESSAGE_STATUS_STYLES[msg?.status || "queued"]}`}>
                          {msg?.status || c.processing_status}
                        </span>
                        {msg?.error_message && <p className="mt-1 text-[10px] text-red-600 max-w-[200px] truncate">{msg.error_message}</p>}
                      </td>
                      <td className="py-2.5">
                        {msg?.status === "failed" && (
                          <button onClick={() => retryDm(c, msg)} className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 px-2 py-1 text-[10px] font-bold hover:bg-neutral-50">
                            <RotateCw className="h-3 w-3" /> Retry
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
