import { useEffect, useMemo, useState } from "react";
import {
  Users,
  Eye,
  Clock,
  TrendingUp,
  Activity,
  MousePointerClick,
  Download,
  Search,
  ArrowUp,
  ArrowDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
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
  Legend,
} from "recharts";
import AdminLayout from "@/components/admin/AdminLayout";
import { supabase } from "@/integrations/supabase/client";

type Session = {
  id: string;
  visitor_id: string;
  session_id: string;
  started_at: string;
  last_seen_at: string;
  duration_seconds: number;
  device_type: string | null;
  browser: string | null;
  os: string | null;
  country: string | null;
  city: string | null;
  referrer: string | null;
  landing_page: string | null;
  page_views: number;
  is_bounce: boolean;
};

type Pageview = {
  id: string;
  page_path: string | null;
  created_at: string;
};

const DAY_MS = 24 * 60 * 60 * 1000;

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function fmtDuration(sec: number) {
  if (!sec) return "0s";
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m ? `${m}m ${s}s` : `${s}s`;
}

function pctChange(curr: number, prev: number) {
  if (prev === 0) return curr === 0 ? 0 : 100;
  return ((curr - prev) / prev) * 100;
}

const DEVICE_COLORS = ["#0c142c", "#c9922a", "#0f766e", "#e11d48"];
const BROWSER_COLORS = ["#4f46e5", "#0ea5e9", "#f59e0b", "#10b981", "#ef4444", "#8b5cf6"];

