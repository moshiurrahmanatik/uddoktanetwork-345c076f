import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { Smartphone, RefreshCw, CheckCircle2, Loader2, X, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useIsMobile } from "@/hooks/use-mobile";

type Props = {
  purpose: string;
  onUploaded: (fileUrl: string, filePath: string) => void;
  /** Optional: called when the user deletes the received image from the bridge popup. */
  onCleared?: () => void;
  label?: string;
  compact?: boolean;
};

type SessionRow = {
  id: string;
  status: string;
  file_path: string | null;
  file_url: string | null;
  expires_at: string;
};

export function QrUploadBridge({ purpose, onUploaded, onCleared, label = "ফোন থেকে আপলোড", compact }: Props) {
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [status, setStatus] = useState<"idle" | "waiting" | "uploaded" | "error">("idle");
  const [mobileUrl, setMobileUrl] = useState("");
  const [preview, setPreview] = useState<{ url: string; path: string } | null>(null);
  const pollTimerRef = useRef<number | null>(null);
  const handledPathRef = useRef<string | null>(null);

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const cleanup = useCallback(() => {
    stopPolling();
    handledPathRef.current = null;
  }, [stopPolling]);

  const handleUploadedRow = useCallback(async (row: SessionRow) => {
    if (row.status !== "uploaded" || !row.file_path) return;
    if (handledPathRef.current === row.file_path) return;
    handledPathRef.current = row.file_path;

    const { data: signed } = await supabase.storage
      .from("mobile-uploads")
      .createSignedUrl(row.file_path, 3600);
    const url = signed?.signedUrl ?? "";
    if (!url) {
      handledPathRef.current = null;
      toast.error("ছবি লোড করতে ব্যর্থ");
      return;
    }

    stopPolling();
    setStatus("uploaded");
    setPreview({ url, path: row.file_path });
    onUploaded(url, row.file_path);
    toast.success("ফোন থেকে ছবি এসেছে");
  }, [onUploaded, stopPolling]);

  const pollSession = useCallback(async (id: string) => {
    const { data, error } = await supabase
      .from("upload_sessions")
      .select("id,status,file_path,file_url,expires_at")
      .eq("id", id)
      .maybeSingle();

    if (error) {
      setStatus("error");
      stopPolling();
      toast.error("আপলোড স্ট্যাটাস দেখা যাচ্ছে না");
      return;
    }
    if (!data) return;

    const row = data as SessionRow;
    if (new Date(row.expires_at).getTime() < Date.now()) {
      setStatus("error");
      stopPolling();
      toast.error("QR এর মেয়াদ শেষ");
      return;
    }
    await handleUploadedRow(row);
  }, [handleUploadedRow, stopPolling]);

  const start = async () => {
    cleanup();
    setStatus("idle");
    setPreview(null);
    handledPathRef.current = null;
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) { toast.error("লগইন করুন"); return; }

    const { data, error } = await supabase
      .from("upload_sessions")
      .insert({ user_id: auth.user.id, purpose })
      .select("*").single();
    if (error || !data) { toast.error(error?.message ?? "সেশন তৈরি ব্যর্থ"); return; }

    const id = data.id as string;
    setSessionId(id);
    const url = `${window.location.origin}/m/upload/${id}`;
    setMobileUrl(url);
    const QRCode = (await import("qrcode")).default;
    const dataUrl = await QRCode.toDataURL(url, { margin: 1, width: 240 });
    setQrDataUrl(dataUrl);
    setStatus("waiting");

    await pollSession(id);
    pollTimerRef.current = window.setInterval(() => void pollSession(id), 1500);
  };

  useEffect(() => {
    if (open && !sessionId) start();
    if (!open) {
      cleanup();
      setSessionId(null); setQrDataUrl(""); setStatus("idle"); setPreview(null);
    }
    return cleanup;
    // eslint-disable-next-line
  }, [open]);

  const handleDelete = () => {
    setPreview(null);
    setStatus("waiting");
    onCleared?.();
    toast.success("ছবি মুছে ফেলা হয়েছে — নতুন ছবি আপলোড করুন");
  };

  if (isMobile) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={
          compact
            ? "inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-primary hover:bg-primary/10"
            : "inline-flex w-full min-w-0 items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-2 py-2.5 text-xs font-semibold text-foreground hover:bg-muted"
        }
        title={label}
      >
        <Smartphone className="h-4 w-4 shrink-0" />
        {!compact && <span className="truncate">{label}</span>}
      </button>

      {open && createPortal(
        <div
          className="fixed inset-0 z-[9999] grid place-items-center overflow-y-auto bg-black/60 p-4"
          style={{
            paddingTop: "max(1rem, env(safe-area-inset-top))",
            paddingRight: "max(1rem, env(safe-area-inset-right))",
            paddingBottom: "max(1rem, env(safe-area-inset-bottom))",
            paddingLeft: "max(1rem, env(safe-area-inset-left))",
          }}
          onClick={() => setOpen(false)}
        >
          <div
            className="my-auto w-full max-w-sm overflow-y-auto rounded-2xl bg-card p-5 shadow-2xl ring-1 ring-border"
            style={{ maxHeight: "calc(100dvh - 2rem)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold inline-flex items-center gap-1.5"><Smartphone className="h-4 w-4 text-primary" /> ফোন থেকে আপলোড</h3>
              <button onClick={() => setOpen(false)} className="rounded-md p-1 hover:bg-muted"><X className="h-4 w-4" /></button>
            </div>

            {!preview && (
              <ol className="mb-3 list-decimal space-y-0.5 pl-5 text-xs text-muted-foreground">
                <li>ফোনের ক্যামেরা দিয়ে নিচের QR স্ক্যান করুন</li>
                <li>লিংকে গিয়ে ছবি তুলুন বা গ্যালারি থেকে নির্বাচন করুন</li>
                <li>ছবি স্বয়ংক্রিয়ভাবে এখানে চলে আসবে</li>
              </ol>
            )}

            <div className="flex flex-col items-center">
              {preview ? (
                <div className="w-full">
                  <div className="relative mx-auto w-fit">
                    <img src={preview.url} alt="uploaded" className="max-h-60 rounded-lg border border-success/40" />
                    <div className="absolute -top-2 -right-2 rounded-full bg-success p-1 text-white shadow-md">
                      <CheckCircle2 className="h-4 w-4" />
                    </div>
                  </div>
                  <div className="mt-2 text-center text-xs font-medium text-success">ছবি গৃহীত হয়েছে</div>
                  <div className="mt-3 flex gap-2">
                    <button
                      onClick={handleDelete}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2 text-xs font-semibold text-destructive hover:bg-destructive/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> মুছে ফেলুন
                    </button>
                    <button
                      onClick={() => setOpen(false)}
                      className="inline-flex flex-1 items-center justify-center rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90"
                    >
                      ঠিক আছে
                    </button>
                  </div>
                  <div className="mt-2 text-center text-[11px] text-muted-foreground">
                    ভুল ছবি? ফোনে "অন্য ছবি আপলোড করুন" চাপুন — এখানেই রিপ্লেস হবে
                  </div>
                </div>
              ) : !qrDataUrl ? (
                <div className="flex h-60 w-60 items-center justify-center rounded-lg bg-muted">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
              ) : (
                <img src={qrDataUrl} alt="QR" className="h-60 w-60 rounded-lg border border-border" />
              )}

              {!preview && status === "waiting" && (
                <div className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> ফোন থেকে আপলোডের অপেক্ষায়...
                </div>
              )}

              {!preview && mobileUrl && (
                <div className="mt-3 w-full break-all rounded-md bg-muted p-2 text-center text-[10px] font-mono text-muted-foreground">
                  {mobileUrl}
                </div>
              )}

              {!preview && (
                <button onClick={() => { cleanup(); setSessionId(null); setQrDataUrl(""); start(); }} className="mt-3 inline-flex items-center gap-1.5 text-xs text-primary hover:underline">
                  <RefreshCw className="h-3 w-3" /> নতুন QR
                </button>
              )}
            </div>

            {!preview && (
              <div className="mt-3 rounded-md bg-yellow-50 p-2 text-[11px] text-yellow-900 dark:bg-yellow-950 dark:text-yellow-200">
                QR ২০ মিনিট পর্যন্ত বৈধ থাকবে। ফোন ও কম্পিউটার যেকোনো ইন্টারনেটে থাকতে পারে।
              </div>
            )}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
