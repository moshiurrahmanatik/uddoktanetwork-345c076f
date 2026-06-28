import { createFileRoute, useParams } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  Camera, Image as ImageIcon, Loader2, CheckCircle2, AlertTriangle,
  Upload, Crop, RefreshCw, Check, X, ShieldAlert,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { autoScanFile, STAGE_LABEL, type ScanStage } from "@/lib/doc-scan";
import { ImageEditor } from "@/components/nid/ImageEditor";

export const Route = createFileRoute("/m/upload/$token")({
  head: () => ({ meta: [{ title: "ফোন থেকে আপলোড" }] }),
  component: MobileUpload,
});

function MobileUpload() {
  const { token } = useParams({ from: "/m/upload/$token" });
  const [state, setState] = useState<"loading" | "ready" | "expired" | "done" | "error">("loading");
  const [purpose, setPurpose] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [permMsg, setPermMsg] = useState<string>("");
  const [uploading, setUploading] = useState(false);
  const [upProgress, setUpProgress] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string>("");

  // Auto-scan progress
  const [scanStage, setScanStage] = useState<ScanStage | null>(null);
  const [scanPct, setScanPct] = useState(0);

  // Pending file after scan, awaiting confirm / edit
  const [pending, setPending] = useState<File | null>(null);
  const [pendingUrl, setPendingUrl] = useState<string>("");
  const [editing, setEditing] = useState(false);

  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  // Defensive fullscreen fallback: even if AppLayout's fullscreen bypass
  // misses on some browser, mark <body> so any leaked header/footer/sidebar
  // chrome is hidden (or auto-minimized) and content never gets clipped.
  useEffect(() => {
    const body = document.body;
    const html = document.documentElement;
    body.classList.add("fullscreen-upload");
    const prevOverflow = body.style.overflow;
    body.style.overflow = "hidden";
    html.style.overflow = "hidden";
    return () => {
      body.classList.remove("fullscreen-upload");
      body.style.overflow = prevOverflow;
      html.style.overflow = "";
    };
  }, []);

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase.rpc("get_upload_session", { p_id: token });
      const row = Array.isArray(data) ? data[0] : data;
      if (error || !row) { setState("error"); setErrorMsg("সেশন খুঁজে পাওয়া যায়নি বা মেয়াদ শেষ"); return; }
      if (new Date(row.expires_at).getTime() < Date.now()) { setState("expired"); return; }
      setPurpose(row.purpose);
      if (row.status === "uploaded") setState("done"); else setState("ready");
    })();
  }, [token]);

  useEffect(() => {
    return () => {
      if (pendingUrl) URL.revokeObjectURL(pendingUrl);
    };
  }, [pendingUrl]);

  const setPendingFile = (f: File) => {
    if (pendingUrl) URL.revokeObjectURL(pendingUrl);
    setPending(f);
    setPendingUrl(URL.createObjectURL(f));
  };

  const runScan = async (file: File) => {
    if (!file.type.startsWith("image/")) { setErrorMsg("শুধু ছবি আপলোড করা যাবে"); return; }
    if (file.size > 10 * 1024 * 1024) { setErrorMsg("ছবি ১০MB এর কম হতে হবে"); return; }
    setErrorMsg("");
    setScanStage("loading");
    setScanPct(0);
    try {
      const out = await autoScanFile(file, (stage, pct) => {
        setScanStage(stage);
        if (typeof pct === "number") setScanPct(pct);
      });
      setPendingFile(out);
    } catch {
      // Fallback: use original if scan fails
      setPendingFile(file);
    } finally {
      setScanStage(null);
      setScanPct(0);
    }
  };

  const upload = async (file: File) => {
    setUploading(true);
    setUpProgress(20);
    const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
    const path = `${token}/${Date.now()}.${ext}`;
    const { error: upErr } = await supabase.storage
      .from("mobile-uploads")
      .upload(path, file, { contentType: file.type, upsert: true });
    if (upErr) { setUploading(false); setErrorMsg(upErr.message); return; }
    setUpProgress(70);
    const { data: ok, error: updErr } = await supabase
      .rpc("submit_upload_session", { p_id: token, p_file_path: path });
    if (updErr || !ok) { setUploading(false); setErrorMsg(updErr?.message ?? "আপডেট ব্যর্থ"); return; }
    setUpProgress(100);
    setPreviewUrl(pendingUrl);
    setPending(null);
    setPendingUrl("");
    setUploading(false);
    setState("done");
  };

  const requestCamera = async () => {
    setPermMsg("");
    // Permission preflight where supported
    try {
      // @ts-ignore - 'camera' may not be in PermissionName union
      const status = await navigator.permissions?.query?.({ name: "camera" as PermissionName });
      if (status?.state === "denied") {
        setPermMsg("ক্যামেরা ব্লক করা আছে। ব্রাউজার Settings → Site settings → Camera থেকে অনুমতি দিন।");
        return;
      }
    } catch { /* not supported — fall through */ }
    cameraRef.current?.click();
  };

  const purposeLabel: Record<string, string> = {
    nid: "এনআইডি ছবি",
    payment_proof: "পেমেন্ট স্ক্রিনশট",
    application: "আবেদনের ছবি",
    vgf_nid: "সুবিধাভোগীর এনআইডি",
  };

  return (
    <div
      className="fixed inset-0 vv-scroll-y bg-gradient-to-b from-primary/5 to-background"
      style={{
        // Progressive fallbacks: dvh → svh → visual viewport → innerHeight
        height: "100dvh",
        // @ts-expect-error - CSS custom prop overrides via inline style
        ["--_h" as any]: "var(--visual-viewport-height, 100svh)",
        minHeight: "var(--visual-viewport-height, 100svh)",
        maxHeight: "var(--visual-viewport-height, 100dvh)",
        paddingTop: "max(0.75rem, env(safe-area-inset-top, 0px))",
        paddingBottom: "max(1rem, env(safe-area-inset-bottom, 0px))",
        paddingLeft: "max(0.75rem, env(safe-area-inset-left, 0px))",
        paddingRight: "max(0.75rem, env(safe-area-inset-right, 0px))",
        overscrollBehavior: "contain",
        WebkitOverflowScrolling: "touch",
      }}
    >
      <div className="mx-auto w-full max-w-md">
        <div className="mb-3 text-center sm:mb-4">
          <div className="mx-auto mb-2 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-primary text-primary-foreground sm:h-12 sm:w-12"><Upload className="h-5 w-5 sm:h-6 sm:w-6" /></div>
          <h1 className="text-base font-bold sm:text-lg">ফোন থেকে আপলোড</h1>
          <div className="text-[11px] text-muted-foreground sm:text-xs">{purposeLabel[purpose] ?? purpose ?? "—"}</div>
        </div>

        {state === "loading" && (
          <div className="rounded-2xl border border-border bg-card p-8 text-center">
            <Loader2 className="mx-auto h-6 w-6 animate-spin text-primary" />
          </div>
        )}

        {state === "expired" && (
          <div className="rounded-2xl border border-destructive/40 bg-destructive/5 p-6 text-center">
            <AlertTriangle className="mx-auto h-8 w-8 text-destructive" />
            <div className="mt-2 text-sm font-semibold">QR এর মেয়াদ শেষ</div>
            <div className="text-xs text-muted-foreground">কম্পিউটারে নতুন QR তৈরি করুন</div>
          </div>
        )}

        {state === "error" && (
          <div className="rounded-2xl border border-destructive/40 bg-destructive/5 p-6 text-center">
            <AlertTriangle className="mx-auto h-8 w-8 text-destructive" />
            <div className="mt-2 text-sm font-semibold">{errorMsg || "ত্রুটি"}</div>
          </div>
        )}

        {state === "done" && (
          <div className="rounded-2xl border border-success/40 bg-success/5 p-6 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-success" />
            <div className="mt-2 text-base font-bold text-success">আপলোড সম্পন্ন!</div>
            <div className="mt-1 text-xs text-muted-foreground">কম্পিউটারে চলে গেছে।</div>
            {previewUrl && <img src={previewUrl} alt="" className="mt-3 mx-auto max-h-60 w-full rounded-lg border border-border object-contain" />}
            <button
              onClick={() => { setPreviewUrl(""); setUpProgress(0); setErrorMsg(""); setState("ready"); }}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-4 py-2 text-sm font-semibold hover:bg-muted"
            >
              <Camera className="h-4 w-4" /> অন্য ছবি আপলোড করুন
            </button>
          </div>
        )}

        {state === "ready" && (
          <div className="space-y-3">
            <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden"
              onChange={(e) => e.target.files?.[0] && runScan(e.target.files[0])} />
            <input ref={galleryRef} type="file" accept="image/*" className="hidden"
              onChange={(e) => e.target.files?.[0] && runScan(e.target.files[0])} />

            {/* Action buttons */}
            {!pending && !scanStage && (
              <>
                <button disabled={uploading} onClick={requestCamera}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary px-4 py-4 text-base font-semibold text-primary-foreground disabled:opacity-50">
                  <Camera className="h-5 w-5" /> ক্যামেরায় ছবি তুলুন
                </button>
                <button disabled={uploading} onClick={() => galleryRef.current?.click()}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl border border-border bg-card px-4 py-4 text-base font-semibold text-foreground disabled:opacity-50">
                  <ImageIcon className="h-5 w-5" /> গ্যালারি থেকে নির্বাচন
                </button>
              </>
            )}

            {/* Permission help */}
            {permMsg && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/5 p-3 text-xs">
                <div className="flex items-start gap-2">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <div className="flex-1">
                    <div className="font-semibold text-amber-700">ক্যামেরা অনুমতি প্রয়োজন</div>
                    <div className="mt-0.5 leading-relaxed text-muted-foreground">{permMsg}</div>
                    <button
                      onClick={requestCamera}
                      className="mt-2 inline-flex items-center gap-1 rounded-md border border-amber-500/50 px-2 py-1 text-[11px] font-semibold text-amber-700"
                    >
                      <RefreshCw className="h-3 w-3" /> আবার চেষ্টা করুন
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Step-by-step scan progress */}
            {scanStage && (
              <div className="rounded-2xl border border-border bg-card p-4">
                <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                  {STAGE_LABEL[scanStage]}
                </div>
                <div className="h-1.5 overflow-hidden rounded bg-muted">
                  <div className="h-full bg-primary transition-all" style={{ width: `${scanPct}%` }} />
                </div>
                <ol className="mt-3 space-y-1 text-[11px]">
                  {(["loading", "reading", "detecting", "cropping", "enhancing"] as ScanStage[]).map((s) => {
                    const order = ["loading", "reading", "detecting", "cropping", "enhancing"];
                    const cur = order.indexOf(scanStage);
                    const idx = order.indexOf(s);
                    const done = idx < cur;
                    const active = idx === cur;
                    return (
                      <li key={s} className={`flex items-center gap-2 ${done ? "text-success" : active ? "text-foreground font-semibold" : "text-muted-foreground"}`}>
                        {done ? <CheckCircle2 className="h-3 w-3" /> : active ? <Loader2 className="h-3 w-3 animate-spin" /> : <span className="h-3 w-3 rounded-full border border-muted-foreground/40" />}
                        {STAGE_LABEL[s]}
                      </li>
                    );
                  })}
                </ol>
              </div>
            )}

            {/* Pending preview with edit/confirm */}
            {pending && pendingUrl && !scanStage && !uploading && (
              <div className="rounded-2xl border border-border bg-card p-2 sm:p-3">
                <img src={pendingUrl} alt="preview" className="mx-auto max-h-[45svh] w-full rounded-lg border border-border object-contain sm:max-h-[55vh]" />
                <div className="mt-3 grid grid-cols-3 gap-1.5 sm:gap-2">
                  <button onClick={() => setEditing(true)}
                    className="inline-flex min-w-0 items-center justify-center gap-1 rounded-lg border border-border bg-background px-1 py-2.5 text-xs font-semibold hover:bg-muted">
                    <Crop className="h-3.5 w-3.5 shrink-0" /> <span className="truncate">এডিট</span>
                  </button>
                  <button onClick={() => { setPending(null); URL.revokeObjectURL(pendingUrl); setPendingUrl(""); }}
                    className="inline-flex min-w-0 items-center justify-center gap-1 rounded-lg border border-border bg-background px-1 py-2.5 text-xs font-semibold hover:bg-muted">
                    <X className="h-3.5 w-3.5 shrink-0" /> <span className="truncate">বাতিল</span>
                  </button>
                  <button onClick={() => upload(pending)}
                    className="inline-flex min-w-0 items-center justify-center gap-1 rounded-lg bg-primary px-1 py-2.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90">
                    <Check className="h-3.5 w-3.5 shrink-0" /> <span className="truncate">আপলোড</span>
                  </button>
                </div>
              </div>
            )}

            {uploading && (
              <div className="rounded-xl border border-border bg-card p-3">
                <div className="mb-1 flex items-center gap-2 text-sm"><Loader2 className="h-4 w-4 animate-spin text-primary" /> আপলোড হচ্ছে...</div>
                <div className="h-1.5 overflow-hidden rounded bg-muted">
                  <div className="h-full bg-primary transition-all" style={{ width: `${upProgress}%` }} />
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{errorMsg}</div>
            )}
          </div>
        )}

        <div className="mt-6 text-center text-[11px] text-muted-foreground">নিরাপদ • ২০ মিনিট মেয়াদ • সর্বোচ্চ ১০MB</div>
      </div>

      {editing && pending && (
        <ImageEditor
          file={pending}
          onCancel={() => setEditing(false)}
          onSave={(f) => { setPendingFile(f); setEditing(false); }}
        />
      )}
    </div>
  );
}