export default function AdminAnalytics() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [pageviews, setPageviews] = useState<Pageview[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshedAt, setRefreshedAt] = useState<Date>(new Date());
  const [query, setQuery] = useState("");
  const [deviceFilter, setDeviceFilter] = useState<string>("all");
  const [sortKey, setSortKey] = useState<keyof Session>("started_at");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(25);

  useEffect(() => {
    setCurrentPage(1);
  }, [query, deviceFilter, sortKey, sortDir]);

  const fetchAll = async () => {
    const since = new Date(Date.now() - 30 * DAY_MS).toISOString();
    const [{ data: sess }, { data: pv }] = await Promise.all([
      supabase
        .from("visitor_sessions")
        .select("*")
        .gte("started_at", since)
        .order("started_at", { ascending: false })
        .limit(5000),
      supabase
        .from("visitor_pageviews")
        .select("id, page_path, created_at")
        .gte("created_at", since)
        .limit(10000),
    ]);
    setSessions((sess as Session[]) || []);
    setPageviews((pv as Pageview[]) || []);
    setRefreshedAt(new Date());
    setLoading(false);
  };

  useEffect(() => {
    fetchAll();
    const id = window.setInterval(fetchAll, 30_000);
    return () => window.clearInterval(id);
  }, []);

  // Aggregations
  const now = Date.now();
  const todayStart = startOfDay(new Date()).getTime();
  const weekStart = now - 7 * DAY_MS;
  const monthStart = now - 30 * DAY_MS;
  const prevWeekStart = now - 14 * DAY_MS;
  const prevMonthStart = now - 60 * DAY_MS;
  const yesterdayStart = todayStart - DAY_MS;

  const stats = useMemo(() => {
    const uniqBy = (rows: Session[]) => new Set(rows.map((r) => r.visitor_id)).size;
    const total = uniqBy(sessions);
    const today = uniqBy(sessions.filter((s) => new Date(s.started_at).getTime() >= todayStart));
    const yesterday = uniqBy(
      sessions.filter((s) => {
        const t = new Date(s.started_at).getTime();
        return t >= yesterdayStart && t < todayStart;
      }),
    );
    const week = uniqBy(sessions.filter((s) => new Date(s.started_at).getTime() >= weekStart));
    const prevWeek = uniqBy(
      sessions.filter((s) => {
        const t = new Date(s.started_at).getTime();
        return t >= prevWeekStart && t < weekStart;
      }),
    );
    const month = uniqBy(sessions.filter((s) => new Date(s.started_at).getTime() >= monthStart));
    const prevMonth = uniqBy(
      sessions.filter((s) => {
        const t = new Date(s.started_at).getTime();
        return t >= prevMonthStart && t < monthStart;
      }),
    );

    const activeCutoff = now - 2 * 60_000;
    const activeNow = new Set(
      sessions.filter((s) => new Date(s.last_seen_at).getTime() >= activeCutoff).map((s) => s.visitor_id),
    ).size;

    const durs = sessions.map((s) => s.duration_seconds || 0).filter((d) => d > 0);
    const avgSession = durs.length ? Math.round(durs.reduce((a, b) => a + b, 0) / durs.length) : 0;

    const bounces = sessions.filter((s) => s.is_bounce).length;
    const bounceRate = sessions.length ? (bounces / sessions.length) * 100 : 0;

    return {
      total,
      today,
      todayChange: pctChange(today, yesterday),
      week,
      weekChange: pctChange(week, prevWeek),
      month,
      monthChange: pctChange(month, prevMonth),
      activeNow,
      avgSession,
      bounceRate,
    };
  }, [sessions, now, todayStart, yesterdayStart, weekStart, prevWeekStart, monthStart, prevMonthStart]);

  const dailySeries = useMemo(() => {
    const buckets = new Map<string, Set<string>>();
    for (let i = 29; i >= 0; i--) {
      const d = startOfDay(new Date(now - i * DAY_MS));
      buckets.set(d.toISOString().slice(0, 10), new Set());
    }
    for (const s of sessions) {
      const key = new Date(s.started_at).toISOString().slice(0, 10);
      const b = buckets.get(key);
      if (b) b.add(s.visitor_id);
    }
    return Array.from(buckets.entries()).map(([date, set]) => ({
      date: date.slice(5),
      visitors: set.size,
    }));
  }, [sessions, now]);

  const topPages = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of pageviews) {
      const k = p.page_path || "/";
      map.set(k, (map.get(k) || 0) + 1);
    }
    return Array.from(map.entries())
      .map(([page, views]) => ({ page, views }))
      .sort((a, b) => b.views - a.views)
      .slice(0, 8);
  }, [pageviews]);

  const topCountries = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of sessions) {
      const k = s.country || "Unknown";
      map.set(k, (map.get(k) || 0) + 1);
    }
    return Array.from(map.entries())
      .map(([country, count]) => ({ country, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  }, [sessions]);

  const deviceBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of sessions) {
      const k = s.device_type || "unknown";
      map.set(k, (map.get(k) || 0) + 1);
    }
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [sessions]);

  const browserBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of sessions) {
      const k = s.browser || "Other";
      map.set(k, (map.get(k) || 0) + 1);
    }
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [sessions]);

  // Filtered log
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let rows = sessions.filter((s) => {
      if (deviceFilter !== "all" && s.device_type !== deviceFilter) return false;
      if (!q) return true;
      return [
        s.visitor_id,
        s.landing_page,
        s.country,
        s.city,
        s.browser,
        s.os,
        s.referrer,
      ]
        .filter(Boolean)
        .some((f) => (f as string).toLowerCase().includes(q));
    });
    rows = [...rows].sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      if (av == null && bv == null) return 0;
      if (av == null) return 1;
      if (bv == null) return -1;
      if (av < bv) return sortDir === "asc" ? -1 : 1;
      if (av > bv) return sortDir === "asc" ? 1 : -1;
      return 0;
    });
    return rows;
  }, [sessions, query, deviceFilter, sortKey, sortDir]);

  const totalPages = Math.ceil(filtered.length / itemsPerPage);

  const paginatedVisitors = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filtered.slice(start, start + itemsPerPage);
  }, [filtered, currentPage, itemsPerPage]);

  const getPageNumbers = () => {
    const pages = [];
    const maxVisible = 5;
    if (totalPages <= maxVisible) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      let start = Math.max(1, currentPage - 2);
      let end = Math.min(totalPages, currentPage + 2);
      if (currentPage <= 3) {
        end = Math.min(totalPages, 5);
      } else if (currentPage >= totalPages - 2) {
        start = Math.max(1, totalPages - 4);
      }
      for (let i = start; i <= end; i++) pages.push(i);
    }
    return pages;
  };

  const exportCsv = () => {
    const header = [
      "Visitor ID",
      "Started",
      "Last seen",
      "Duration (s)",
      "Page views",
      "Landing page",
      "Referrer",
      "Device",
      "Browser",
      "OS",
      "Country",
      "City",
      "Bounce",
    ];
    const rows = filtered.map((s) => [
      s.visitor_id,
      s.started_at,
      s.last_seen_at,
      s.duration_seconds,
      s.page_views,
      s.landing_page || "",
      s.referrer || "",
      s.device_type || "",
      s.browser || "",
      s.os || "",
      s.country || "",
      s.city || "",
      s.is_bounce ? "yes" : "no",
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `visitor-log-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const cards = [
    {
      label: "Total Visitors",
      value: stats.total,
      change: null,
      icon: Users,
      color: "hsl(222,68%,22%)",
      bg: "linear-gradient(135deg, #eef2ff 0%, #e0e7ff 100%)",
      border: "rgba(99,102,241,0.2)",
    },
    {
      label: "Today",
      value: stats.today,
      change: stats.todayChange,
      icon: Eye,
      color: "hsl(170,72%,28%)",
      bg: "linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%)",
      border: "rgba(16,185,129,0.2)",
    },
    {
      label: "Last 7 Days",
      value: stats.week,
      change: stats.weekChange,
      icon: TrendingUp,
      color: "hsl(38,71%,42%)",
      bg: "linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)",
      border: "rgba(245,158,11,0.2)",
    },
    {
      label: "Last 30 Days",
      value: stats.month,
      change: stats.monthChange,
      icon: TrendingUp,
      color: "hsl(340,82%,52%)",
      bg: "linear-gradient(135deg, #fdf2f8 0%, #fce7f3 100%)",
      border: "rgba(236,72,153,0.2)",
    },
  ];

  const secondaryCards = [
    {
      label: "Active Now",
      value: stats.activeNow,
      icon: Activity,
      color: "#10b981",
      pulse: true,
    },
    {
      label: "Avg. Session",
      value: fmtDuration(stats.avgSession),
      icon: Clock,
      color: "#4f46e5",
    },
    {
      label: "Bounce Rate",
      value: `${stats.bounceRate.toFixed(1)}%`,
      icon: MousePointerClick,
      color: "#f59e0b",
    },
  ];

  const sortBy = (k: keyof Session) => {
    if (sortKey === k) setSortDir(sortDir === "asc" ? "desc" : "asc");
    else {
      setSortKey(k);
      setSortDir("desc");
    }
  };

  return (
    <AdminLayout>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-normal text-[hsl(222,68%,17%)]">Visitor Analytics</h1>
          <p className="text-sm text-neutral-500 mt-1">
            Real-time traffic insights · auto-refreshes every 30s ·{" "}
            <span className="text-neutral-700">
              updated {refreshedAt.toLocaleTimeString()}
            </span>
          </p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-4 py-2 border border-emerald-200">
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
          </span>
          <span className="text-sm font-semibold text-emerald-800">
            {stats.activeNow} active now
          </span>
        </div>
      </div>

      {/* Primary stat cards */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4 mb-6">
        {cards.map((c) => (
          <div
            key={c.label}
            className="rounded-2xl p-6 transition-all duration-300 hover:scale-[1.02]"
            style={{
              background: c.bg,
              border: `1px solid ${c.border}`,
              boxShadow: "0 4px 20px rgba(12,30,74,0.04)",
            }}
          >
            <div
              className="mb-4 inline-flex rounded-xl p-2.5 bg-white shadow-sm"
              style={{ border: `1px solid ${c.border}` }}
            >
              <c.icon className="h-5 w-5" style={{ color: c.color }} />
            </div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">{c.label}</p>
            <div className="mt-1 flex items-baseline gap-2">
              <p className="font-display text-2xl font-normal text-neutral-900">{c.value}</p>
              {c.change !== null && (
                <span
                  className={`inline-flex items-center gap-0.5 text-xs font-semibold ${
                    c.change >= 0 ? "text-emerald-600" : "text-rose-600"
                  }`}
                >
                  {c.change >= 0 ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}
                  {Math.abs(c.change).toFixed(1)}%
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Secondary cards */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-3 mb-8">
        {secondaryCards.map((c) => (
          <div
            key={c.label}
            className="rounded-2xl p-6 bg-white border border-neutral-200 shadow-sm flex items-center gap-4"
          >
            <div
              className="rounded-xl p-3"
              style={{ background: `${c.color}15`, color: c.color }}
            >
              <c.icon className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">{c.label}</p>
              <p className="font-display text-2xl font-normal text-neutral-900">{c.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Daily visitors area chart */}
      <div className="rounded-2xl bg-white border border-neutral-200 p-6 mb-8 shadow-sm">
        <h3 className="font-display text-lg text-neutral-900 mb-1">Daily Visitors</h3>
        <p className="text-xs text-neutral-500 mb-4">Unique visitors over the last 30 days</p>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={dailySeries}>
              <defs>
                <linearGradient id="visitorsFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#4f46e5" stopOpacity={0.4} />
                  <stop offset="100%" stopColor="#4f46e5" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="date" fontSize={11} stroke="#94a3b8" />
              <YAxis fontSize={11} stroke="#94a3b8" allowDecimals={false} />
              <Tooltip />
              <Area
                type="monotone"
                dataKey="visitors"
                stroke="#4f46e5"
                fill="url(#visitorsFill)"
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Two bar charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        <div className="rounded-2xl bg-white border border-neutral-200 p-6 shadow-sm">
          <h3 className="font-display text-lg text-neutral-900 mb-4">Top Pages</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topPages} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis type="number" fontSize={11} stroke="#94a3b8" allowDecimals={false} />
                <YAxis
                  type="category"
                  dataKey="page"
                  fontSize={11}
                  stroke="#94a3b8"
                  width={120}
                />
                <Tooltip />
                <Bar dataKey="views" fill="#0c142c" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="rounded-2xl bg-white border border-neutral-200 p-6 shadow-sm">
          <h3 className="font-display text-lg text-neutral-900 mb-4">Top Countries</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topCountries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="country" fontSize={11} stroke="#94a3b8" />
                <YAxis fontSize={11} stroke="#94a3b8" allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" fill="#c9922a" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Two donut charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        <div className="rounded-2xl bg-white border border-neutral-200 p-6 shadow-sm">
          <h3 className="font-display text-lg text-neutral-900 mb-4">Devices</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={deviceBreakdown}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={90}
                  paddingAngle={2}
                >
                  {deviceBreakdown.map((_, i) => (
                    <Cell key={i} fill={DEVICE_COLORS[i % DEVICE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="rounded-2xl bg-white border border-neutral-200 p-6 shadow-sm">
          <h3 className="font-display text-lg text-neutral-900 mb-4">Browsers</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={browserBreakdown}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={90}
                  paddingAngle={2}
                >
                  {browserBreakdown.map((_, i) => (
                    <Cell key={i} fill={BROWSER_COLORS[i % BROWSER_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Visitor log */}
      <div className="rounded-2xl bg-white border border-neutral-200 p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h3 className="font-display text-lg text-neutral-900">Visitor Log</h3>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <input
                type="text"
                placeholder="Search visitor, page, country..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="rounded-xl border border-neutral-200 pl-9 pr-3 py-2 text-sm focus:border-neutral-400 focus:outline-none min-w-[240px]"
              />
            </div>
            <select
              value={deviceFilter}
              onChange={(e) => setDeviceFilter(e.target.value)}
              className="rounded-xl border border-neutral-200 px-3 py-2 text-sm focus:border-neutral-400 focus:outline-none"
            >
              <option value="all">All devices</option>
              <option value="desktop">Desktop</option>
              <option value="mobile">Mobile</option>
              <option value="tablet">Tablet</option>
            </select>
            <button
              onClick={exportCsv}
              className="inline-flex items-center gap-2 rounded-xl bg-neutral-900 px-4 py-2 text-xs font-bold uppercase tracking-wider text-white hover:bg-neutral-800 transition"
            >
              <Download className="h-3.5 w-3.5" /> Export CSV
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] font-bold uppercase tracking-wider text-neutral-500 border-b border-neutral-200">
                {[
                  { k: "started_at", l: "Started" },
                  { k: "visitor_id", l: "Visitor" },
                  { k: "landing_page", l: "Landing" },
                  { k: "country", l: "Country" },
                  { k: "device_type", l: "Device" },
                  { k: "browser", l: "Browser" },
                  { k: "page_views", l: "Views" },
                  { k: "duration_seconds", l: "Duration" },
                ].map((h) => (
                  <th
                    key={h.k}
                    onClick={() => sortBy(h.k as keyof Session)}
                    className="py-3 px-2 cursor-pointer hover:text-neutral-900 whitespace-nowrap"
                  >
                    {h.l} {sortKey === h.k ? (sortDir === "asc" ? "▲" : "▼") : ""}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-neutral-500">
                    Loading...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-neutral-500">
                    No visitors yet.
                  </td>
                </tr>
              ) : (
                paginatedVisitors.map((s) => (
                  <tr key={s.id} className="border-b border-neutral-100 hover:bg-neutral-50">
                    <td className="py-2.5 px-2 text-neutral-700 whitespace-nowrap">
                      {new Date(s.started_at).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-2 font-mono text-[11px] text-neutral-500">
                      {s.visitor_id.slice(0, 8)}
                    </td>
                    <td className="py-2.5 px-2 text-neutral-700 max-w-[200px] truncate">
                      {s.landing_page || "—"}
                    </td>
                    <td className="py-2.5 px-2 text-neutral-700">{s.country || "—"}</td>
                    <td className="py-2.5 px-2 text-neutral-700 capitalize">{s.device_type || "—"}</td>
                    <td className="py-2.5 px-2 text-neutral-700">{s.browser || "—"}</td>
                    <td className="py-2.5 px-2 text-neutral-700">{s.page_views}</td>
                    <td className="py-2.5 px-2 text-neutral-700">{fmtDuration(s.duration_seconds)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination controls */}
        {!loading && filtered.length > 0 && (
          <div className="mt-6 flex flex-col items-center justify-between gap-4 border-t border-neutral-100 pt-4 sm:flex-row">
            {/* Left side: showing X to Y of Z */}
            <div className="text-xs text-neutral-500">
              Showing{" "}
              <span className="font-semibold text-neutral-800">
                {(currentPage - 1) * itemsPerPage + 1}
              </span>{" "}
              to{" "}
              <span className="font-semibold text-neutral-800">
                {Math.min(currentPage * itemsPerPage, filtered.length)}
              </span>{" "}
              of{" "}
              <span className="font-semibold text-neutral-800">{filtered.length}</span>{" "}
              visitors
            </div>

            {/* Middle: controls */}
            <div className="flex flex-wrap items-center gap-1.5">
              {/* First Page */}
              <button
                onClick={() => setCurrentPage(1)}
                disabled={currentPage === 1}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-200 bg-white text-neutral-500 transition hover:bg-neutral-50 disabled:pointer-events-none disabled:opacity-40"
                title="First Page"
              >
                <ChevronsLeft className="h-4 w-4" />
              </button>

              {/* Prev Page */}
              <button
                onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                disabled={currentPage === 1}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-200 bg-white text-neutral-500 transition hover:bg-neutral-50 disabled:pointer-events-none disabled:opacity-40"
                title="Previous Page"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              {/* Page numbers */}
              {getPageNumbers().map((p) => (
                <button
                  key={p}
                  onClick={() => setCurrentPage(p)}
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-lg text-xs font-semibold transition ${
                    currentPage === p
                      ? "bg-gradient-to-r from-[hsl(38,71%,47%)] to-[hsl(38,78%,56%)] text-white shadow-md shadow-yellow-600/10"
                      : "border border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-50"
                  }`}
                >
                  {p}
                </button>
              ))}

              {/* Next Page */}
              <button
                onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                disabled={currentPage === totalPages}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-200 bg-white text-neutral-500 transition hover:bg-neutral-50 disabled:pointer-events-none disabled:opacity-40"
                title="Next Page"
              >
                <ChevronRight className="h-4 w-4" />
              </button>

              {/* Last Page */}
              <button
                onClick={() => setCurrentPage(totalPages)}
                disabled={currentPage === totalPages}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-200 bg-white text-neutral-500 transition hover:bg-neutral-50 disabled:pointer-events-none disabled:opacity-40"
                title="Last Page"
              >
                <ChevronsRight className="h-4 w-4" />
              </button>
            </div>

            {/* Right side: Items per page selector */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-neutral-500">Rows per page:</span>
              <select
                value={itemsPerPage}
                onChange={(e) => {
                  setItemsPerPage(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="rounded-lg border border-neutral-200 bg-white px-2 py-1 text-xs text-neutral-700 focus:border-neutral-400 focus:outline-none"
              >
                {[10, 25, 50, 100].map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}