import { createFileRoute, useParams } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Camera, Image as ImageIcon, Loader2, CheckCircle2, AlertTriangle, Upload } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/m/upload/$token")({
  head: () => ({ meta: [{ title: "ফোন থেকে আপলোড" }] }),
  component: MobileUpload,
});

function MobileUpload() {
  const { token } = useParams({ from: "/m/upload/$token" });
  const [state, setState] = useState<"loading" | "ready" | "expired" | "done" | "error">("loading");
  const [purpose, setPurpose] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string>("");
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase
        .from("upload_sessions")
        .select("id,purpose,status,expires_at")
        .eq("id", token).maybeSingle();
      if (error || !data) { setState("error"); setErrorMsg("সেশন খুঁজে পাওয়া যায়নি"); return; }
      if (new Date(data.expires_at).getTime() < Date.now()) { setState("expired"); return; }
      setPurpose(data.purpose);
      if (data.status === "uploaded") setState("done"); else setState("ready");
    })();
  }, [token]);

  const handleFile = async (file: File) => {
    if (!file.type.startsWith("image/")) { setErrorMsg("শুধু ছবি আপলোড করা যাবে"); return; }
    if (file.size > 10 * 1024 * 1024) { setErrorMsg("ছবি ১০MB এর কম হতে হবে"); return; }
    setErrorMsg("");
    setUploading(true);
    setProgress(20);

    const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
    const path = `${token}/${Date.now()}.${ext}`;

    const { error: upErr } = await supabase.storage
      .from("mobile-uploads")
      .upload(path, file, { contentType: file.type, upsert: true });
    if (upErr) { setUploading(false); setErrorMsg(upErr.message); return; }
    setProgress(70);

    const { data: pub } = supabase.storage.from("mobile-uploads").getPublicUrl(path);
    const fileUrl = pub.publicUrl;

    const { error: updErr } = await supabase
      .from("upload_sessions")
      .update({ status: "uploaded", file_path: path, file_url: fileUrl })
      .eq("id", token);
    if (updErr) { setUploading(false); setErrorMsg(updErr.message); return; }

    setProgress(100);
    setPreviewUrl(fileUrl);
    setUploading(false);
    setState("done");
  };

  const purposeLabel: Record<string, string> = {
    nid: "এনআইডি ছবি",
    payment_proof: "পেমেন্ট স্ক্রিনশট",
    application: "আবেদনের ছবি",
    vgf_nid: "সুবিধাভোগীর এনআইডি",
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-primary/5 to-background p-4">
      <div className="mx-auto max-w-md">
        <div className="mb-4 text-center">
          <div className="mx-auto mb-2 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground"><Upload className="h-6 w-6" /></div>
          <h1 className="text-lg font-bold">ফোন থেকে আপলোড</h1>
          <div className="text-xs text-muted-foreground">{purposeLabel[purpose] ?? purpose ?? "—"}</div>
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
            {previewUrl && <img src={previewUrl} alt="" className="mt-3 mx-auto max-h-60 rounded-lg border border-border" />}
            <button
              onClick={() => { setPreviewUrl(""); setProgress(0); setErrorMsg(""); setState("ready"); }}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-4 py-2 text-sm font-semibold hover:bg-muted"
            >
              <Camera className="h-4 w-4" /> অন্য ছবি আপলোড করুন
            </button>
          </div>
        )}

        {state === "ready" && (
          <div className="space-y-3">
            <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden"
              onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])} />
            <input ref={galleryRef} type="file" accept="image/*" className="hidden"
              onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])} />

            <button disabled={uploading} onClick={() => cameraRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary px-4 py-4 text-base font-semibold text-primary-foreground disabled:opacity-50">
              <Camera className="h-5 w-5" /> ক্যামেরায় ছবি তুলুন
            </button>
            <button disabled={uploading} onClick={() => galleryRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-border bg-card px-4 py-4 text-base font-semibold text-foreground disabled:opacity-50">
              <ImageIcon className="h-5 w-5" /> গ্যালারি থেকে নির্বাচন
            </button>

            {uploading && (
              <div className="rounded-xl border border-border bg-card p-3">
                <div className="mb-1 flex items-center gap-2 text-sm"><Loader2 className="h-4 w-4 animate-spin text-primary" /> আপলোড হচ্ছে...</div>
                <div className="h-1.5 overflow-hidden rounded bg-muted">
                  <div className="h-full bg-primary transition-all" style={{ width: `${progress}%` }} />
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
    </div>
  );
}
