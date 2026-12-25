import { useEffect, useState } from "react";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import AdminLayout from "@/components/admin/AdminLayout";
import { igSupabase, LEAD_STATUSES } from "@/lib/instagramAutomation";

export default function AnalyticsPage() {
  const [funnel, setFunnel] = useState<{ status: string; count: number }[]>([]);
  const [daily, setDaily] = useState<{ day: string; enquiries: number; comments: number }[]>([]);
  const [deliveryRate, setDeliveryRate] = useState(0);
  const [conversionRate, setConversionRate] = useState(0);

  useEffect(() => {
    (async () => {
      const [leadsRes, commentsRes, msgsRes] = await Promise.all([
        igSupabase.from("customer_leads").select("status,created_at"),
        igSupabase.from("instagram_comments").select("created_at"),
        igSupabase.from("instagram_messages").select("status").eq("direction", "outbound"),
      ]);

      const leads = leadsRes.data || [];
      const comments = commentsRes.data || [];
      const msgs = msgsRes.data || [];

      const sent = msgs.filter((m: { status: string }) => m.status === "sent" || m.status === "delivered").length;
      setDeliveryRate(msgs.length > 0 ? Math.round((sent / msgs.length) * 100) : 0);

      const converted = leads.filter((l: { status: string }) => l.status === "Converted").length;
      setConversionRate(leads.length > 0 ? Math.round((converted / leads.length) * 100) : 0);

      setFunnel(
        LEAD_STATUSES.map((st) => ({
          status: st,
          count: leads.filter((l: { status: string }) => l.status === st).length,
        })),
      );

      const dayMap = new Map<string, { enquiries: number; comments: number }>();
      for (let i = 13; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        dayMap.set(d.toISOString().slice(0, 10), { enquiries: 0, comments: 0 });
      }
      for (const l of leads) {
        const k = String(l.created_at || "").slice(0, 10);
        const cur = dayMap.get(k);
        if (cur) cur.enquiries++;
      }
      for (const c of comments) {
        const k = String(c.created_at || "").slice(0, 10);
        const cur = dayMap.get(k);
        if (cur) cur.comments++;
      }
      setDaily(Array.from(dayMap.entries()).map(([k, v]) => ({ day: k.slice(5), ...v })));
    })();
  }, []);

  return (
    <AdminLayout>
      <div className="mb-8">
        <h1 className="font-display text-3xl font-normal text-[hsl(222,68%,17%)]">Automation Analytics</h1>
        <p className="mt-1 text-sm text-neutral-500">DM delivery performance, engagement trends, and lead conversion funnel.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 mb-6">
        <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-neutral-500">DM Delivery Rate</p>
          <p className="mt-2 font-display text-4xl text-[hsl(222,68%,17%)]">{deliveryRate}%</p>
        </div>
        <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-neutral-500">Lead Conversion Rate</p>
          <p className="mt-2 font-display text-4xl text-emerald-700">{conversionRate}%</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
          <h2 className="font-display text-lg text-[hsl(222,68%,17%)] mb-4">Comments vs Enquiries (14 Days)</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={daily}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line type="monotone" dataKey="comments" stroke="#17244a" strokeWidth={2} />
                <Line type="monotone" dataKey="enquiries" stroke="#c9922a" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
          <h2 className="font-display text-lg text-[hsl(222,68%,17%)] mb-4">Lead Conversion Funnel</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={funnel} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="status" width={120} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#c9922a" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
