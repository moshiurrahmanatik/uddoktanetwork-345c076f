import { useEffect, useMemo, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Loader2, Smartphone, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

/** Desktop side: shows a QR, then polls the user's storage folder until the phone uploads. */
export function MobileUploadQR({ onClose, onFile }: { onClose: () => void; onFile: (f: File) => void }) {
  const sid = useMemo(() => Math.random().toString(36).slice(2, 10) + Date.now().toString(36), []);
  const cb = useRef(onFile); cb.current = onFile;
  const [uid, setUid] = useState<string | null>(null);
  const url = typeof window !== "undefined" ? `${window.location.origin}/mobile-upload?s=${sid}` : "";

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUid(data.user?.id ?? null));
  }, []);

  useEffect(() => {
    if (!uid) return;
    let stop = false;
    const path = `${uid}/mobile/${sid}.jpg`;
    const tick = async () => {
      if (stop) return;
      const { data } = await supabase.storage.from("photo-edits").list(`${uid}/mobile`, { search: sid });
      if (data?.some((f) => f.name === `${sid}.jpg`)) {
        const { data: blob } = await supabase.storage.from("photo-edits").download(path);
        if (blob && !stop) {
          cb.current(new File([blob], "mobile.jpg", { type: blob.type || "image/jpeg" }));
          supabase.storage.from("photo-edits").remove([path]);
          return;
        }
      }
      setTimeout(tick, 2500);
    };
    tick();
    return () => { stop = true; };
  }, [uid, sid]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/60 p-4" onClick={onClose}>
      <div className="relative w-full max-w-sm rounded-2xl bg-card p-5 text-center shadow-xl" onClick={(e) => e.stopPropagation()}>
        <button aria-label="বন্ধ" onClick={onClose} className="absolute right-3 top-3 rounded p-1 hover:bg-muted"><X className="h-4 w-4" /></button>
        <Smartphone className="mx-auto h-8 w-8 text-primary" />
        <h3 className="mt-2 text-base font-bold">মোবাইল থেকে ছবি আপলোড করুন</h3>
        <p className="mt-1 text-xs text-muted-foreground">ফোনের ক্যামেরা দিয়ে QR কোড স্ক্যান করুন, একই অ্যাকাউন্টে লগইন করে ছবি তুলুন বা বাছুন।</p>
        <div className="mx-auto mt-4 inline-block rounded-xl border bg-background p-3">
          {url && <QRCodeSVG value={url} size={200} />}
        </div>
        <div className="mt-3 flex items-center justify-center gap-2 text-xs text-muted-foreground">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />ফোন থেকে ছবির অপেক্ষায়…
        </div>
      </div>
    </div>
  );
}
