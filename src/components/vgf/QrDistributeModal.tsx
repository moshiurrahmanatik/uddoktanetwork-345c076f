import { useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { Camera, X, Check, AlertTriangle, Search, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { toBn, type VgfProgram, type VgfBeneficiary } from "@/lib/vgf";

import { formatBnDateTime } from "@/lib/utils";
type Props = {
  program: VgfProgram;
  items: VgfBeneficiary[];
  onClose: () => void;
  onChanged: () => void;
};

type Result =
  | { kind: "ok"; b: VgfBeneficiary; alreadyDistributed: boolean }
  | { kind: "wrong-program"; tokenNo?: number }
  | { kind: "not-found"; raw: string }
  | null;

export function QrDistributeModal({ program, items, onClose, onChanged }: Props) {
  const elemId = "vgf-qr-reader";
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const [scanning, setScanning] = useState(false);
  const [starting, setStarting] = useState(false);
  const [camError, setCamError] = useState<string>("");
  const [result, setResult] = useState<Result>(null);
  const [manualToken, setManualToken] = useState("");
  const [busy, setBusy] = useState(false);
  const lastScanRef = useRef<string>("");

  const stop = async () => {
    try {
      if (scannerRef.current) {
        const s = scannerRef.current;
        // @ts-ignore — getState exists
        if (s.getState && s.getState() === 2) await s.stop();
        await s.clear();
      }
    } catch {}
    scannerRef.current = null;
    setScanning(false);
  };

  const handleDecoded = (text: string) => {
    if (text === lastScanRef.current) return;
    lastScanRef.current = text;
    let parsed: { p?: string; b?: string; t?: number } | null = null;
    try { parsed = JSON.parse(text); } catch {}
    if (!parsed?.b) {
      setResult({ kind: "not-found", raw: text });
      return;
    }
    if (parsed.p && parsed.p !== program.id) {
      setResult({ kind: "wrong-program", tokenNo: parsed.t });
      return;
    }
    const b = items.find((x) => x.id === parsed!.b);
    if (!b) { setResult({ kind: "not-found", raw: text }); return; }
    setResult({ kind: "ok", b, alreadyDistributed: b.distributed });
  };

  const start = async () => {
    setResult(null);
    setCamError("");
    lastScanRef.current = "";
    setStarting(true);
    // Permission preflight — clearer errors
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
      });
      stream.getTracks().forEach((t) => t.stop());
    } catch (e: any) {
      setStarting(false);
      setCamError(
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
      try {
        await s.start(
          { facingMode: { exact: "environment" } as any },
          { fps: 10, qrbox: { width: 240, height: 240 } },
          (decoded) => handleDecoded(decoded),
          () => {}
        );
      } catch {
        await s.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 240, height: 240 } },
          (decoded) => handleDecoded(decoded),
          () => {}
        );
      }
      setScanning(true);
    } catch (e: any) {
      console.error(e);
      setCamError("ক্যামেরা স্ট্রিম শুরু করা যায়নি। অন্য অ্যাপ ক্যামেরা ব্যবহার করছে কিনা দেখুন।");
    } finally {
      setStarting(false);
    }
  };

  useEffect(() => {
    return () => { stop(); };
    // eslint-disable-next-line
  }, []);

  const confirmDistribute = async () => {
    if (result?.kind !== "ok") return;
    if (result.alreadyDistributed) { setResult(null); lastScanRef.current = ""; return; }
    setBusy(true);
    const { error } = await supabase.from("vgf_beneficiaries")
      .update({ distributed: true, distributed_at: new Date().toISOString() })
      .eq("id", result.b.id);
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success(`✓ বিতরণ সম্পন্ন — ${result.b.name}`);
    onChanged();
    setResult(null);
    lastScanRef.current = "";
  };

  const undoDistribute = async () => {
    if (result?.kind !== "ok") return;
    setBusy(true);
    const { error } = await supabase.from("vgf_beneficiaries")
      .update({ distributed: false, distributed_at: null })
      .eq("id", result.b.id);
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success("বিতরণ বাতিল করা হয়েছে");
    onChanged();
    setResult(null);
    lastScanRef.current = "";
  };

  const findByToken = () => {
    const n = Number(manualToken.replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d))));
    if (!n) { toast.error("টোকেন নং দিন"); return; }
    const b = items.find((x) => x.token_no === n);
    if (!b) { toast.error("টোকেন পাওয়া যায়নি"); return; }
    setResult({ kind: "ok", b, alreadyDistributed: b.distributed });
  };

  const total = items.length;
  const done = items.filter((b) => b.distributed).length;

  return (
    <div className="vv-fixed vv-overlay-center z-50 overflow-y-auto bg-black/70 p-2 sm:p-4" onClick={() => { stop(); onClose(); }}>
      <div className="my-auto max-h-[calc(var(--visual-viewport-height)-1rem)] w-full max-w-lg overflow-y-auto rounded-2xl bg-card p-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-base font-bold flex items-center gap-2"><Camera className="h-5 w-5 text-primary" /> QR স্ক্যান করে বিতরণ</h3>
          <button onClick={() => { stop(); onClose(); }} className="rounded-md p-1.5 hover:bg-muted"><X className="h-4 w-4" /></button>
        </div>

        <div className="grid grid-cols-3 gap-2 mb-3 text-center text-xs">
          <div className="rounded-lg bg-muted/50 p-2"><div className="text-muted-foreground">মোট</div><div className="font-mono text-lg font-bold">{toBn(total)}</div></div>
          <div className="rounded-lg bg-success/10 p-2"><div className="text-muted-foreground">বিতরণকৃত</div><div className="font-mono text-lg font-bold text-success">{toBn(done)}</div></div>
          <div className="rounded-lg bg-destructive/10 p-2"><div className="text-muted-foreground">বাকি</div><div className="font-mono text-lg font-bold text-destructive">{toBn(total - done)}</div></div>
        </div>

        <div id={elemId} className={`overflow-hidden rounded-xl bg-black ${scanning ? "block" : "hidden"}`} style={{ minHeight: 260 }} />
        {!scanning && (
          <button
            onClick={start}
            disabled={starting}
            className="w-full rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground inline-flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {starting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
            {starting ? "চালু হচ্ছে..." : "ক্যামেরা চালু করুন"}
          </button>
        )}
        {scanning && (
          <button onClick={stop} className="mt-2 w-full rounded-lg border border-border px-4 py-2 text-sm">ক্যামেরা বন্ধ</button>
        )}
        {camError && (
          <div className="mt-2 inline-flex w-full items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-xs text-destructive">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <div className="font-semibold">ক্যামেরা চালু হয়নি</div>
              <div className="mt-0.5 leading-relaxed">{camError}</div>
            </div>
          </div>
        )}

        {/* Manual fallback */}
        <div className="mt-3 rounded-lg border border-dashed border-border p-3">
          <div className="mb-1.5 text-xs font-medium text-muted-foreground">QR ছাড়া? টোকেন নং দিয়ে খুঁজুন</div>
          <div className="flex gap-2">
            <input
              value={manualToken} onChange={(e) => setManualToken(e.target.value)}
              placeholder="টোকেন নং"
              className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
              onKeyDown={(e) => { if (e.key === "Enter") findByToken(); }}
            />
            <button onClick={findByToken} className="rounded-lg bg-primary/10 px-3 text-primary inline-flex items-center gap-1 text-sm font-semibold"><Search className="h-4 w-4" /> খুঁজুন</button>
          </div>
        </div>

        {/* Result */}
        {result && (
          <div className="mt-3 rounded-xl border border-border p-3">
            {result.kind === "not-found" && (
              <div className="flex items-start gap-2 text-destructive"><AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
                <div className="text-sm">এই QR এই কর্মসূচির নয় বা সুবিধাভোগী পাওয়া যায়নি।</div>
              </div>
            )}
            {result.kind === "wrong-program" && (
              <div className="flex items-start gap-2 text-destructive"><AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
                <div className="text-sm">⚠️ ভিন্ন কর্মসূচির টোকেন স্ক্যান করা হয়েছে।</div>
              </div>
            )}
            {result.kind === "ok" && (
              <>
                <div className={`mb-2 rounded-lg px-3 py-2 text-sm font-semibold ${result.alreadyDistributed ? "bg-warning/15 text-warning-foreground bg-yellow-100 text-yellow-900" : "bg-success/15 text-success"}`}>
                  {result.alreadyDistributed ? "⚠️ ইতিমধ্যে বিতরণ করা হয়েছে" : "✓ বিতরণের জন্য প্রস্তুত"}
                </div>
                <div className="space-y-1 text-sm">
                  <div><span className="text-muted-foreground">টোকেন:</span> <span className="font-mono font-bold">{toBn(result.b.token_no)}</span></div>
                  <div><span className="text-muted-foreground">নাম:</span> <b>{result.b.name}</b></div>
                  <div><span className="text-muted-foreground">পিতা/স্বামী:</span> {result.b.parent_name || "—"}</div>
                  <div><span className="text-muted-foreground">ওয়ার্ড:</span> {result.b.ward} · {result.b.village || "—"}</div>
                  <div><span className="text-muted-foreground">এনআইডি:</span> <span className="font-mono">{result.b.nid || "—"}</span></div>
                  {result.alreadyDistributed && result.b.distributed_at && (
                    <div className="text-xs text-muted-foreground">বিতরণের সময়: {formatBnDateTime(result.b.distributed_at)}</div>
                  )}
                </div>
                <div className="mt-3 flex gap-2">
                  {!result.alreadyDistributed ? (
                    <button onClick={confirmDistribute} disabled={busy} className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-success px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                      <Check className="h-4 w-4" /> নিশ্চিত করুন (বিতরণ)
                    </button>
                  ) : (
                    <button onClick={undoDistribute} disabled={busy} className="flex-1 rounded-lg bg-destructive/10 px-4 py-2 text-sm font-semibold text-destructive">
                      বিতরণ বাতিল
                    </button>
                  )}
                  <button onClick={() => { setResult(null); lastScanRef.current = ""; }} className="rounded-lg border border-border px-4 py-2 text-sm">পরবর্তী</button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
