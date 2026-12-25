import { useEffect, useState } from "react";
import { Instagram, CheckCircle2, RefreshCw, Unplug, Webhook, ShieldCheck, Copy, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import AdminLayout from "@/components/admin/AdminLayout";
import { invokeEdgeFunction, formatShortDate, igSupabase } from "@/lib/instagramAutomation";

interface AccountStatus {
  id: string;
  ig_user_id: string;
  ig_username: string | null;
  account_name: string | null;
  page_id: string | null;
  page_name: string | null;
  token_expires_at: string | null;
  webhook_subscribed: boolean;
  status: string;
  last_synced_at: string | null;
  last_error: string | null;
}

export default function AccountPage() {
  const [account, setAccount] = useState<AccountStatus | null>(null);
  const [oauthConfigured, setOauthConfigured] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState("");
  const [redirectUri, setRedirectUri] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  // Secure server-side manual token fallback form
  const [igUserId, setIgUserId] = useState("");
  const [igUsername, setIgUsername] = useState("");
  const [pageId, setPageId] = useState("");
  const [accessToken, setAccessToken] = useState("");

  const loadStatus = async () => {
    setLoading(true);
    try {
      const res = await invokeEdgeFunction<{
        account: AccountStatus | null;
        oauth_configured: boolean;
        webhook_url: string;
        redirect_uri: string;
      }>("ig-oauth", { action: "get-status" });
      setAccount(res.account);
      setOauthConfigured(res.oauth_configured);
      setWebhookUrl(res.webhook_url);
      setRedirectUri(res.redirect_uri);
    } catch {
      // Fallback: read masked metadata directly from admin-only view if ig-oauth isn't deployed yet
      const { data: safeRow } = await igSupabase
        .from("instagram_accounts_safe")
        .select("*")
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      setAccount(safeRow || null);
      setWebhookUrl("https://wgxuligmeqhfamkxkaiu.supabase.co/functions/v1/ig-webhook");
      setRedirectUri("https://wgxuligmeqhfamkxkaiu.supabase.co/functions/v1/ig-oauth");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStatus();
  }, []);

  const connectOAuth = async () => {
    try {
      setBusy(true);
      const res = await invokeEdgeFunction<{ auth_url: string }>("ig-oauth", { action: "get-auth-url" });
      window.location.href = res.auth_url;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "OAuth start failed");
    } finally {
      setBusy(false);
    }
  };

  const saveManual = async () => {
    if (!igUserId.trim() || !accessToken.trim()) {
      toast.error("Instagram Business Account ID and Access Token are required.");
      return;
    }
    try {
      setBusy(true);
      await invokeEdgeFunction("ig-oauth", {
        action: "save-manual-token",
        ig_user_id: igUserId.trim(),
        ig_username: igUsername.trim() || undefined,
        page_id: pageId.trim() || undefined,
        access_token: accessToken.trim(),
      });
      toast.success("Account token stored securely on the server.");
      setAccessToken("");
      loadStatus();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save token");
    } finally {
      setBusy(false);
    }
  };

  const refreshToken = async () => {
    try {
      setBusy(true);
      await invokeEdgeFunction("ig-oauth", { action: "refresh-token" });
      toast.success("Access token refreshed.");
      loadStatus();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Refresh failed");
    } finally {
      setBusy(false);
    }
  };

  const subscribeWebhooks = async () => {
    try {
      setBusy(true);
      await invokeEdgeFunction("ig-oauth", { action: "subscribe-webhooks" });
      toast.success("Subscribed to Meta webhooks.");
      loadStatus();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Webhook subscription failed");
    } finally {
      setBusy(false);
    }
  };

  const disconnect = async () => {
    try {
      setBusy(true);
      await invokeEdgeFunction("ig-oauth", { action: "disconnect" });
      toast.success("Instagram account disconnected.");
      loadStatus();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Disconnect failed");
    } finally {
      setBusy(false);
    }
  };

  const copyText = (val: string) => {
    navigator.clipboard.writeText(val);
    toast.success("Copied to clipboard");
  };

  return (
    <AdminLayout>
      <div className="mb-8">
        <h1 className="font-display text-3xl font-normal text-[hsl(222,68%,17%)]">Connected Instagram Account</h1>
        <p className="mt-1 text-sm text-neutral-500">
          Connect your Instagram Professional Account via official Meta OAuth. Access tokens are stored strictly server-side in Supabase (never readable from the browser).
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Status Card */}
        <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-pink-50 p-2.5 text-pink-600">
                <Instagram className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-lg text-neutral-900">Account Status</h2>
                <p className="text-xs text-neutral-500">{loading ? "Checking..." : account ? `@${account.ig_username || account.ig_user_id}` : "Not connected"}</p>
              </div>
            </div>
            {account?.status === "connected" && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 border border-emerald-200">
                <CheckCircle2 className="h-3.5 w-3.5" /> Connected
              </span>
            )}
          </div>

          {account ? (
            <div className="space-y-2 rounded-xl bg-neutral-50 p-4 text-xs border border-neutral-100">
              <div className="flex justify-between"><span className="text-neutral-500">IG User ID:</span><span className="font-mono font-medium">{account.ig_user_id}</span></div>
              <div className="flex justify-between"><span className="text-neutral-500">Facebook Page:</span><span>{account.page_name || account.page_id || "—"}</span></div>
              <div className="flex justify-between"><span className="text-neutral-500">Token Expires:</span><span>{formatShortDate(account.token_expires_at)}</span></div>
              <div className="flex justify-between"><span className="text-neutral-500">Webhooks Subscribed:</span><span className={account.webhook_subscribed ? "text-emerald-700 font-semibold" : "text-amber-700"}>{account.webhook_subscribed ? "Yes" : "No"}</span></div>
              <div className="flex justify-between"><span className="text-neutral-500">Last Reel Sync:</span><span>{formatShortDate(account.last_synced_at)}</span></div>
              {account.last_error && <p className="mt-2 rounded-lg bg-red-50 p-2 text-red-700">{account.last_error}</p>}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-neutral-200 p-6 text-center text-xs text-neutral-500">
              No Instagram Professional Account connected yet.
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              onClick={connectOAuth}
              disabled={busy || !oauthConfigured}
              className="inline-flex items-center gap-2 rounded-xl bg-[hsl(222,68%,17%)] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white disabled:opacity-50 hover:opacity-90 transition"
            >
              <Instagram className="h-4 w-4" /> Connect with Meta OAuth
            </button>
            {account?.status === "connected" && (
              <>
                <button
                  onClick={refreshToken}
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 px-3.5 py-2.5 text-xs font-bold uppercase tracking-wider text-neutral-700 hover:bg-neutral-50"
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Refresh Token
                </button>
                <button
                  onClick={subscribeWebhooks}
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-bold uppercase tracking-wider text-amber-800 hover:bg-amber-100"
                >
                  <Webhook className="h-3.5 w-3.5" /> Subscribe Webhooks
                </button>
                <button
                  onClick={disconnect}
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 px-3.5 py-2.5 text-xs font-bold uppercase tracking-wider text-red-600 hover:bg-red-50"
                >
                  <Unplug className="h-3.5 w-3.5" /> Disconnect
                </button>
              </>
            )}
          </div>

          {!oauthConfigured && (
            <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-3">
              To enable one-click OAuth, set <code>META_APP_ID</code>, <code>META_APP_SECRET</code>, and <code>META_WEBHOOK_VERIFY_TOKEN</code> in Supabase Edge Function Secrets.
            </p>
          )}
        </div>

        {/* Manual secure server-side connection */}
        <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-600" />
            <h2 className="font-display text-lg text-neutral-900">Secure Server-Side Token Setup</h2>
          </div>
          <p className="text-xs text-neutral-500">
            Alternatively, paste a Meta Graph API token here. It is sent directly to the <code>ig-oauth</code> Edge Function and saved in the locked-down <code>instagram_accounts</code> table.
          </p>
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Instagram Business Account ID *</label>
              <input value={igUserId} onChange={(e) => setIgUserId(e.target.value)} placeholder="e.g. 17841407725296017" className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-sm outline-none focus:border-amber-600 focus:bg-white" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Username</label>
                <input value={igUsername} onChange={(e) => setIgUsername(e.target.value)} placeholder="pasaravananlic" className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-sm outline-none focus:border-amber-600 focus:bg-white" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Facebook Page ID</label>
                <input value={pageId} onChange={(e) => setPageId(e.target.value)} placeholder="Optional for webhooks" className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-sm outline-none focus:border-amber-600 focus:bg-white" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Meta Access Token *</label>
              <input type="password" value={accessToken} onChange={(e) => setAccessToken(e.target.value)} placeholder="Paste token (never stored in browser)" className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-sm outline-none focus:border-amber-600 focus:bg-white" />
            </div>
            <button
              onClick={saveManual}
              disabled={busy}
              className="w-full rounded-xl bg-[hsl(222,68%,17%)] py-2.5 text-xs font-bold uppercase tracking-wider text-white disabled:opacity-50 hover:opacity-90 transition"
            >
              Save Token Securely
            </button>
          </div>
        </div>
      </div>

      {/* Meta Developer App URLs & Checklist */}
      <div className="mt-6 rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg text-[hsl(222,68%,17%)]">Meta Developer App Configuration</h2>
          <a href="https://developers.facebook.com" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 hover:underline">
            Open Meta Console <ExternalLink className="h-3 w-3" />
          </a>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-xl border border-neutral-100 bg-neutral-50 p-3">
            <p className="text-[11px] font-bold uppercase text-neutral-500">OAuth Redirect URI</p>
            <div className="mt-1 flex items-center justify-between gap-2">
              <code className="truncate text-xs text-neutral-800">{redirectUri || "https://wgxuligmeqhfamkxkaiu.supabase.co/functions/v1/ig-oauth"}</code>
              <button onClick={() => copyText(redirectUri)} className="rounded p-1 hover:bg-neutral-200"><Copy className="h-3.5 w-3.5" /></button>
            </div>
          </div>
          <div className="rounded-xl border border-neutral-100 bg-neutral-50 p-3">
            <p className="text-[11px] font-bold uppercase text-neutral-500">Webhook Callback URL</p>
            <div className="mt-1 flex items-center justify-between gap-2">
              <code className="truncate text-xs text-neutral-800">{webhookUrl || "https://wgxuligmeqhfamkxkaiu.supabase.co/functions/v1/ig-webhook"}</code>
              <button onClick={() => copyText(webhookUrl)} className="rounded p-1 hover:bg-neutral-200"><Copy className="h-3.5 w-3.5" /></button>
            </div>
          </div>
        </div>
        <p className="text-xs text-neutral-600 leading-relaxed">
          Required permissions: <code>instagram_basic</code>, <code>instagram_manage_comments</code>, <code>instagram_manage_messages</code>, <code>pages_show_list</code>, <code>pages_read_engagement</code>, <code>pages_manage_metadata</code>. Subscribe to webhook fields: <strong>comments</strong> and <strong>messages</strong>.
        </p>
      </div>
    </AdminLayout>
  );
}
