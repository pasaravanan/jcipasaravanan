import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { RefreshCw, Mic, Sparkles, ExternalLink, Upload, Plus, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import AdminLayout from "@/components/admin/AdminLayout";
import {
  igSupabase,
  invokeEdgeFunction,
  PROCESSING_STATUS_STYLES,
  formatShortDate,
  type ReelRecord,
} from "@/lib/instagramAutomation";

export default function ReelsPage() {
  const [reels, setReels] = useState<ReelRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [analyzingId, setAnalyzingId] = useState<string | null>(null);
  const [uploadingId, setUploadingId] = useState<string | null>(null);

  // Optional manual Reel entry for testing / fallback
  const [showAdd, setShowAdd] = useState(false);
  const [manualId, setManualId] = useState("");
  const [manualPermalink, setManualPermalink] = useState("");
  const [manualCaption, setManualCaption] = useState("");

  const load = async () => {
    setLoading(true);
    const { data, error } = await igSupabase
      .from("instagram_reels")
      .select("*")
      .order("published_at", { ascending: false, nullsFirst: false });
    if (error) toast.error(error.message);
    setReels(data || []);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const syncReels = async () => {
    try {
      setSyncing(true);
      const res = await invokeEdgeFunction<{ synced: number }>("ig-sync-reels", { limit: 20 });
      toast.success(`Synced ${res.synced} Instagram Reels.`);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Reel sync failed");
    } finally {
      setSyncing(false);
    }
  };

  const addManualReel = async () => {
    if (!manualId.trim()) {
      toast.error("Please enter an Instagram Media ID or unique reference.");
      return;
    }
    const { error } = await igSupabase.from("instagram_reels").insert({
      ig_media_id: manualId.trim(),
      permalink: manualPermalink.trim() || null,
      caption: manualCaption.trim() || null,
      media_accessible: false,
      processing_status: "PENDING",
      published_at: new Date().toISOString(),
    });
    if (error) toast.error(error.message);
    else {
      toast.success("Reel added. Upload its audio file to run AI analysis.");
      setManualId("");
      setManualPermalink("");
      setManualCaption("");
      setShowAdd(false);
      load();
    }
  };

  const uploadAudio = async (reel: ReelRecord, file: File) => {
    try {
      setUploadingId(reel.id);
      const ext = file.name.split(".").pop() || "mp3";
      const path = `${reel.id}/${Date.now()}.${ext}`;
      const { error: upErr } = await igSupabase.storage
        .from("reel-audio-fallback")
        .upload(path, file, { upsert: true });
      if (upErr) throw upErr;

      const { error: dbErr } = await igSupabase
        .from("instagram_reels")
        .update({ fallback_audio_path: path, media_accessible: true })
        .eq("id", reel.id);
      if (dbErr) throw dbErr;

      toast.success("Audio uploaded! Ready for Gemini audio-only analysis.");
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Audio upload failed");
    } finally {
      setUploadingId(null);
    }
  };

  const analyzeAudio = async (reelId: string) => {
    try {
      setAnalyzingId(reelId);
      const res = await invokeEdgeFunction<{ status: string; policy_name: string | null }>("analyze-reel", {
        reel_id: reelId,
      });
      toast.success(`Audio analyzed (${res.status})${res.policy_name ? `: ${res.policy_name}` : ""}`);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Analysis failed");
      load();
    } finally {
      setAnalyzingId(null);
    }
  };

  const toggleAutomation = async (reel: ReelRecord) => {
    if (!reel.automation_enabled && reel.processing_status !== "APPROVED") {
      toast.error("Please review and mark this Reel APPROVED in AI Video Analysis before enabling auto-DMs.");
      return;
    }
    const { error } = await igSupabase
      .from("instagram_reels")
      .update({ automation_enabled: !reel.automation_enabled })
      .eq("id", reel.id);
    if (error) toast.error(error.message);
    else {
      toast.success(!reel.automation_enabled ? "Automation enabled for this Reel" : "Automation paused");
      load();
    }
  };

  return (
    <AdminLayout>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-normal text-[hsl(222,68%,17%)]">Reel Management</h1>
          <p className="mt-1 text-sm text-neutral-500">
            Sync Reels from Instagram or upload audio directly (<code>.mp3</code>, <code>.m4a</code>, <code>.wav</code>, <code>.ogg</code>) for fast Tamil/English audio-only AI analysis.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setShowAdd((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-4 py-2 text-xs font-bold uppercase tracking-wider text-neutral-700 hover:bg-neutral-50"
          >
            <Plus className="h-3.5 w-3.5" /> Add Reel Manually
          </button>
          <button
            onClick={syncReels}
            disabled={syncing}
            className="inline-flex items-center gap-2 rounded-xl bg-[hsl(222,68%,17%)] px-4 py-2 text-xs font-bold uppercase tracking-wider text-white disabled:opacity-50 hover:opacity-90"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} /> Sync Reels
          </button>
        </div>
      </div>

      {showAdd && (
        <div className="mb-6 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm grid gap-3 md:grid-cols-3">
          <input value={manualId} onChange={(e) => setManualId(e.target.value)} placeholder="Instagram Media ID *" className="rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-sm" />
          <input value={manualPermalink} onChange={(e) => setManualPermalink(e.target.value)} placeholder="Reel URL (optional)" className="rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-sm" />
          <input value={manualCaption} onChange={(e) => setManualCaption(e.target.value)} placeholder="Caption / Title" className="rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-sm" />
          <button onClick={addManualReel} className="md:col-span-3 justify-self-end rounded-xl bg-amber-600 px-5 py-2 text-xs font-bold uppercase tracking-wider text-white hover:bg-amber-700">
            Save Reel
          </button>
        </div>
      )}

      {loading ? (
        <p className="py-12 text-center text-sm text-neutral-400">Loading Reels...</p>
      ) : reels.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-neutral-300 bg-white p-12 text-center">
          <Mic className="mx-auto mb-3 h-8 w-8 text-neutral-300" />
          <p className="text-sm font-medium text-neutral-700">No Instagram Reels synced yet</p>
          <p className="mt-1 text-xs text-neutral-500">Connect your Instagram account and click Sync Reels, or add a Reel manually to upload its audio.</p>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {reels.map((r) => {
            const badge = PROCESSING_STATUS_STYLES[r.processing_status] || PROCESSING_STATUS_STYLES.PENDING;
            return (
              <div key={r.id} className="flex flex-col rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between gap-2 mb-3">
                  <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${badge.className}`}>
                    {badge.label}
                  </span>
                  <span className="text-[11px] text-neutral-400">{formatShortDate(r.published_at)}</span>
                </div>

                <p className="text-sm font-medium text-neutral-900 line-clamp-2 min-h-[2.5rem]">
                  {r.caption || `Reel ${r.ig_media_id}`}
                </p>

                <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
                  <span className={`rounded-lg px-2 py-0.5 ${r.fallback_audio_path || r.media_accessible ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
                    {r.fallback_audio_path ? "Audio Uploaded" : r.media_accessible ? "API Audio Available" : "Audio Upload Needed"}
                  </span>
                  {r.detected_language && (
                    <span className="rounded-lg bg-indigo-50 px-2 py-0.5 text-indigo-700">{r.detected_language}</span>
                  )}
                </div>

                {r.last_error && (
                  <p className="mt-2 rounded-lg bg-red-50 p-2 text-[11px] text-red-700 line-clamp-2">{r.last_error}</p>
                )}

                <div className="mt-4 pt-3 border-t border-neutral-100 space-y-2">
                  <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-neutral-300 px-3 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-50">
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingId === r.id ? "Uploading..." : r.fallback_audio_path ? "Replace Audio (.mp3/.m4a)" : "Upload Audio (.mp3/.m4a)"}
                    <input
                      type="file"
                      accept="audio/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) uploadAudio(r, f);
                      }}
                    />
                  </label>

                  <div className="flex gap-2">
                    <button
                      onClick={() => analyzeAudio(r.id)}
                      disabled={analyzingId === r.id}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[hsl(222,68%,17%)] px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-white disabled:opacity-50 hover:opacity-90"
                    >
                      <Sparkles className={`h-3.5 w-3.5 ${analyzingId === r.id ? "animate-pulse" : ""}`} />
                      {analyzingId === r.id ? "Analyzing..." : "Analyze Audio"}
                    </button>
                    <Link
                      to={`/admin/instagram-automation/analysis?reel=${r.id}`}
                      className="inline-flex items-center justify-center rounded-xl border border-neutral-200 px-3 py-2 text-[11px] font-bold uppercase text-neutral-700 hover:bg-neutral-50"
                    >
                      Review
                    </Link>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <button
                      onClick={() => toggleAutomation(r)}
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                        r.automation_enabled ? "text-emerald-700" : "text-neutral-500"
                      }`}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      {r.automation_enabled ? "Auto-DM Active" : "Auto-DM Paused"}
                    </button>
                    {r.permalink && (
                      <a href={r.permalink} target="_blank" rel="noreferrer" className="text-xs text-amber-700 hover:underline inline-flex items-center gap-1">
                        Open <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </AdminLayout>
  );
}
