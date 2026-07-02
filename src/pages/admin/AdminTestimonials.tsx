import { useEffect, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Check, Trash2, Star, EyeOff, Clock } from "lucide-react";

type Row = {
  id: string;
  name: string;
  location: string | null;
  rating: number;
  message: string;
  is_approved: boolean;
  created_at: string;
};

export default function AdminTestimonials() {
  const [rows, setRows] = useState<Row[]>([]);
  const [filter, setFilter] = useState<"all" | "pending" | "approved">("pending");
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("testimonials")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) toast.error(error.message);
    setRows((data as Row[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const approve = async (id: string, next: boolean) => {
    const { error } = await supabase.from("testimonials").update({ is_approved: next }).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success(next ? "Review approved" : "Review hidden");
    setRows((r) => r.map((x) => (x.id === id ? { ...x, is_approved: next } : x)));
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this review permanently?")) return;
    const { error } = await supabase.from("testimonials").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Deleted");
    setRows((r) => r.filter((x) => x.id !== id));
  };

  const shown = rows.filter((r) =>
    filter === "all" ? true : filter === "approved" ? r.is_approved : !r.is_approved
  );
  const pendingCount = rows.filter((r) => !r.is_approved).length;

  return (
    <AdminLayout>
      <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-3xl font-normal text-[hsl(222,68%,17%)]">Client Reviews</h1>
          <p className="text-sm text-neutral-500 mt-1">
            Approve, hide, or delete testimonials submitted by visitors.
          </p>
        </div>
        <div className="flex gap-2">
          {(["pending", "approved", "all"] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`rounded-xl border px-4 py-2 text-xs font-bold uppercase tracking-wider transition ${
                filter === f
                  ? "border-transparent bg-[hsl(222,68%,17%)] text-white"
                  : "border-neutral-200 text-neutral-600 hover:bg-neutral-50"
              }`}
            >
              {f} {f === "pending" && pendingCount > 0 ? `(${pendingCount})` : ""}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-neutral-500">Loading reviews...</p>
      ) : shown.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-neutral-200 bg-white p-10 text-center">
          <p className="text-sm text-neutral-500">No reviews in this view.</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {shown.map((r) => (
            <div
              key={r.id}
              className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm"
            >
              <div className="mb-3 flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-[hsl(222,68%,17%)]">{r.name}</p>
                  <p className="text-[11px] text-neutral-500">
                    {r.location || "—"} · {new Date(r.created_at).toLocaleDateString("en-GB")}
                  </p>
                </div>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${
                    r.is_approved
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-amber-50 text-amber-700"
                  }`}
                >
                  {r.is_approved ? <Check className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                  {r.is_approved ? "Approved" : "Pending"}
                </span>
              </div>
              <div className="mb-3 flex gap-0.5">
                {[...Array(5)].map((_, i) => (
                  <Star
                    key={i}
                    size={13}
                    className={
                      i < r.rating
                        ? "fill-[hsl(38,71%,47%)] text-[hsl(38,71%,47%)]"
                        : "text-neutral-300"
                    }
                  />
                ))}
              </div>
              <p className="mb-4 text-[13px] leading-relaxed text-neutral-700 italic">
                "{r.message}"
              </p>
              <div className="flex flex-wrap gap-2 border-t border-neutral-100 pt-3">
                {r.is_approved ? (
                  <button
                    onClick={() => approve(r.id, false)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 px-3 py-1.5 text-xs font-semibold text-neutral-600 hover:bg-neutral-50"
                  >
                    <EyeOff className="h-3.5 w-3.5" /> Hide
                  </button>
                ) : (
                  <button
                    onClick={() => approve(r.id, true)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <Check className="h-3.5 w-3.5" /> Approve
                  </button>
                )}
                <button
                  onClick={() => remove(r.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </AdminLayout>
  );
}