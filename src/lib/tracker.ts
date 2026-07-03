// Lightweight visitor tracker — talks to the `track-visit` edge function.
const FN_URL = `https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.supabase.co/functions/v1/track-visit`;

const VISITOR_KEY = "lv_visitor_id";
const SESSION_KEY = "lv_session_id";

function uuid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

function getVisitorId(): string {
  let v = localStorage.getItem(VISITOR_KEY);
  if (!v) {
    v = uuid();
    localStorage.setItem(VISITOR_KEY, v);
  }
  return v;
}

function getSessionId(): string {
  let s = sessionStorage.getItem(SESSION_KEY);
  if (!s) {
    s = uuid();
    sessionStorage.setItem(SESSION_KEY, s);
  }
  return s;
}

function detectClient() {
  const ua = navigator.userAgent;
  const isTablet = /iPad|Tablet/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua));
  const isMobile = /Mobi|iPhone|Android.*Mobile/i.test(ua);
  const device_type = isTablet ? "tablet" : isMobile ? "mobile" : "desktop";

  let browser = "Other";
  if (/Edg\//i.test(ua)) browser = "Edge";
  else if (/OPR\/|Opera/i.test(ua)) browser = "Opera";
  else if (/Chrome\//i.test(ua) && !/Edg\/|OPR\//i.test(ua)) browser = "Chrome";
  else if (/Firefox\//i.test(ua)) browser = "Firefox";
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = "Safari";

  let os = "Other";
  if (/Windows/i.test(ua)) os = "Windows";
  else if (/Mac OS X/i.test(ua) && !/Mobile/i.test(ua)) os = "macOS";
  else if (/Android/i.test(ua)) os = "Android";
  else if (/iPhone|iPad|iPod/i.test(ua)) os = "iOS";
  else if (/Linux/i.test(ua)) os = "Linux";

  return { device_type, browser, os };
}

let startedAt = Date.now();
let lastPath = "";
let heartbeatTimer: number | null = null;

function post(payload: Record<string, unknown>, useBeacon = false) {
  const body = JSON.stringify(payload);
  try {
    if (useBeacon && "sendBeacon" in navigator) {
      const blob = new Blob([body], { type: "application/json" });
      navigator.sendBeacon(FN_URL, blob);
      return;
    }
    fetch(FN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
    }).catch(() => {});
  } catch {
    /* silent */
  }
}

function seconds() {
  return Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
}

export function trackPageview(pathname: string) {
  if (pathname.startsWith("/admin")) return;
  if (pathname === lastPath) return;
  lastPath = pathname;

  const client = detectClient();
  post({
    event: "pageview",
    visitor_id: getVisitorId(),
    session_id: getSessionId(),
    page_path: pathname,
    page_url: window.location.href,
    referrer: document.referrer || null,
    duration_seconds: seconds(),
    ...client,
  });
}

export function startTracker() {
  if (typeof window === "undefined") return;

  // Heartbeat every 30s
  const beat = () => {
    if (document.visibilityState !== "visible") return;
    if (window.location.pathname.startsWith("/admin")) return;
    post({
      event: "heartbeat",
      visitor_id: getVisitorId(),
      session_id: getSessionId(),
      duration_seconds: seconds(),
      ...detectClient(),
    });
  };
  if (heartbeatTimer) window.clearInterval(heartbeatTimer);
  heartbeatTimer = window.setInterval(beat, 30_000);

  const end = () => {
    if (window.location.pathname.startsWith("/admin")) return;
    post(
      {
        event: "end",
        visitor_id: getVisitorId(),
        session_id: getSessionId(),
        duration_seconds: seconds(),
        ...detectClient(),
      },
      true,
    );
  };
  window.addEventListener("pagehide", end);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") end();
  });
}