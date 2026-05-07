import { useRef, useState } from "react";
import { Camera, Upload as UploadIcon, Loader2, X, ScanLine, Image as ImageIcon, Check, Pencil, ArrowLeft } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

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
}: {
  onResult?: (r: NidScanResult) => void;
  saveToDb?: boolean;
  source?: string;
  requireReview?: boolean;
}) {
  const [front, setFront] = useState<{ file: File; url: string } | null>(null);
  const [back, setBack] = useState<{ file: File; url: string } | null>(null);
  const [scanning, setScanning] = useState(false);
  const [dragOver, setDragOver] = useState<Side | null>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const [target, setTarget] = useState<Side>("front");
  const [review, setReview] = useState<NidScanResult | null>(null);
  const [saving, setSaving] = useState(false);

  const accept = async (file: File, side: Side) => {
    const url = await fileToDataUrl(file);
    if (side === "front") setFront({ file, url });
    else setBack({ file, url });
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

  const reset = () => { setFront(null); setBack(null); };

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
            raw: data.data,
            source,
          });
        }
      }

      toast.success("তথ্য পাওয়া গেছে");
      onResult?.(d);
    } catch (e: any) {
      toast.error(e.message || "OCR ব্যর্থ");
    } finally {
      setScanning(false);
    }
  };

  const Slot = ({ side, label, data }: { side: Side; label: string; data: { url: string } | null }) => (
    <div
      onDragOver={(e) => { e.preventDefault(); setDragOver(side); }}
      onDragLeave={() => setDragOver(null)}
      onDrop={(e) => onDrop(e, side)}
      className={`relative rounded-2xl border-2 border-dashed p-3 text-center transition ${
        dragOver === side ? "border-primary bg-primary/10" : "border-border bg-muted/20"
      }`}
    >
      <div className="mb-2 text-xs font-semibold text-muted-foreground">{label}</div>
      {data ? (
        <div className="relative">
          <img src={data.url} alt={label} className="mx-auto max-h-40 rounded-lg object-contain" />
          <button
            onClick={() => (side === "front" ? setFront(null) : setBack(null))}
            className="absolute right-1 top-1 rounded-full bg-black/60 p-1 text-white hover:bg-black/80"
            aria-label="remove"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : (
        <button
          onClick={() => { setTarget(side); galleryRef.current?.click(); }}
          className="flex h-32 w-full flex-col items-center justify-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
        >
          <ImageIcon className="h-7 w-7" />
          <span>ছবি যোগ করুন বা ড্র্যাগ করুন</span>
        </button>
      )}
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Slot side="front" label="সামনের পাশ" data={front} />
        <Slot side="back" label="পেছনের পাশ (ঐচ্ছিক)" data={back} />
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

      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => { setTarget(front ? "back" : "front"); cameraRef.current?.click(); }}
          className="inline-flex items-center gap-2 rounded-lg border border-border bg-background px-4 py-2 text-sm font-medium hover:bg-muted/50"
        >
          <Camera className="h-4 w-4" /> ক্যামেরা
        </button>
        <button
          onClick={() => { setTarget(front ? "back" : "front"); galleryRef.current?.click(); }}
          className="inline-flex items-center gap-2 rounded-lg border border-border bg-background px-4 py-2 text-sm font-medium hover:bg-muted/50"
        >
          <UploadIcon className="h-4 w-4" /> গ্যালারি
        </button>
        {(front || back) && (
          <button onClick={reset} className="inline-flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-sm hover:bg-muted/50">
            <X className="h-4 w-4" /> রিসেট
          </button>
        )}
        <button
          onClick={scan}
          disabled={scanning || (!front && !back)}
          className="ml-auto inline-flex items-center gap-2 rounded-lg bg-success px-5 py-2 text-sm font-semibold text-white shadow-card hover:opacity-90 disabled:opacity-50"
        >
          {scanning ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanLine className="h-4 w-4" />}
          {scanning ? "পড়া হচ্ছে..." : "স্ক্যান করুন"}
        </button>
      </div>
    </div>
  );
}
