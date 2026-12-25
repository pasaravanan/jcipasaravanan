import { useEffect, useMemo, useState } from "react";
import { Search, Download, X, Plus } from "lucide-react";
import { toast } from "sonner";
import AdminLayout from "@/components/admin/AdminLayout";
import {
  igSupabase,
  LEAD_STATUSES,
  LEAD_STATUS_STYLES,
  exportLeadsToExcel,
  formatShortDate,
  type LeadRecord,
  type LeadStatus,
} from "@/lib/instagramAutomation";

interface FollowupRow {
  id: string;
  lead_id: string;
  channel: string;
  note: string;
  follow_up_date: string | null;
  created_at: string;
}

export default function LeadsPage() {
  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selected, setSelected] = useState<LeadRecord | null>(null);
  const [history, setHistory] = useState<FollowupRow[]>([]);
  const [newNote, setNewNote] = useState("");
  const [newDate, setNewDate] = useState("");

  const load = async () => {
    const { data, error } = await igSupabase.from("customer_leads").select("*").order("created_at", { ascending: false });
    if (error) toast.error(error.message);
    setLeads(data || []);
  };

  useEffect(() => {
    load();
  }, []);

  const openLead = async (lead: LeadRecord) => {
    setSelected(lead);
    const { data } = await igSupabase
      .from("lead_followups")
      .select("*")
      .eq("lead_id", lead.id)
      .order("created_at", { ascending: false });
    setHistory(data || []);
  };

  const filtered = useMemo(() => {
    return leads.filter((l) => {
      if (statusFilter !== "all" && l.status !== statusFilter) return false;
      if (!query.trim()) return true;
      const q = query.toLowerCase();
      return [l.ig_username, l.customer_name, l.phone, l.interested_policy, l.comment_text, l.reel_title]
        .some((v) => String(v || "").toLowerCase().includes(q));
    });
  }, [leads, query, statusFilter]);

  const updateLead = async (id: string, patch: Partial<LeadRecord>) => {
    const { error } = await igSupabase.from("customer_leads").update(patch).eq("id", id);
    if (error) toast.error(error.message);
    else {
      toast.success("Lead updated");
      load();
      if (selected && selected.id === id) setSelected({ ...selected, ...patch });
    }
  };

  const addFollowup = async () => {
    if (!selected || !newNote.trim()) return;
    const { error } = await igSupabase.from("lead_followups").insert({
      lead_id: selected.id,
      channel: "whatsapp",
      note: newNote.trim(),
      follow_up_date: newDate ? new Date(newDate).toISOString() : null,
    });
    if (error) toast.error(error.message);
    else {
      if (newDate) {
        await igSupabase.from("customer_leads").update({
          next_follow_up_at: new Date(newDate).toISOString(),
          follow_up_notes: newNote.trim(),
        }).eq("id", selected.id);
      }
      toast.success("Follow-up note added");
      setNewNote("");
      setNewDate("");
      openLead(selected);
      load();
    }
  };

  return (
    <AdminLayout>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-normal text-[hsl(222,68%,17%)]">Customer Leads CRM</h1>
          <p className="mt-1 text-sm text-neutral-500">Track Instagram enquiries, update statuses, manage follow-ups, and export to Excel.</p>
        </div>
        <button
          onClick={() => exportLeadsToExcel(filtered)}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold uppercase tracking-wider text-white hover:bg-emerald-800"
        >
          <Download className="h-3.5 w-3.5" /> Export Excel (.xlsx)
        </button>
      </div>

      {/* Filters */}
      <div className="mb-5 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search username, policy, phone, comment..."
            className="w-full rounded-xl border border-neutral-200 bg-white pl-9 pr-3 py-2 text-sm outline-none focus:border-amber-600"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-neutral-200 bg-white px-3.5 py-2 text-sm"
        >
          <option value="all">All Statuses</option>
          {LEAD_STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm overflow-x-auto">
        {filtered.length === 0 ? (
          <p className="py-12 text-center text-xs text-neutral-400">No leads match your filters.</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-neutral-200 text-[10px] uppercase tracking-wider text-neutral-500">
                <th className="py-2 pr-3">Instagram</th>
                <th className="py-2 pr-3">Policy</th>
                <th className="py-2 pr-3">Comment</th>
                <th className="py-2 pr-3">DM Status</th>
                <th className="py-2 pr-3">Lead Status</th>
                <th className="py-2 pr-3">Next Follow-up</th>
                <th className="py-2">Details</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((l) => (
                <tr key={l.id} className="border-b border-neutral-100 hover:bg-neutral-50">
                  <td className="py-2.5 pr-3">
                    <p className="font-semibold text-neutral-900">@{l.ig_username || l.ig_user_id || "unknown"}</p>
                    {l.customer_name && <p className="text-[11px] text-neutral-500">{l.customer_name}</p>}
                  </td>
                  <td className="py-2.5 pr-3">{l.interested_policy || "—"}</td>
                  <td className="py-2.5 pr-3 max-w-[180px] truncate">{l.comment_text || "—"}</td>
                  <td className="py-2.5 pr-3 uppercase font-semibold text-[10px]">{l.dm_status}</td>
                  <td className="py-2.5 pr-3">
                    <select
                      value={l.status}
                      onChange={(e) => updateLead(l.id, { status: e.target.value as LeadStatus })}
                      className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${LEAD_STATUS_STYLES[l.status] || ""}`}
                    >
                      {LEAD_STATUSES.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </td>
                  <td className="py-2.5 pr-3 text-neutral-500">{formatShortDate(l.next_follow_up_at)}</td>
                  <td className="py-2.5">
                    <button onClick={() => openLead(l)} className="text-amber-700 font-semibold hover:underline">
                      Open
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Slide-over details modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs">
          <div className="h-full w-full max-w-md bg-white p-6 overflow-y-auto shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h2 className="font-display text-xl text-neutral-900">@{selected.ig_username || selected.ig_user_id}</h2>
                <p className="text-xs text-neutral-500">{selected.interested_policy || "Instagram Enquiry"}</p>
              </div>
              <button onClick={() => setSelected(null)} className="rounded-lg p-1.5 hover:bg-neutral-100"><X className="h-5 w-5" /></button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-neutral-600">Customer Name</label>
                <input
                  value={selected.customer_name || ""}
                  onChange={(e) => setSelected({ ...selected, customer_name: e.target.value })}
                  onBlur={(e) => updateLead(selected.id, { customer_name: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-neutral-200 px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-neutral-600">Phone Number</label>
                <input
                  value={selected.phone || ""}
                  onChange={(e) => setSelected({ ...selected, phone: e.target.value })}
                  onBlur={(e) => updateLead(selected.id, { phone: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-neutral-200 px-3 py-1.5 text-xs"
                />
              </div>
            </div>

            <div className="rounded-xl bg-neutral-50 p-3 text-xs space-y-1">
              <p><strong className="text-neutral-700">Comment:</strong> {selected.comment_text || "—"}</p>
              <p><strong className="text-neutral-700">Reel:</strong> {selected.reel_title || "—"}</p>
              <p><strong className="text-neutral-700">Date:</strong> {formatShortDate(selected.commented_at)}</p>
            </div>

            <div className="space-y-2 border-t pt-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-500">Add Follow-up Note</h3>
              <textarea value={newNote} onChange={(e) => setNewNote(e.target.value)} rows={2} placeholder="Call / WhatsApp discussion summary..." className="w-full rounded-xl border border-neutral-200 p-2.5 text-xs" />
              <div className="flex gap-2">
                <input type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)} className="flex-1 rounded-xl border border-neutral-200 px-3 py-1.5 text-xs" />
                <button onClick={addFollowup} className="inline-flex items-center gap-1 rounded-xl bg-[hsl(222,68%,17%)] px-4 py-1.5 text-xs font-bold text-white">
                  <Plus className="h-3.5 w-3.5" /> Add
                </button>
              </div>
            </div>

            <div className="space-y-2 border-t pt-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-500">Lead History</h3>
              {history.length === 0 ? (
                <p className="text-xs text-neutral-400">No follow-ups recorded yet.</p>
              ) : (
                history.map((h) => (
                  <div key={h.id} className="rounded-xl border border-neutral-100 bg-neutral-50 p-3 text-xs">
                    <div className="flex justify-between text-[10px] text-neutral-400 mb-1">
                      <span className="uppercase font-bold">{h.channel}</span>
                      <span>{formatShortDate(h.created_at)}</span>
                    </div>
                    <p className="text-neutral-700">{h.note}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
