import { useEffect, useState } from "react";
import { CalendarClock, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import AdminLayout from "@/components/admin/AdminLayout";
import { igSupabase, formatShortDate } from "@/lib/instagramAutomation";

interface FollowupItem {
  id: string;
  lead_id: string;
  channel: string;
  note: string;
  follow_up_date: string | null;
  completed: boolean;
  created_at: string;
  customer_leads?: {
    ig_username: string | null;
    customer_name: string | null;
    interested_policy: string | null;
    phone: string | null;
  } | null;
}

export default function FollowUpsPage() {
  const [items, setItems] = useState<FollowupItem[]>([]);

  const load = async () => {
    const { data, error } = await igSupabase
      .from("lead_followups")
      .select("*, customer_leads(ig_username,customer_name,interested_policy,phone)")
      .order("completed", { ascending: true })
      .order("follow_up_date", { ascending: true, nullsFirst: false });
    if (error) toast.error(error.message);
    setItems(data || []);
  };

  useEffect(() => {
    load();
  }, []);

  const toggleComplete = async (item: FollowupItem) => {
    const { error } = await igSupabase.from("lead_followups").update({ completed: !item.completed }).eq("id", item.id);
    if (error) toast.error(error.message);
    else {
      toast.success(!item.completed ? "Follow-up completed" : "Reopened follow-up");
      load();
    }
  };

  const pending = items.filter((i) => !i.completed);
  const completed = items.filter((i) => i.completed);

  return (
    <AdminLayout>
      <div className="mb-8">
        <h1 className="font-display text-3xl font-normal text-[hsl(222,68%,17%)]">Follow-up Management</h1>
        <p className="mt-1 text-sm text-neutral-500">Stay on top of scheduled calls, WhatsApp messages, and customer reminders.</p>
      </div>

      <div className="space-y-6">
        <div>
          <h2 className="text-xs font-bold uppercase tracking-wider text-amber-700 mb-3 flex items-center gap-1.5">
            <CalendarClock className="h-4 w-4" /> Pending Follow-ups ({pending.length})
          </h2>
          {pending.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-neutral-300 bg-white p-8 text-center text-xs text-neutral-400">
              All follow-ups are caught up!
            </div>
          ) : (
            <div className="space-y-2.5">
              {pending.map((item) => {
                const overdue = item.follow_up_date && new Date(item.follow_up_date).getTime() < Date.now();
                return (
                  <div key={item.id} className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-white p-4 shadow-sm ${overdue ? "border-red-200" : "border-neutral-200"}`}>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm text-neutral-900">
                          {item.customer_leads?.customer_name || `@${item.customer_leads?.ig_username || "lead"}`}
                        </span>
                        <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-bold uppercase text-neutral-600">{item.channel}</span>
                        {overdue && <span className="rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-bold uppercase text-red-700">Overdue</span>}
                      </div>
                      <p className="mt-1 text-xs text-neutral-600">{item.note}</p>
                      <p className="mt-1 text-[11px] text-neutral-400">
                        {item.customer_leads?.interested_policy || ""} • Scheduled: {formatShortDate(item.follow_up_date)}
                      </p>
                    </div>
                    <button
                      onClick={() => toggleComplete(item)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold uppercase text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Mark Done
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {completed.length > 0 && (
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-neutral-400 mb-3">Completed ({completed.length})</h2>
            <div className="space-y-2">
              {completed.slice(0, 15).map((item) => (
                <div key={item.id} className="flex items-center justify-between rounded-xl border border-neutral-100 bg-neutral-50 px-4 py-3 text-xs text-neutral-500">
                  <div>
                    <span className="font-medium line-through">{item.note}</span>
                    <span className="ml-2 text-[10px]">({item.customer_leads?.customer_name || item.customer_leads?.ig_username || "lead"})</span>
                  </div>
                  <button onClick={() => toggleComplete(item)} className="text-[11px] font-semibold text-amber-700 hover:underline">Reopen</button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
