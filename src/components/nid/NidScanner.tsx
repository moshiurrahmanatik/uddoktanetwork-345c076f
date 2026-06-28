import { useRef, useState } from "react";
import { Camera, Upload as UploadIcon, Loader2, X, ScanLine, Image as ImageIcon, Check, Pencil, ArrowLeft, Sparkles, AlertCircle, Crop } from "lucide-react";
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
  const [editing2, setEditing2] = useState<{ file: File; side: Side } | null>(null);
  const [dragOver, setDragOver] = useState<Side | null>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const [target, setTarget] = useState<Side>("front");
  const [review, setReview] = useState<NidScanResult | null>(null);
  const [original, setOriginal] = useState<NidScanResult | null>(null);
  const [saving, setSaving] = useState(false);

  const accept = async (file: File, side: Side) => {
    setEnhancing(true);
    setStage("loading");
    let processed = file;
    try {
      processed = await autoScanFile(file, (s) => setStage(s));
    } catch { /* keep original */ }
    setEnhancing(false);
    setStage(null);
    const url = await fileToDataUrl(processed);
    if (side === "front") setFront({ file: processed, url });
    else setBack({ file: processed, url });
  };


  const onPick = async (files: FileList | null) => {
    if (!files?.length) return;
    const arr = Array.from(files).slice(0, 2);
    if (arr.length === 1) {
      await accept(arr[0], target);
    } else {
      await accept(arr[0], "front");
      await accept(arr[1], "back");
    }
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
          name: d.name || null,
          parent_name: d.parent_name || null,
          date_of_birth: d.date_of_birth || null,
          nid: d.nid || null,
          address: d.address || null,
          raw: raw ?? d,
          source,
        });
      }
    }
    onResult?.(d);
  };

  const scan = async () => {
    if (!front && !back) {
      toast.error("কমপক্ষে একটি ছবি যোগ করুন");
      return;
    }
    setScanning(true);
    try {
      const images = [front?.url, back?.url].filter(Boolean) as string[];
      const { data, error } = await supabase.functions.invoke("nid-ocr", { body: { images } });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      const d = (data.data || {}) as NidScanResult;

      toast.success("তথ্য পাওয়া গেছে — রিভিউ করুন");
      if (requireReview) {
        setReview({ ...d, raw: data.data });
        setOriginal({ ...d });
      } else {
        await persistAndEmit(d, data.data);
      }
    } catch (e: any) {
      toast.error(e.message || "OCR ব্যর্থ");
    } finally {
      setScanning(false);
    }
  };

  const confirmReview = async () => {
    if (!review) return;
    setSaving(true);
    try {
      const { raw, ...clean } = review;
      await persistAndEmit(clean, raw);
      setReview(null);
      setFront(null);
      setBack(null);
    } catch (e: any) {
      toast.error(e.message || "সংরক্ষণ ব্যর্থ");
    } finally {
      setSaving(false);
    }
  };

  if (review) {
    const set = (k: keyof NidScanResult, v: string) => setReview((p) => p ? { ...p, [k]: v } : p);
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
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <Pencil className="h-4 w-4 shrink-0 text-primary" />
            <h3 className="min-w-0 truncate font-semibold">তথ্য রিভিউ ও সম্পাদনা</h3>
          </div>
          <button onClick={() => { setReview(null); setOriginal(null); }} className="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-3.5 w-3.5" /> পুনরায় স্ক্যান
          </button>
        </div>

        <div className="flex flex-wrap gap-2 rounded-xl border border-success/30 bg-success/5 p-2.5 text-[11px] sm:p-3 sm:text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-success/15 px-2.5 py-1 font-medium text-success">
            <Sparkles className="h-3.5 w-3.5" /> {extractedCount} টি ফিল্ড পাওয়া গেছে
          </span>
          {missingCount > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-warning/15 px-2.5 py-1 font-medium text-warning">
              <AlertCircle className="h-3.5 w-3.5" /> {missingCount} টি ফিল্ড পাওয়া যায়নি
            </span>
          )}
          <span className="w-full text-muted-foreground sm:ml-auto sm:w-auto">প্রতিটি ফিল্ড যাচাই করে সংরক্ষণ করুন</span>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3">
          {fields.map((f) => {
            const orig = (original?.[f.key] as string) || "";
            const cur = (review[f.key] as string) || "";
            const status: "extracted" | "edited" | "missing" =
              !orig ? "missing" : orig !== cur ? "edited" : "extracted";
            return (
              <ReviewField
                key={f.key}
                label={f.label}
                value={cur}
                onChange={(v) => set(f.key, v)}
                className={f.full ? "sm:col-span-2" : ""}
                textarea={f.textarea}
                status={status}
              />
            );
          })}
        </div>

        <div className="sticky bottom-0 -mx-3 grid grid-cols-2 gap-2 border-t border-border bg-card px-3 pb-1 pt-3 sm:static sm:mx-0 sm:flex sm:justify-end sm:bg-transparent sm:px-0 sm:pb-0">
          <button onClick={() => { setReview(null); setOriginal(null); }} className="rounded-lg border border-border px-4 py-2.5 text-sm hover:bg-muted/50 sm:py-2">বাতিল</button>
          <button
            onClick={confirmReview}
            disabled={saving}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-success px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50 sm:py-2"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            {saving ? "সংরক্ষণ..." : "নিশ্চিত করুন"}
          </button>
        </div>
      </div>
    );
  }

  const Slot = ({ side, label, data }: { side: Side; label: string; data: { url: string } | null }) => (
    <div
      onDragOver={(e) => { e.preventDefault(); setDragOver(side); }}
      onDragLeave={() => setDragOver(null)}
      onDrop={(e) => onDrop(e, side)}
      className={`relative overflow-hidden rounded-[1.35rem] border-2 border-dashed p-3 text-center transition sm:p-4 ${
        dragOver === side ? "border-primary bg-primary/10" : "border-border bg-muted/10"
      }`}
    >
      <div className="mb-2 flex min-w-0 items-center justify-center gap-1.5 text-sm font-bold text-muted-foreground">
        <span>{label}</span>
        {enhancing && <Loader2 className="h-3 w-3 animate-spin text-primary" />}
      </div>
      {data ? (
        <div className="relative">
          <img src={data.url} alt={label} className="mx-auto max-h-48 w-full rounded-xl object-contain sm:max-h-56" />
          <div className="absolute right-1 top-1 flex gap-1">
            <button
              onClick={() => setEditing2({ file: (side === "front" ? front! : back!).file, side })}
              className="rounded-full bg-black/60 p-1 text-white hover:bg-black/80"
              aria-label="edit"
              title="ক্রপ / রোটেট"
            >
              <Crop className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => (side === "front" ? setFront(null) : setBack(null))}
              className="rounded-full bg-black/60 p-1 text-white hover:bg-black/80"
              aria-label="remove"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => { setTarget(side); galleryRef.current?.click(); }}
          className="flex h-44 w-full flex-col items-center justify-center gap-2 text-sm text-muted-foreground hover:text-foreground sm:h-52"
        >
          <ImageIcon className="h-10 w-10" />
          <span>ছবি যোগ করুন বা ড্র্যাগ করুন</span>
        </button>
      )}

    </div>
  );

  return (
      <div className="space-y-4 sm:space-y-5">
      <div className={`grid grid-cols-1 gap-2.5 sm:gap-3 ${singleSide ? "" : "sm:grid-cols-2"}`}>
        <Slot side="front" label={singleSide ? "জন্ম নিবন্ধন সনদের ছবি" : "সামনের পাশ"} data={front} />
        {!singleSide && <Slot side="back" label="পেছনের পাশ (ঐচ্ছিক)" data={back} />}
      </div>

      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => onPick(e.target.files)}
      />
      <input
        ref={galleryRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => onPick(e.target.files)}
      />

      {enhancing && stage && (
        <div className="rounded-xl border border-primary/30 bg-primary/5 p-3">
          <div className="flex items-center gap-2 text-xs font-medium text-primary">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>{STAGE_LABEL[stage]}</span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-primary/10">
            <div
              className="h-full bg-primary transition-all duration-300"
              style={{ width: `${({ loading: 15, reading: 35, detecting: 55, cropping: 75, enhancing: 92, done: 100 } as const)[stage]}%` }}
            />
          </div>
        </div>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-2 rounded-2xl bg-primary/5 px-3 py-3 text-[11px] leading-relaxed text-primary sm:text-xs">
        <div className="flex min-w-0 items-start gap-1.5">
        <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>অটো-স্ক্যান: ছবি যোগ করলে কার্ডের প্রান্ত খুঁজে ক্রপ ও enhance হবে।</span>
        </div>
        <div className="flex min-w-0 items-start gap-1.5">
          <Crop className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>প্রিভিউর ক্রপ আইকনে ক্লিক করে ম্যানুয়ালি এডিট করা যাবে।</span>
        </div>
      </div>

      {editing2 && (
        <ImageEditor
          file={editing2.file}
          onCancel={() => setEditing2(null)}
          onSave={async (f) => {
            const url = await fileToDataUrl(f);
            if (editing2.side === "front") setFront({ file: f, url });
            else setBack({ file: f, url });
            setEditing2(null);
          }}
        />
      )}
      <div className="sticky bottom-0 z-10 -mx-4 grid w-auto grid-cols-2 gap-2 border-t border-border bg-card/95 px-4 pb-1 pt-3 backdrop-blur sm:static sm:mx-0 sm:grid-cols-4 sm:border-0 sm:bg-transparent sm:px-0 sm:pb-0 sm:pt-0">
        <button
          onClick={() => { setTarget(singleSide ? "front" : (front ? "back" : "front")); cameraRef.current?.click(); }}
          disabled={enhancing}
          className="inline-flex min-w-0 items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-2 py-3 text-xs font-medium hover:bg-muted/50 disabled:opacity-50 sm:py-2.5 sm:text-sm"
        >
          {enhancing ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" /> : <Camera className="h-4 w-4 shrink-0" />}
          <span className="truncate">ক্যামেরা</span>
        </button>
        <button
          onClick={() => { setTarget(singleSide ? "front" : (front ? "back" : "front")); galleryRef.current?.click(); }}
          className="inline-flex min-w-0 items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-2 py-3 text-xs font-medium hover:bg-muted/50 sm:py-2.5 sm:text-sm"
        >
          <UploadIcon className="h-4 w-4 shrink-0" />
          <span className="truncate">গ্যালারি</span>
        </button>
        <QrUploadBridge
          purpose={`${qrPurpose}-front`}
          label={singleSide ? "ফোন → QR" : "ফোন → সামনে"}
          onUploaded={async (url) => {
            try {
              const r = await fetch(url);
              const blob = await r.blob();
              const f = new File([blob], `phone-front-${Date.now()}.jpg`, { type: blob.type || "image/jpeg" });
              await accept(f, "front");
              toast.success("সামনের পাশ যুক্ত হয়েছে");
            } catch {
              toast.error("ছবি লোড করা যায়নি");
            }
          }}
          onCleared={() => setFront(null)}
        />
        {!singleSide && (
          <QrUploadBridge
            purpose={`${qrPurpose}-back`}
            label="ফোন → পেছনে"
            onUploaded={async (url) => {
              try {
                const r = await fetch(url);
                const blob = await r.blob();
                const f = new File([blob], `phone-back-${Date.now()}.jpg`, { type: blob.type || "image/jpeg" });
                await accept(f, "back");
                toast.success("পেছনের পাশ যুক্ত হয়েছে");
              } catch {
                toast.error("ছবি লোড করা যায়নি");
              }
            }}
            onCleared={() => setBack(null)}
          />
        )}
      </div>

      <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2">
        {(front || back) ? (
          <button onClick={reset} className="inline-flex min-w-0 items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-3 py-2.5 text-sm hover:bg-muted/50">
            <X className="h-4 w-4 shrink-0" /> <span className="truncate">রিসেট</span>
          </button>
        ) : <div className="hidden sm:block" />}
        <button
          onClick={scan}
          disabled={scanning || (!front && !back)}
          className="inline-flex min-w-0 items-center justify-center gap-2 rounded-lg bg-success px-5 py-2.5 text-sm font-semibold text-white shadow-card hover:opacity-90 disabled:opacity-50"
        >
          {scanning ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" /> : <ScanLine className="h-4 w-4 shrink-0" />}
          <span className="truncate">{scanning ? "পড়া হচ্ছে..." : "স্ক্যান করুন"}</span>
        </button>
      </div>
    </div>
  );
}

type FieldStatus = "extracted" | "edited" | "missing";

function ReviewField({ label, value, onChange, className = "", textarea, status }: { label: string; value?: string; onChange: (v: string) => void; className?: string; textarea?: boolean; status?: FieldStatus }) {
  const ring =
    status === "missing"
      ? "border-warning/60 bg-warning/5 focus-within:border-warning"
      : status === "edited"
      ? "border-primary/60 bg-primary/5 focus-within:border-primary"
      : status === "extracted"
      ? "border-success/50 bg-success/5 focus-within:border-success"
      : "border-border bg-background focus-within:border-primary";
  const badge =
    status === "missing" ? { txt: "পাওয়া যায়নি — পূরণ করুন", cls: "bg-warning/15 text-warning" }
    : status === "edited" ? { txt: "সম্পাদিত", cls: "bg-primary/15 text-primary" }
    : status === "extracted" ? { txt: "OCR থেকে", cls: "bg-success/15 text-success" }
    : null;
  return (
    <div className={className}>
      <div className="mb-1 flex items-center justify-between gap-2">
        <label className="block text-xs font-medium text-muted-foreground">{label}</label>
        {badge && (
          <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium ${badge.cls}`}>
            {badge.txt}
          </span>
        )}
      </div>
      {textarea ? (
        <textarea
          value={value || ""}
          onChange={(e) => onChange(e.target.value)}
          rows={2}
          placeholder={status === "missing" ? "এখানে লিখুন…" : undefined}
          className={`w-full rounded-lg border px-3 py-2 text-sm outline-none transition ${ring}`}
        />
      ) : (
        <input
          value={value || ""}
          onChange={(e) => onChange(e.target.value)}
          placeholder={status === "missing" ? "এখানে লিখুন…" : undefined}
          className={`w-full rounded-lg border px-3 py-2 text-sm outline-none transition ${ring}`}
        />
      )}
    </div>
  );
}
