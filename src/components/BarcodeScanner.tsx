import { useEffect, useRef, useState } from "react";
import { Html5Qrcode, Html5QrcodeSupportedFormats } from "html5-qrcode";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Keyboard, ScanLine, X } from "lucide-react";

type Props = {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onDetected: (code: string) => void;
  title?: string;
};

const ELEM_ID = "barcode-scanner-region";

export function BarcodeScanner({ open, onOpenChange, onDetected, title = "বারকোড স্ক্যান" }: Props) {
  const ref = useRef<Html5Qrcode | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [manual, setManual] = useState("");
  const [showManual, setShowManual] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setError(null);
    setManual("");
    setShowManual(false);

    (async () => {
      try {
        await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } })
          .then((s) => s.getTracks().forEach((t) => t.stop()));
        if (cancelled) return;
        const s = new Html5Qrcode(ELEM_ID, {
          verbose: false,
          formatsToSupport: [
            Html5QrcodeSupportedFormats.EAN_13,
            Html5QrcodeSupportedFormats.EAN_8,
            Html5QrcodeSupportedFormats.UPC_A,
            Html5QrcodeSupportedFormats.UPC_E,
            Html5QrcodeSupportedFormats.CODE_128,
            Html5QrcodeSupportedFormats.CODE_39,
            Html5QrcodeSupportedFormats.CODE_93,
            Html5QrcodeSupportedFormats.ITF,
            Html5QrcodeSupportedFormats.QR_CODE,
          ],
        });
        ref.current = s;
        await s.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 260, height: 140 } },
          (decoded) => {
            onDetected(decoded);
            stop();
            onOpenChange(false);
          },
          () => {},
        );
      } catch (e: any) {
        if (!cancelled) setError(e?.message || "ক্যামেরা চালু করা যাচ্ছে না");
      }
    })();

    const stop = async () => {
      try {
        if (ref.current) {
          await ref.current.stop();
          await ref.current.clear();
          ref.current = null;
        }
      } catch {}
    };

    return () => {
      cancelled = true;
      stop();
    };
  }, [open, onDetected, onOpenChange]);

  const submitManual = () => {
    const v = manual.trim();
    if (!v) return;
    onDetected(v);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><ScanLine className="h-4 w-4" /> {title}</DialogTitle>
        </DialogHeader>
        {!showManual ? (
          <>
            <div id={ELEM_ID} className="w-full overflow-hidden rounded-lg border bg-black" style={{ minHeight: 260 }} />
            {error && <p className="text-sm text-rose-600 mt-2">{error}</p>}
            <div className="flex justify-between gap-2 mt-3">
              <Button variant="outline" size="sm" onClick={() => setShowManual(true)}>
                <Keyboard className="h-4 w-4 mr-1" /> ম্যানুয়াল ইনপুট
              </Button>
              <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}><X className="h-4 w-4 mr-1" /> বাতিল</Button>
            </div>
          </>
        ) : (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">বারকোড নম্বর টাইপ করুন বা USB স্ক্যানার ব্যবহার করুন</p>
            <Input
              autoFocus
              value={manual}
              onChange={(e) => setManual(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") submitManual(); }}
              placeholder="যেমন: 8901030865278"
            />
            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setShowManual(false)}>← ক্যামেরা</Button>
              <Button size="sm" onClick={submitManual}>ব্যবহার করুন</Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
