import { useRef, useState, useMemo } from "react";
import {
  Camera,
  Upload as UploadIcon,
  Loader2,
  X,
  ScanLine,
  Check,
  Pencil,
  ArrowLeft,
  Sparkles,
  AlertCircle,
  Crop,
  Smartphone,
  ImagePlus,
  ChevronRight,
  ShieldCheck,
  Zap,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { QrUploadBridge } from "@/components/QrUploadBridge";
import { autoScanFile, STAGE_LABEL, type ScanStage } from "@/lib/doc-scan";
import { ImageEditor } from "@/components/nid/ImageEditor";

export type NidScanResult = {
  name?: string;
  parent_name?: string;
  date_of_birth?: string;
  nid?: string;
  address?: string;
  raw?: any;
};

type Side = "front" | "back";

function fileToDataUrl(f: File): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result as string);
    r.onerror = rej;
    r.readAsDataURL(f);
  });
}

const STAGE_PCT: Record<ScanStage, number> = {
  loading: 12, reading: 30, detecting: 50, cropping: 72, enhancing: 90, done: 100,
};

export function NidScanner({
  onResult,
  saveToDb = true,
  source = "scanner",
  requireReview = true,
  qrPurpose = "nid",
  singleSide = false,
}: {
  onResult?: (r: NidScanResult) => void;
  saveToDb?: boolean;
  source?: string;
  requireReview?: boolean;
  qrPurpose?: string;
  singleSide?: boolean;
}) {
  const [front, setFront] = useState<{ file: File; url: string } | null>(null);
  const [back, setBack] = useState<{ file: File; url: string } | null>(null);
  const [scanning, setScanning] = useState(false);
  const [enhancing, setEnhancing] = useState(false);
  const [stage, setStage] = useState<ScanStage | null>(null);
  const [editing, setEditing] = useState<{ file: File; side: Side } | null>(null);
  const [activeSide, setActiveSide] = useState<Side>("front");
  const [dragOver, setDragOver] = useState<Side | null>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const [review, setReview] = useState<NidScanResult | null>(null);
  const [original, setOriginal] = useState<NidScanResult | null>(null);
  const [saving, setSaving] = useState(false);

  const step = useMemo(() => {
    if (review) return 3;
    if (front || back) return 2;
    return 1;
  }, [review, front, back]);

  const accept = async (file: File, side: Side) => {
    setEnhancing(true);
    setStage("loading");
    let processed = file;
    try { processed = await autoScanFile(file, (s) => setStage(s)); } catch {}
    setEnhancing(false);
    setStage(null);
    const url = await fileToDataUrl(processed);
    if (side === "front") setFront({ file: processed, url });
    else setBack({ file: processed, url });
  };

  const onPick = async (files: FileList | null) => {
    if (!files?.length) return;
    const arr = Array.from(files).slice(0, 2);
    if (arr.length === 1) await accept(arr[0], activeSide);
    else { await accept(arr[0], "front"); await accept(arr[1], "back"); }
  };

  const onDrop = async (e: React.DragEvent, side: Side) => {
    e.preventDefault();
    setDragOver(null);
    const f = e.dataTransfer.files?.[0];
    if (f) await accept(f, side);
  };

  const reset = () => { setFront(null); setBack(null); setReview(null); };

  const persistAndEmit = async (d: NidScanResult, raw: any) => {
    if (saveToDb) {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        await supabase.from("nid_scans").insert({
          user_id: user.id,
          name: d.name || null, parent_name: d.parent_name || null,
          date_of_birth: d.date_of_birth || null, nid: d.nid || null,
          address: d.address || null, raw: raw ?? d, source,
        });
      }
    }
    onResult?.(d);
  };

  const scan = async () => {
    if (!front && !back) { toast.error("কমপক্ষে একটি ছবি যোগ করুন"); return; }
    setScanning(true);
    try {
      const images = [front?.url, back?.url].filter(Boolean) as string[];
      const { data, error } = await supabase.functions.invoke("nid-ocr", { body: { images } });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      const d = (data.data || {}) as NidScanResult;
      toast.success("তথ্য পাওয়া গেছে — রিভিউ করুন");
      if (requireReview) { setReview({ ...d, raw: data.data }); setOriginal({ ...d }); }
      else await persistAndEmit(d, data.data);
    } catch (e: any) { toast.error(e.message || "OCR ব্যর্থ"); }
    finally { setScanning(false); }
  };

  const confirmReview = async () => {
    if (!review) return;
    setSaving(true);
    try {
      const { raw, ...clean } = review;
      await persistAndEmit(clean, raw);
      setReview(null); setFront(null); setBack(null);
    } catch (e: any) { toast.error(e.message || "সংরক্ষণ ব্যর্থ"); }
    finally { setSaving(false); }
  };

  // ───────────────────────── REVIEW VIEW ─────────────────────────
  if (review) {
    const set = (k: keyof NidScanResult, v: string) =>
      setReview((p) => (p ? { ...p, [k]: v } : p));
    const fields: { key: keyof NidScanResult; label: string; textarea?: boolean; full?: boolean }[] = [
      { key: "name", label: "নাম" },
      { key: "parent_name", label: "পিতা/স্বামীর নাম" },
      { key: "date_of_birth", label: "জন্ম তারিখ" },
      { key: "nid", label: "এনআইডি / জন্ম নিবন্ধন নম্বর" },
      { key: "address", label: "ঠিকানা", textarea: true, full: true },
    ];
    const extractedCount = fields.filter((f) => (original?.[f.key] as string)?.trim()).length;
    const missingCount = fields.length - extractedCount;
    return (
    <div className="space-y-3 sm:space-y-4">
        <Stepper step={3} />
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <Pencil className="h-4 w-4 shrink-0 text-primary" />
            <h3 className="min-w-0 truncate font-semibold">তথ্য রিভিউ ও সম্পাদনা</h3>
          </div>
          <button onClick={() => { setReview(null); setOriginal(null); }} className="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-3.5 w-3.5" /> পুনরায় স্ক্যান
          </button>
        </div>

        <div className="flex flex-wrap gap-2 rounded-xl border border-success/30 bg-success/5 p-2.5 text-xs sm:rounded-2xl sm:p-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-success/15 px-2.5 py-1 font-medium text-success">
            <Sparkles className="h-3.5 w-3.5" /> {extractedCount} টি ফিল্ড পাওয়া গেছে
          </span>
          {missingCount > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-warning/15 px-2.5 py-1 font-medium text-warning">
              <AlertCircle className="h-3.5 w-3.5" /> {missingCount} টি ফিল্ড পাওয়া যায়নি
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3">
          {fields.map((f) => {
            const orig = (original?.[f.key] as string) || "";
            const cur = (review[f.key] as string) || "";
            const status: "extracted" | "edited" | "missing" =
              !orig ? "missing" : orig !== cur ? "edited" : "extracted";
            return (
              <ReviewField key={f.key} label={f.label} value={cur}
                onChange={(v) => set(f.key, v)}
                className={f.full ? "sm:col-span-2" : ""}
                textarea={f.textarea} status={status} />
            );
          })}
        </div>

        <div className="sticky bottom-0 -mx-3 grid grid-cols-2 gap-2 border-t border-border bg-card px-3 pb-1 pt-2.5 sm:static sm:mx-0 sm:flex sm:justify-end sm:bg-transparent sm:px-0 sm:pb-0">
          <button onClick={() => { setReview(null); setOriginal(null); }} className="rounded-lg border border-border px-3 py-2 text-sm hover:bg-muted/50 sm:rounded-xl sm:px-4 sm:py-2.5">বাতিল</button>
          <button onClick={confirmReview} disabled={saving} className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-success px-3 py-2 text-sm font-semibold text-success-foreground hover:opacity-90 disabled:opacity-50 sm:rounded-xl sm:px-5 sm:py-2.5">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            {saving ? "সংরক্ষণ..." : "নিশ্চিত করুন"}
          </button>
        </div>
      </div>
    );
  }

  // ───────────────────────── CAPTURE CARD ─────────────────────────
  const CaptureCard = ({ side, title, subtitle, data }: { side: Side; title: string; subtitle: string; data: { url: string } | null }) => {
    const filled = !!data;
    const isActive = activeSide === side;
    return (
      <div
        onClick={() => setActiveSide(side)}
        onDragOver={(e) => { e.preventDefault(); setDragOver(side); }}
        onDragLeave={() => setDragOver(null)}
        onDrop={(e) => onDrop(e, side)}
        className={`group relative cursor-pointer overflow-hidden rounded-2xl border-2 bg-card p-0 transition-all ${
          dragOver === side ? "border-primary scale-[1.01]"
          : filled ? "border-success/50"
          : isActive ? "border-primary/60" : "border-border hover:border-primary/40"
        }`}
      >
        {/* corner badge */}
        <div className="absolute left-3 top-3 z-10 inline-flex items-center gap-1 rounded-full bg-background/90 px-2 py-0.5 text-[10px] font-bold text-foreground shadow-sm backdrop-blur">
          <span className={`inline-block h-1.5 w-1.5 rounded-full ${filled ? "bg-success" : "bg-muted-foreground/50"}`} />
          {title}
        </div>
        {filled && (
          <div className="absolute right-3 top-3 z-10 flex gap-1">
            <button
              onClick={(e) => { e.stopPropagation(); setEditing({ file: (side === "front" ? front! : back!).file, side }); }}
              className="rounded-full bg-foreground/80 p-1.5 text-background backdrop-blur transition hover:bg-foreground"
            ><Crop className="h-3 w-3" /></button>
            <button
              onClick={(e) => { e.stopPropagation(); side === "front" ? setFront(null) : setBack(null); }}
              className="rounded-full bg-foreground/80 p-1.5 text-background backdrop-blur transition hover:bg-destructive hover:text-destructive-foreground"
            ><X className="h-3 w-3" /></button>
          </div>
        )}

        <div className="relative aspect-[1.586/1] w-full bg-gradient-to-br from-muted/40 to-muted/10">
          {filled ? (
            <img src={data!.url} alt={title} className="h-full w-full object-cover" />
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-center">
              {/* ID card outline */}
              <svg className="absolute inset-4 h-[calc(100%-2rem)] w-[calc(100%-2rem)] text-border" viewBox="0 0 100 63" preserveAspectRatio="none" fill="none">
                <rect x="1" y="1" width="98" height="61" rx="4" stroke="currentColor" strokeWidth="0.5" strokeDasharray="2 2" />
              </svg>
              <div className="relative grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary">
                <ImagePlus className="h-5 w-5" />
              </div>
              <div className="relative px-3">
                <div className="text-xs font-semibold">{subtitle}</div>
                <div className="mt-0.5 text-[10px] text-muted-foreground">ট্যাপ বা ড্র্যাগ</div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  // ───────────────────────── MAIN ─────────────────────────
  return (
    <div className="max-w-full overflow-hidden space-y-3.5 sm:space-y-5">
      {/* Hero */}
      <div className="relative overflow-hidden rounded-xl border border-border bg-card p-3 sm:rounded-2xl sm:p-5">
        <div className="absolute right-0 top-0 h-24 w-24 -translate-y-6 translate-x-6 rounded-full bg-primary/10 blur-2xl" />
        <div className="relative flex items-start gap-2.5 sm:gap-3">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-foreground text-background sm:h-10 sm:w-10 sm:rounded-xl">
            <ScanLine className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-sm font-bold sm:text-lg">
              {singleSide ? "জন্ম নিবন্ধন স্ক্যান" : "NID / জন্ম নিবন্ধন স্ক্যান"}
            </h2>
            <p className="line-clamp-2 text-[11px] leading-snug text-muted-foreground sm:text-xs">
              ছবি যোগ করুন — AI অটো-ক্রপ, enhance ও তথ্য পড়ে দিবে।
            </p>
          </div>
        </div>
        <div className="mt-3 sm:mt-4"><Stepper step={step} /></div>
      </div>

      {/* Capture grid */}
      <div className={`grid grid-cols-1 gap-2.5 ${singleSide ? "" : "sm:grid-cols-2"}`}>
        <CaptureCard side="front" title={singleSide ? "সনদ" : "সামনের পাশ"} subtitle={singleSide ? "জন্ম নিবন্ধন সনদ" : "NID সামনের পাশ"} data={front} />
        {!singleSide && <CaptureCard side="back" title="পেছনের পাশ" subtitle="ঐচ্ছিক" data={back} />}
      </div>

      {/* Hidden inputs */}
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => onPick(e.target.files)} />
      <input ref={galleryRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => onPick(e.target.files)} />

      {/* Progress */}
      {enhancing && stage && (
        <div className="rounded-xl border border-primary/30 bg-primary/5 p-2.5 sm:rounded-2xl sm:p-3">
          <div className="flex items-center gap-2 text-xs font-medium text-primary">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>{STAGE_LABEL[stage]}</span>
          </div>
          <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-primary/10">
            <div className="h-full rounded-full bg-primary transition-all duration-300" style={{ width: `${STAGE_PCT[stage]}%` }} />
          </div>
        </div>
      )}

      {/* Source chooser — segmented */}
      <div className="rounded-xl border border-border bg-card p-1.5 sm:rounded-2xl sm:p-2">
        <div className="grid grid-cols-2 gap-1 sm:grid-cols-4">
          <SourceBtn icon={<Camera className="h-4 w-4" />} label="ক্যামেরা" onClick={() => cameraRef.current?.click()} disabled={enhancing} />
          <SourceBtn icon={<UploadIcon className="h-4 w-4" />} label="গ্যালারি" onClick={() => galleryRef.current?.click()} />
          <QrUploadBridge
            purpose={`${qrPurpose}-front`}
            label={singleSide ? "ফোন QR" : "ফোন → সামনে"}
            onUploaded={async (url) => {
              try {
                const r = await fetch(url); const blob = await r.blob();
                const f = new File([blob], `phone-front-${Date.now()}.jpg`, { type: blob.type || "image/jpeg" });
                await accept(f, "front"); toast.success("সামনের পাশ যুক্ত হয়েছে");
              } catch { toast.error("ছবি লোড করা যায়নি"); }
            }}
            onCleared={() => setFront(null)}
          />
          {!singleSide && (
            <QrUploadBridge
              purpose={`${qrPurpose}-back`}
              label="ফোন → পেছনে"
              onUploaded={async (url) => {
                try {
                  const r = await fetch(url); const blob = await r.blob();
                  const f = new File([blob], `phone-back-${Date.now()}.jpg`, { type: blob.type || "image/jpeg" });
                  await accept(f, "back"); toast.success("পেছনের পাশ যুক্ত হয়েছে");
                } catch { toast.error("ছবি লোড করা যায়নি"); }
              }}
              onCleared={() => setBack(null)}
            />
          )}
        </div>
      </div>

      {/* Feature row */}
      <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
        <Feat icon={<Zap className="h-3.5 w-3.5" />} label="AI Enhance" />
        <Feat icon={<Crop className="h-3.5 w-3.5" />} label="Auto Crop" />
        <Feat icon={<ShieldCheck className="h-3.5 w-3.5" />} label="Secure" />
      </div>

      {/* Editor */}
      {editing && (
        <ImageEditor
          file={editing.file}
          onCancel={() => setEditing(null)}
          onSave={async (f) => {
            const url = await fileToDataUrl(f);
            if (editing.side === "front") setFront({ file: f, url });
            else setBack({ file: f, url });
            setEditing(null);
          }}
        />
      )}

      {/* Sticky CTA */}
      <div className="sticky bottom-0 z-10 -mx-3.5 grid grid-cols-[auto_1fr] gap-2 border-t border-border bg-card/95 px-3.5 pb-1 pt-2.5 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:px-0 sm:pb-0">
        <button onClick={reset} disabled={!front && !back} className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2 text-sm font-medium hover:bg-muted/50 disabled:opacity-40 sm:rounded-xl sm:px-4 sm:py-2.5">
          <X className="h-4 w-4" /> রিসেট
        </button>
        <button onClick={scan} disabled={scanning || (!front && !back)}
          className="group inline-flex items-center justify-center gap-1.5 rounded-lg bg-foreground px-3 py-2 text-sm font-bold text-background shadow-lg transition hover:opacity-90 disabled:opacity-40 sm:gap-2 sm:rounded-xl sm:px-5 sm:py-2.5">
          {scanning ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanLine className="h-4 w-4" />}
          {scanning ? "পড়া হচ্ছে..." : "স্ক্যান শুরু করুন"}
          {!scanning && <ChevronRight className="h-4 w-4 transition group-hover:translate-x-0.5" />}
        </button>
      </div>
    </div>
  );
}

function Stepper({ step }: { step: number }) {
  const steps = [
    { n: 1, label: "ছবি যোগ" },
    { n: 2, label: "স্ক্যান" },
    { n: 3, label: "রিভিউ" },
  ];
  return (
    <div className="grid grid-cols-3 gap-1.5 sm:flex sm:items-center">
      {steps.map((s, i) => {
        const active = step >= s.n;
        return (
          <div key={s.n} className="flex min-w-0 items-center justify-center gap-1 sm:flex-1 sm:justify-start sm:gap-1.5">
            <div className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] font-bold transition ${active ? "bg-foreground text-background" : "bg-muted text-muted-foreground"}`}>
              {step > s.n ? <Check className="h-3 w-3" /> : s.n}
            </div>
            <span className={`min-w-0 truncate text-[11px] font-medium ${active ? "text-foreground" : "text-muted-foreground"}`}>{s.label}</span>
            {i < steps.length - 1 && (
              <div className={`hidden h-px flex-1 sm:block ${step > s.n ? "bg-foreground" : "bg-border"}`} />
            )}
          </div>
        );
      })}
    </div>
  );
}

function SourceBtn({ icon, label, onClick, disabled }: { icon: React.ReactNode; label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button onClick={onClick} disabled={disabled}
      className="inline-flex min-w-0 items-center justify-center gap-1 rounded-lg px-1.5 py-2 text-[11px] font-semibold transition hover:bg-muted disabled:opacity-50 sm:gap-1.5 sm:rounded-xl sm:px-2 sm:text-sm">
      <span className="shrink-0 text-primary">{icon}</span>
      <span className="truncate">{label}</span>
    </button>
  );
}

function Feat({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <div className="flex min-w-0 items-center justify-center gap-1 rounded-lg bg-muted/40 px-1.5 py-1.5 text-[10px] font-medium text-muted-foreground sm:px-2 sm:text-xs">
      <span className="shrink-0 text-primary">{icon}</span>
      <span className="truncate">{label}</span>
    </div>
  );
}

type FieldStatus = "extracted" | "edited" | "missing";

function ReviewField({ label, value, onChange, className = "", textarea, status }: {
  label: string; value?: string; onChange: (v: string) => void;
  className?: string; textarea?: boolean; status?: FieldStatus;
}) {
  const ring =
    status === "missing" ? "border-warning/60 bg-warning/5 focus-within:border-warning"
    : status === "edited" ? "border-primary/60 bg-primary/5 focus-within:border-primary"
    : status === "extracted" ? "border-success/50 bg-success/5 focus-within:border-success"
    : "border-border bg-background focus-within:border-primary";
  const badge =
    status === "missing" ? { txt: "পূরণ করুন", cls: "bg-warning/15 text-warning" }
    : status === "edited" ? { txt: "সম্পাদিত", cls: "bg-primary/15 text-primary" }
    : status === "extracted" ? { txt: "OCR", cls: "bg-success/15 text-success" } : null;
  return (
    <div className={className}>
      <div className="mb-1 flex items-center justify-between gap-2">
        <label className="block text-xs font-medium text-muted-foreground">{label}</label>
        {badge && <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium ${badge.cls}`}>{badge.txt}</span>}
      </div>
      {textarea ? (
        <textarea value={value || ""} onChange={(e) => onChange(e.target.value)} rows={2}
          placeholder={status === "missing" ? "এখানে লিখুন…" : undefined}
          className={`w-full rounded-lg border px-3 py-2 text-sm outline-none transition sm:rounded-xl ${ring}`} />
      ) : (
        <input value={value || ""} onChange={(e) => onChange(e.target.value)}
          placeholder={status === "missing" ? "এখানে লিখুন…" : undefined}
          className={`w-full rounded-lg border px-3 py-2 text-sm outline-none transition sm:rounded-xl ${ring}`} />
      )}
    </div>
  );
}
