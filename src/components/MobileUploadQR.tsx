import { useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Loader2, Smartphone, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

/** Desktop side: creates an upload session, shows QR, polls until the phone uploads (no phone login needed). */
export function MobileUploadQR({ onClose, onFile }: { onClose: () => void; onFile: (f: File) => void }) {
  const cb = useRef(onFile); cb.current = onFile;
  const [url, setUrl] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    let stop = false;
    let timer: number | undefined;
    (async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) { setErr("আগে লগইন করুন"); return; }
      const { data, error } = await supabase.from("upload_sessions")
        .insert({ user_id: auth.user.id, purpose: "application" }).select("id").single();
      if (error || !data) { setErr("QR তৈরি ব্যর্থ, আবার চেষ্টা করুন"); return; }
      const id = data.id as string;
      setUrl(`${window.location.origin}/m/upload/${id}`);
      const tick = async () => {
        if (stop) return;
        const { data: row } = await supabase.from("upload_sessions")
          .select("status,file_path").eq("id", id).maybeSingle();
        if (row?.status === "uploaded" && row.file_path) {
          const { data: blob } = await supabase.storage.from("mobile-uploads").download(row.file_path);
          if (blob && !stop) { cb.current(new File([blob], "mobile.jpg", { type: blob.type || "image/jpeg" })); return; }
        }
        timer = window.setTimeout(tick, 2000);
      };
      tick();
    })();
    return () => { stop = true; if (timer) clearTimeout(timer); };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/60 p-4" onClick={onClose}>
      <div className="relative w-full max-w-sm rounded-2xl bg-card p-5 text-center shadow-xl" onClick={(e) => e.stopPropagation()}>
        <button aria-label="বন্ধ" onClick={onClose} className="absolute right-3 top-3 rounded p-1 hover:bg-muted"><X className="h-4 w-4" /></button>
        <Smartphone className="mx-auto h-8 w-8 text-primary" />
        <h3 className="mt-2 text-base font-bold">মোবাইল থেকে ছবি আপলোড করুন</h3>
        <p className="mt-1 text-xs text-muted-foreground">ফোনের ক্যামেরা দিয়ে QR স্ক্যান করে ছবি তুলুন বা বাছুন — ফোনে লগইন লাগবে না।</p>
        <div className="mx-auto mt-4 inline-flex h-[226px] w-[226px] items-center justify-center rounded-xl border bg-background p-3">
          {url ? <QRCodeSVG value={url} size={200} /> : err ? <span className="text-xs text-destructive">{err}</span> : <Loader2 className="h-6 w-6 animate-spin" />}
        </div>
        {url && (
          <div className="mt-3 flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />ফোন থেকে ছবির অপেক্ষায়…
          </div>
        )}
      </div>
    </div>
  );
}
