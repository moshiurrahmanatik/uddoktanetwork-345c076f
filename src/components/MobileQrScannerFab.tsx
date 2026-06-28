import { useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { QrCode, X, Camera, AlertTriangle, Loader2 } from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";
import { useRouterState } from "@tanstack/react-router";
import { toast } from "sonner";

/**
 * Floating mobile-only QR scanner. Tapping the FAB opens a sheet with a live
 * camera preview. Decoded value is interpreted as either:
 *  - a URL (navigated to in same tab) – e.g. /m/upload/<token>
 *  - any other text – copied to clipboard and shown
 */
export function MobileQrScannerFab() {
  const isMobile = useIsMobile();
  const path = useRouterState({ select: (r) => r.location.pathname });
  const [open, setOpen] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [decoded, setDecoded] = useState<string>("");
  const elemId = "global-mobile-qr-reader";
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const lastRef = useRef<string>("");

  // Hide on auth / mobile-upload itself
  const hidden =
    path.startsWith("/auth") ||
    path.startsWith("/reset-password") ||
    path.startsWith("/m/upload");


  const stop = async () => {
    try {
      const s = scannerRef.current;
      if (s) {
        // @ts-ignore
        if (s.getState && s.getState() === 2) await s.stop();
        await s.clear();
      }
    } catch {}
    scannerRef.current = null;
    setScanning(false);
  };

  const handleDecoded = (text: string) => {
    if (text === lastRef.current) return;
    lastRef.current = text;
    setDecoded(text);
    // navigate if it looks like a URL
    try {
      const u = new URL(text);
      // Same origin: SPA navigate. Other origin: open in new tab.
      stop();
      if (u.origin === window.location.origin) {
        window.location.href = u.pathname + u.search;
      } else {
        window.open(text, "_blank", "noopener");
      }
    } catch {
      toast.success("QR পড়া হয়েছে");
    }
  };

  const start = async () => {
    setErrorMsg("");
    setDecoded("");
    lastRef.current = "";

    // Permission preflight – gives a clearer error than html5-qrcode
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
      });
      // release immediately – Html5Qrcode will reopen
      stream.getTracks().forEach((t) => t.stop());
    } catch (e: any) {
      setErrorMsg(
        e?.name === "NotAllowedError"
          ? "ক্যামেরার অনুমতি দিন (ব্রাউজার সেটিংস > Site settings > Camera)।"
          : e?.name === "NotFoundError"
          ? "এই ডিভাইসে কোনো ক্যামেরা পাওয়া যায়নি।"
          : "ক্যামেরা চালু করা যায়নি — HTTPS ও অনুমতি যাচাই করুন।"
      );
      return;
    }

    try {
      const s = new Html5Qrcode(elemId, { verbose: false });
      scannerRef.current = s;
      // Try environment facing camera first; fall back to default device
      try {
        await s.start(
          { facingMode: { exact: "environment" } as any },
          { fps: 10, qrbox: { width: 240, height: 240 } },
          (t) => handleDecoded(t),
          () => {}
        );
      } catch {
        await s.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 240, height: 240 } },
          (t) => handleDecoded(t),
          () => {}
        );
      }
      setScanning(true);
    } catch (e: any) {
      console.error("QR start error", e);
      setErrorMsg("ক্যামেরা স্ট্রিম শুরু করা যায়নি। অন্য অ্যাপ ক্যামেরা ব্যবহার করছে কিনা দেখুন।");
    }
  };

  // Auto start when opened
  useEffect(() => {
    if (!open) {
      stop();
      return;
    }
    start();
    return () => {
      stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (hidden) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="QR কোড স্ক্যান করুন"
        className="fixed bottom-44 right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-primary to-emerald-500 text-primary-foreground shadow-elegant ring-4 ring-primary/20 transition-transform hover:scale-105 active:scale-95 md:bottom-28 md:right-6"
      >
        <QrCode className="h-6 w-6" />
      </button>

      {open && (
        <div
          className="vv-fixed vv-overlay-center vv-modal-pad z-50 bg-black/70"
          onClick={() => setOpen(false)}
        >
          <div
            className="max-h-[calc(var(--visual-viewport-height)-2rem)] w-full max-w-md overflow-y-auto rounded-2xl bg-card p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="inline-flex items-center gap-2 text-sm font-bold">
                <Camera className="h-4 w-4 text-primary" /> QR স্ক্যানার
              </h3>
              <button
                onClick={() => setOpen(false)}
                className="rounded-md p-1.5 hover:bg-muted"
                aria-label="বন্ধ"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div
              id={elemId}
              className="overflow-hidden rounded-xl bg-black"
              style={{ minHeight: 280 }}
            />

            {!scanning && !errorMsg && (
              <div className="mt-3 inline-flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> ক্যামেরা চালু হচ্ছে...
              </div>
            )}

            {errorMsg && (
              <div className="mt-3 inline-flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-xs text-destructive">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <div className="font-semibold">ক্যামেরা চালু হয়নি</div>
                  <div className="mt-0.5 leading-relaxed">{errorMsg}</div>
                  <button
                    onClick={start}
                    className="mt-2 rounded-md border border-destructive/50 px-2 py-1 text-[11px] font-semibold"
                  >
                    আবার চেষ্টা করুন
                  </button>
                </div>
              </div>
            )}

            {decoded && (
              <div className="mt-3 break-all rounded-lg bg-muted p-2 text-[11px]">
                <span className="font-semibold">পঠিত:</span> {decoded}
              </div>
            )}

            <p className="mt-3 text-[11px] text-muted-foreground">
              টোকেন QR স্ক্যান করলে সরাসরি আপলোড পেজে নিয়ে যাবে। ক্যামেরা কাজ না
              করলে ব্রাউজার সেটিংসে গিয়ে এই সাইটের জন্য Camera অনুমতি দিন।
            </p>
          </div>
        </div>
      )}
    </>
  );
}
