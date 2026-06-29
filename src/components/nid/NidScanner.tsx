import { useRef, useState } from "react";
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
  IdCard,
  RotateCcw,
  Smartphone,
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
  loading: 15,
  reading: 35,
  detecting: 55,
  cropping: 75,
  enhancing: 92,
  done: 100,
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
    } catch {
      /* keep original */
    }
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

  const reset = () => {
    setFront(null);
    setBack(null);
    setReview(null);
  };

  const persistAndEmit = async (d: NidScanResult, raw: any) => {
    if (saveToDb) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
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
      <div className="space-y-4">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <Pencil className="h-4 w-4 shrink-0 text-primary" />
            <h3 className="min-w-0 truncate font-semibold">তথ্য রিভিউ ও সম্পাদনা</h3>
          </div>
          <button
            onClick={() => {
              setReview(null);
              setOriginal(null);
            }}
            className="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> পুনরায় স্ক্যান
          </button>
        </div>

        <div className="flex flex-wrap gap-2 rounded-2xl border border-success/30 bg-success/5 p-3 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-success/15 px-2.5 py-1 font-medium text-success">
            <Sparkles className="h-3.5 w-3.5" /> {extractedCount} টি ফিল্ড পাওয়া গেছে
          </span>
          {missingCount > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-warning/15 px-2.5 py-1 font-medium text-warning">
              <AlertCircle className="h-3.5 w-3.5" /> {missingCount} টি ফিল্ড পাওয়া যায়নি
            </span>
          )}
          <span className="w-full text-muted-foreground sm:ml-auto sm:w-auto">
            প্রতিটি ফিল্ড যাচাই করে সংরক্ষণ করুন
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
          <button
            onClick={() => {
              setReview(null);
              setOriginal(null);
            }}
            className="rounded-xl border border-border px-4 py-2.5 text-sm hover:bg-muted/50"
          >
            বাতিল
          </button>
          <button
            onClick={confirmReview}
            disabled={saving}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-success px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            {saving ? "সংরক্ষণ..." : "নিশ্চিত করুন"}
          </button>
        </div>
      </div>
    );
  }

  // ───────────────────────── SLOT (NEW DESIGN) ─────────────────────────
  const Slot = ({
    side,
    label,
    hint,
    data,
  }: {
    side: Side;
    label: string;
    hint: string;
    data: { url: string } | null;
  }) => {
    const filled = !!data;
    return (
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(side);
        }}
        onDragLeave={() => setDragOver(null)}
        onDrop={(e) => onDrop(e, side)}
        className={`group relative overflow-hidden rounded-3xl border bg-gradient-to-br from-card to-muted/20 p-3 shadow-sm transition-all ${
          dragOver === side
            ? "border-primary ring-2 ring-primary/30"
            : filled
            ? "border-success/40"
            : "border-dashed border-border hover:border-primary/50"
        }`}
      >
        {/* Header chip */}
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary">
            <IdCard className="h-3.5 w-3.5" />
            <span className="truncate">{label}</span>
          </div>
          {filled && (
            <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-2 py-0.5 text-[10px] font-semibold text-success">
              <Check className="h-3 w-3" /> যুক্ত হয়েছে
            </span>
          )}
        </div>

        {filled ? (
          <div className="relative">
            <div className="aspect-[1.586/1] w-full overflow-hidden rounded-2xl bg-black/5">
              <img src={data!.url} alt={label} className="h-full w-full object-cover" />
            </div>
            <div className="absolute right-2 top-2 flex gap-1.5">
              <button
                onClick={() =>
                  setEditing({ file: (side === "front" ? front! : back!).file, side })
                }
                className="rounded-full bg-black/70 p-1.5 text-white shadow-lg backdrop-blur transition hover:bg-black/90"
                aria-label="edit"
                title="ক্রপ / রোটেট"
              >
                <Crop className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => (side === "front" ? setFront(null) : setBack(null))}
                className="rounded-full bg-black/70 p-1.5 text-white shadow-lg backdrop-blur transition hover:bg-destructive"
                aria-label="remove"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <button
            onClick={() => {
              setTarget(side);
              galleryRef.current?.click();
            }}
            className="relative flex aspect-[1.586/1] w-full flex-col items-center justify-center gap-2 rounded-2xl bg-muted/30 text-center transition group-hover:bg-primary/5"
          >
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-primary/15 to-primary/5 text-primary">
              <IdCard className="h-6 w-6" />
            </div>
            <div className="px-2">
              <div className="text-sm font-semibold">{hint}</div>
              <div className="mt-0.5 text-[11px] text-muted-foreground">
                ট্যাপ করুন বা ছবি ড্র্যাগ করুন
              </div>
            </div>
          </button>
        )}
      </div>
    );
  };

  // ───────────────────────── MAIN VIEW ─────────────────────────
  return (
    <div className="space-y-5">
      {/* Hero header */}
      <div className="relative overflow-hidden rounded-3xl border border-primary/20 bg-gradient-to-br from-primary/10 via-primary/5 to-transparent p-4 sm:p-5">
        <div className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-primary/10 blur-2xl" />
        <div className="relative flex items-start gap-3">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-primary to-primary/70 text-primary-foreground shadow-lg">
            <ScanLine className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-base font-bold sm:text-lg">
              {singleSide ? "জন্ম নিবন্ধন স্ক্যান" : "NID / জন্ম নিবন্ধন স্ক্যান"}
            </h2>
            <p className="text-xs text-muted-foreground sm:text-sm">
              ছবি দিন — অটো ক্রপ, enhance ও OCR হবে।
            </p>
          </div>
        </div>
      </div>

      {/* Slots */}
      <div className={`grid grid-cols-1 gap-3 ${singleSide ? "" : "sm:grid-cols-2"}`}>
        <Slot
          side="front"
          label={singleSide ? "জন্ম নিবন্ধন সনদ" : "সামনের পাশ"}
          hint={singleSide ? "সনদের ছবি" : "সামনের পাশের ছবি"}
          data={front}
        />
        {!singleSide && (
          <Slot side="back" label="পেছনের পাশ" hint="ঐচ্ছিক — পেছনের ছবি" data={back} />
        )}
      </div>

      {/* Hidden inputs */}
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

      {/* Progress */}
      {enhancing && stage && (
        <div className="rounded-2xl border border-primary/30 bg-primary/5 p-3">
          <div className="flex items-center gap-2 text-xs font-medium text-primary">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>{STAGE_LABEL[stage]}</span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-primary/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-primary to-primary/70 transition-all duration-300"
              style={{ width: `${STAGE_PCT[stage]}%` }}
            />
          </div>
        </div>
      )}

      {/* Action grid: source buttons */}
      <div>
        <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          ছবি যোগ করুন
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <ActionBtn
            icon={<Camera className="h-4 w-4" />}
            label="ক্যামেরা"
            onClick={() => {
              setTarget(singleSide ? "front" : front ? "back" : "front");
              cameraRef.current?.click();
            }}
            disabled={enhancing}
          />
          <ActionBtn
            icon={<UploadIcon className="h-4 w-4" />}
            label="গ্যালারি"
            onClick={() => {
              setTarget(singleSide ? "front" : front ? "back" : "front");
              galleryRef.current?.click();
            }}
          />
          <QrUploadBridge
            purpose={`${qrPurpose}-front`}
            label={singleSide ? "ফোন → QR" : "ফোন → সামনে"}
            onUploaded={async (url) => {
              try {
                const r = await fetch(url);
                const blob = await r.blob();
                const f = new File([blob], `phone-front-${Date.now()}.jpg`, {
                  type: blob.type || "image/jpeg",
                });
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
                  const f = new File([blob], `phone-back-${Date.now()}.jpg`, {
                    type: blob.type || "image/jpeg",
                  });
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
      </div>

      {/* Tip cards */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <Tip icon={<Sparkles className="h-3.5 w-3.5" />} text="অটো ক্রপ + enhance" />
        <Tip icon={<Crop className="h-3.5 w-3.5" />} text="ম্যানুয়াল ক্রপ/রোটেট" />
        <Tip icon={<Smartphone className="h-3.5 w-3.5" />} text="ফোন থেকে QR আপলোড" />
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
      <div className="sticky bottom-0 z-10 -mx-4 grid grid-cols-2 gap-2 border-t border-border bg-card/95 px-4 pb-1 pt-3 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:px-0 sm:pb-0">
        <button
          onClick={reset}
          disabled={!front && !back}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-4 py-2.5 text-sm font-medium hover:bg-muted/50 disabled:opacity-40"
        >
          <RotateCcw className="h-4 w-4" /> রিসেট
        </button>
        <button
          onClick={scan}
          disabled={scanning || (!front && !back)}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-success to-success/80 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-success/20 hover:opacity-95 disabled:opacity-50"
        >
          {scanning ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <ScanLine className="h-4 w-4" />
          )}
          {scanning ? "পড়া হচ্ছে..." : "স্ক্যান করুন"}
        </button>
      </div>
    </div>
  );
}

function ActionBtn({
  icon,
  label,
  onClick,
  disabled,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="inline-flex min-w-0 items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-2 py-2.5 text-xs font-semibold shadow-sm transition hover:border-primary/40 hover:bg-primary/5 disabled:opacity-50 sm:text-sm"
    >
      <span className="text-primary">{icon}</span>
      <span className="truncate">{label}</span>
    </button>
  );
}

function Tip({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <div className="flex min-w-0 items-center gap-1.5 rounded-xl bg-muted/40 px-2.5 py-2 text-[11px] text-muted-foreground">
      <span className="text-primary">{icon}</span>
      <span className="truncate">{text}</span>
    </div>
  );
}

type FieldStatus = "extracted" | "edited" | "missing";

function ReviewField({
  label,
  value,
  onChange,
  className = "",
  textarea,
  status,
}: {
  label: string;
  value?: string;
  onChange: (v: string) => void;
  className?: string;
  textarea?: boolean;
  status?: FieldStatus;
}) {
  const ring =
    status === "missing"
      ? "border-warning/60 bg-warning/5 focus-within:border-warning"
      : status === "edited"
      ? "border-primary/60 bg-primary/5 focus-within:border-primary"
      : status === "extracted"
      ? "border-success/50 bg-success/5 focus-within:border-success"
      : "border-border bg-background focus-within:border-primary";
  const badge =
    status === "missing"
      ? { txt: "পাওয়া যায়নি — পূরণ করুন", cls: "bg-warning/15 text-warning" }
      : status === "edited"
      ? { txt: "সম্পাদিত", cls: "bg-primary/15 text-primary" }
      : status === "extracted"
      ? { txt: "OCR থেকে", cls: "bg-success/15 text-success" }
      : null;
  return (
    <div className={className}>
      <div className="mb-1 flex items-center justify-between gap-2">
        <label className="block text-xs font-medium text-muted-foreground">{label}</label>
        {badge && (
          <span
            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium ${badge.cls}`}
          >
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
          className={`w-full rounded-xl border px-3 py-2 text-sm outline-none transition ${ring}`}
        />
      ) : (
        <input
          value={value || ""}
          onChange={(e) => onChange(e.target.value)}
          placeholder={status === "missing" ? "এখানে লিখুন…" : undefined}
          className={`w-full rounded-xl border px-3 py-2 text-sm outline-none transition ${ring}`}
        />
      )}
    </div>
  );
}
