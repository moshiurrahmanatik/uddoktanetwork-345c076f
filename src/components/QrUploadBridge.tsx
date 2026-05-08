import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { Smartphone, RefreshCw, CheckCircle2, Loader2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

type Props = {
  purpose: string; // e.g. "nid", "payment_proof", "application", "vgf_nid"
  /** Called when mobile uploads a file. Receives the public URL of the uploaded image. */
  onUploaded: (fileUrl: string, filePath: string) => void;
  /** Optional label inside the QR popover */
  label?: string;
  /** Render trigger button as compact icon (true) or full button (false) */
  compact?: boolean;
};

type SessionRow = {
  id: string;
  status: string;
  file_path: string | null;
  file_url: string | null;
  expires_at: string;
};

export function QrUploadBridge({ purpose, onUploaded, label = "ফোন থেকে আপলোড", compact }: Props) {
  const [open, setOpen] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [status, setStatus] = useState<"idle" | "waiting" | "uploaded" | "error">("idle");
  const [mobileUrl, setMobileUrl] = useState("");
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  const cleanup = async () => {
    if (channelRef.current) {
      await supabase.removeChannel(channelRef.current);
      channelRef.current = null;
    }
  };

  const start = async () => {
    setStatus("idle");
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
    const dataUrl = await QRCode.toDataURL(url, { margin: 1, width: 240 });
    setQrDataUrl(dataUrl);
    setStatus("waiting");

    // Subscribe to realtime updates
    const ch = supabase.channel(`upload-${id}`)
      .on("postgres_changes",
        { event: "UPDATE", schema: "public", table: "upload_sessions", filter: `id=eq.${id}` },
        (payload) => {
          const row = payload.new as SessionRow;
          if (row.status === "uploaded" && row.file_url) {
            setStatus("uploaded");
            onUploaded(row.file_url, row.file_path ?? "");
            toast.success("ফোন থেকে ছবি আপলোড হয়েছে");
            setTimeout(() => { setOpen(false); }, 1200);
          }
        })
      .subscribe();
    channelRef.current = ch;
  };

  useEffect(() => {
    if (open && !sessionId) start();
    if (!open) {
      cleanup();
      setSessionId(null); setQrDataUrl(""); setStatus("idle");
    }
    return () => { cleanup(); };
    // eslint-disable-next-line
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={
          compact
            ? "inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-primary hover:bg-primary/10"
            : "inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
        }
        title={label}
      >
        <Smartphone className="h-4 w-4" />
        {!compact && <span>{label}</span>}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setOpen(false)}>
          <div className="w-full max-w-sm rounded-2xl bg-card p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold inline-flex items-center gap-1.5"><Smartphone className="h-4 w-4 text-primary" /> ফোন থেকে আপলোড</h3>
              <button onClick={() => setOpen(false)} className="rounded-md p-1 hover:bg-muted"><X className="h-4 w-4" /></button>
            </div>

            <ol className="mb-3 list-decimal space-y-0.5 pl-5 text-xs text-muted-foreground">
              <li>ফোনের ক্যামেরা দিয়ে নিচের QR স্ক্যান করুন</li>
              <li>লিংকে গিয়ে ছবি তুলুন বা গ্যালারি থেকে নির্বাচন করুন</li>
              <li>ছবি স্বয়ংক্রিয়ভাবে এখানে চলে আসবে</li>
            </ol>

            <div className="flex flex-col items-center">
              {!qrDataUrl ? (
                <div className="flex h-60 w-60 items-center justify-center rounded-lg bg-muted">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
              ) : status === "uploaded" ? (
                <div className="flex h-60 w-60 flex-col items-center justify-center rounded-lg bg-success/10 text-success">
                  <CheckCircle2 className="h-14 w-14" />
                  <div className="mt-2 text-sm font-semibold">আপলোড সম্পন্ন</div>
                </div>
              ) : (
                <img src={qrDataUrl} alt="QR" className="h-60 w-60 rounded-lg border border-border" />
              )}

              {status === "waiting" && (
                <div className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> ফোন থেকে আপলোডের অপেক্ষায়...
                </div>
              )}

              {mobileUrl && status !== "uploaded" && (
                <div className="mt-3 w-full break-all rounded-md bg-muted p-2 text-center text-[10px] font-mono text-muted-foreground">
                  {mobileUrl}
                </div>
              )}

              <button onClick={() => { cleanup(); setSessionId(null); setQrDataUrl(""); start(); }} className="mt-3 inline-flex items-center gap-1.5 text-xs text-primary hover:underline">
                <RefreshCw className="h-3 w-3" /> নতুন QR
              </button>
            </div>

            <div className="mt-3 rounded-md bg-yellow-50 p-2 text-[11px] text-yellow-900 dark:bg-yellow-950 dark:text-yellow-200">
              QR ২০ মিনিট পর্যন্ত বৈধ থাকবে। ফোন ও কম্পিউটার যেকোনো ইন্টারনেটে থাকতে পারে।
            </div>
          </div>
        </div>
      )}
    </>
  );
}
