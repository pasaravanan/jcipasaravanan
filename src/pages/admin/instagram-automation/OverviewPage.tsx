import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Film,
  Clock,
  CheckCircle2,
  MessageCircle,
  Send,
  AlertTriangle,
  Users,
  Sparkles,
  CalendarClock,
  Trophy,
  RefreshCw,
} from "lucide-react";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import AdminLayout from "@/components/admin/AdminLayout";
import { igSupabase, formatShortDate } from "@/lib/instagramAutomation";

interface Stats {
  reelsTotal: number;
  reelsAwaiting: number;
  reelsAnalyzed: number;
  commentsTotal: number;
  dmsSent: number;
  dmsFailed: number;
  leadsTotal: number;
  leadsInterested: number;
  followUpsPending: number;
  leadsConverted: number;
}

const PIE_COLORS = ["#10b981", "#ef4444", "#f59e0b"];

export default function OverviewPage() {
  const [stats, setStats] = useState<Stats>({
    reelsTotal: 0,
    reelsAwaiting: 0,
    reelsAnalyzed: 0,
    commentsTotal: 0,
    dmsSent: 0,
    dmsFailed: 0,
    leadsTotal: 0,
    leadsInterested: 0,
    followUpsPending: 0,
    leadsConverted: 0,
  });
  const [dailyData, setDailyData] = useState<{ day: string; enquiries: number }[]>([]);
  const [reelChart, setReelChart] = useState<{ name: string; comments: number }[]>([]);
  const [recentLogs, setRecentLogs] = useState<
    { id: string; event_type: string; level: string; message: string; created_at: string }[]
  >([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const [
        reelsRes,
        commentsRes,
        messagesRes,
        leadsRes,
        followupsRes,
        logsRes,
      ] = await Promise.all([
        igSupabase.from("instagram_reels").select("id,ig_media_id,caption,processing_status,published_at").order("published_at", { ascending: false, nullsFirst: false }),
        igSupabase.from("instagram_comments").select("id,reel_id,created_at"),
        igSupabase.from("instagram_messages").select("id,status,direction"),
        igSupabase.from("customer_leads").select("id,status,created_at"),
        igSupabase.from("lead_followups").select("id,completed"),
        igSupabase.from("automation_logs").select("id,event_type,level,message,created_at").order("created_at", { ascending: false }).limit(8),
      ]);

      const reels = reelsRes.data || [];
      const comments = commentsRes.data || [];
      const messages = (messagesRes.data || []).filter((m: { direction: string }) => m.direction === "outbound");
      const leads = leadsRes.data || [];
      const followups = followupsRes.data || [];

      setStats({
        reelsTotal: reels.length,
        reelsAwaiting: reels.filter((r: { processing_status: string }) =>
          r.processing_status === "PENDING" || r.processing_status === "PROCESSING",
        ).length,
        reelsAnalyzed: reels.filter((r: { processing_status: string }) =>
          ["ANALYZED", "REVIEW_REQUIRED", "APPROVED"].includes(r.processing_status),
        ).length,
        commentsTotal: comments.length,
        dmsSent: messages.filter((m: { status: string }) => m.status === "sent" || m.status === "delivered").length,
        dmsFailed: messages.filter((m: { status: string }) => m.status === "failed").length,
        leadsTotal: leads.length,
        leadsInterested: leads.filter((l: { status: string }) =>
          ["Interested", "Contacted", "Meeting Scheduled"].includes(l.status),
        ).length,
        followUpsPending: followups.filter((f: { completed: boolean }) => !f.completed).length,
        leadsConverted: leads.filter((l: { status: string }) => l.status === "Converted").length,
      });

      // Last 14 days enquiries chart
      const countsByDay = new Map<string, number>();
      for (let i = 13; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        countsByDay.set(d.toISOString().slice(0, 10), 0);
      }
      for (const l of leads) {
        const key = String(l.created_at || "").slice(0, 10);
        if (countsByDay.has(key)) countsByDay.set(key, (countsByDay.get(key) || 0) + 1);
      }
      setDailyData(
        Array.from(countsByDay.entries()).map(([k, v]) => ({
          day: k.slice(5),
          enquiries: v,
        })),
      );

      // Comments per Reel
      const reelMap = new Map<string, number>();
      for (const c of comments) {
        if (c.reel_id) reelMap.set(c.reel_id, (reelMap.get(c.reel_id) || 0) + 1);
      }
      setReelChart(
        reels.slice(0, 6).map((r: { id: string; caption: string | null; ig_media_id: string }) => ({
          name: (r.caption || r.ig_media_id).slice(0, 14),
          comments: reelMap.get(r.id) || 0,
        })),
      );

      setRecentLogs(logsRes.data || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const cards = [
    { label: "Total Reels", value: stats.reelsTotal, icon: Film, color: "text-indigo-700", bg: "bg-indigo-50" },
    { label: "Awaiting Analysis", value: stats.reelsAwaiting, icon: Clock, color: "text-amber-700", bg: "bg-amber-50" },
    { label: "Analyzed Reels", value: stats.reelsAnalyzed, icon: CheckCircle2, color: "text-emerald-700", bg: "bg-emerald-50" },
    { label: "Comments Received", value: stats.commentsTotal, icon: MessageCircle, color: "text-sky-700", bg: "bg-sky-50" },
    { label: "Automated DMs Sent", value: stats.dmsSent, icon: Send, color: "text-teal-700", bg: "bg-teal-50" },
    { label: "Failed DM Attempts", value: stats.dmsFailed, icon: AlertTriangle, color: "text-red-700", bg: "bg-red-50" },
    { label: "Total Enquiries", value: stats.leadsTotal, icon: Users, color: "text-blue-700", bg: "bg-blue-50" },
    { label: "Interested Leads", value: stats.leadsInterested, icon: Sparkles, color: "text-amber-700", bg: "bg-amber-50" },
    { label: "Follow-ups Pending", value: stats.followUpsPending, icon: CalendarClock, color: "text-orange-700", bg: "bg-orange-50" },
    { label: "Converted Leads", value: stats.leadsConverted, icon: Trophy, color: "text-emerald-700", bg: "bg-emerald-50" },
  ];

  const dmPie = [
    { name: "Delivered/Sent", value: stats.dmsSent },
    { name: "Failed", value: stats.dmsFailed },
  ].filter((d) => d.value > 0);

  return (
    <AdminLayout>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-normal text-[hsl(222,68%,17%)]">Instagram Automation Overview</h1>
          <p className="mt-1 text-sm text-neutral-500">
            Audio-only AI insurance analysis (Tamil / English / Tanglish), Comment-to-DM automation & lead CRM.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={load}
            className="inline-flex items-center gap-2 rounded-xl border border-neutral-200 bg-white px-4 py-2 text-xs font-bold uppercase tracking-wider text-neutral-700 hover:bg-neutral-50 transition"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <Link
            to="/admin/instagram-automation/reels"
            className="inline-flex items-center rounded-xl bg-[hsl(222,68%,17%)] px-4 py-2 text-xs font-bold uppercase tracking-wider text-white hover:opacity-90 transition"
          >
            Manage Reels
          </Link>
        </div>
      </div>

      {/* 10 KPI cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5 mb-8">
        {cards.map((c) => (
          <div key={c.label} className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
            <div className={`mb-3 inline-flex rounded-xl p-2 ${c.bg}`}>
              <c.icon className={`h-4 w-4 ${c.color}`} />
            </div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">{c.label}</p>
            <p className="mt-1 font-display text-2xl text-neutral-900">{c.value}</p>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-3 mb-8">
        <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm lg:col-span-2">
          <h2 className="font-display text-lg text-[hsl(222,68%,17%)] mb-4">Daily Enquiries (Last 14 Days)</h2>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dailyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Area type="monotone" dataKey="enquiries" stroke="#0c142c" fill="#c9922a" fillOpacity={0.22} strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
          <h2 className="font-display text-lg text-[hsl(222,68%,17%)] mb-4">DM Delivery Breakdown</h2>
          {dmPie.length > 0 ? (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={dmPie} dataKey="value" nameKey="name" innerRadius={48} outerRadius={78} paddingAngle={3}>
                    {dmPie.map((_, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-60 items-center justify-center text-xs text-neutral-400">
              No outbound DMs sent yet.
            </div>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
          <h2 className="font-display text-lg text-[hsl(222,68%,17%)] mb-4">Comments per Reel</h2>
          {reelChart.length > 0 ? (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={reelChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="comments" fill="#17244a" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-56 items-center justify-center text-xs text-neutral-400">
              Sync Reels to track comments per Reel.
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg text-[hsl(222,68%,17%)]">Recent Activity</h2>
            <Link to="/admin/instagram-automation/settings" className="text-xs font-semibold text-amber-700 hover:underline">
              View All Logs
            </Link>
          </div>
          {recentLogs.length === 0 ? (
            <p className="py-12 text-center text-xs text-neutral-400">No automation activity recorded yet.</p>
          ) : (
            <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
              {recentLogs.map((log) => (
                <div key={log.id} className="flex items-start justify-between gap-3 rounded-xl border border-neutral-100 bg-neutral-50 px-3 py-2">
                  <div>
                    <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                      log.level === "error" ? "bg-red-100 text-red-700" : log.level === "warn" ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700"
                    }`}>
                      {log.event_type}
                    </span>
                    <p className="mt-1 text-xs text-neutral-700">{log.message}</p>
                  </div>
                  <span className="shrink-0 text-[10px] text-neutral-400">{formatShortDate(log.created_at)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AdminLayout>
  );
}
