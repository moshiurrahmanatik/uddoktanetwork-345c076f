import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Cropper, { type Area } from "react-easy-crop";
import { RotateCw, RotateCcw, Check, X, Loader2, Maximize2, ZoomIn, RefreshCw } from "lucide-react";

async function getCroppedFile(
  src: string,
  area: Area,
  rotation: number,
  name: string,
): Promise<File> {
  const img = await new Promise<HTMLImageElement>((res, rej) => {
    const i = new Image();
    i.crossOrigin = "anonymous";
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = src;
  });
  const rad = (rotation * Math.PI) / 180;
  const sin = Math.abs(Math.sin(rad));
  const cos = Math.abs(Math.cos(rad));
  const bw = img.width * cos + img.height * sin;
  const bh = img.width * sin + img.height * cos;

  const rc = document.createElement("canvas");
  rc.width = bw; rc.height = bh;
  const rx = rc.getContext("2d")!;
  rx.translate(bw / 2, bh / 2);
  rx.rotate(rad);
  rx.drawImage(img, -img.width / 2, -img.height / 2);

  const out = document.createElement("canvas");
  out.width = Math.max(1, Math.round(area.width));
  out.height = Math.max(1, Math.round(area.height));
  out.getContext("2d")!.drawImage(rc, area.x, area.y, area.width, area.height, 0, 0, out.width, out.height);

  return new Promise<File>((res) => {
    out.toBlob((b) => res(new File([b || new Blob()], name, { type: "image/jpeg" })), "image/jpeg", 0.92);
  });
}

type AspectKey = "free" | "1:1" | "3:4" | "4:3" | "nid";
const ASPECTS: { key: AspectKey; label: string; value: number | undefined }[] = [
  { key: "free", label: "ফ্রি", value: undefined },
  { key: "nid", label: "NID", value: 85 / 54 },
  { key: "1:1", label: "1:1", value: 1 },
  { key: "3:4", label: "3:4", value: 3 / 4 },
  { key: "4:3", label: "4:3", value: 4 / 3 },
];

export function ImageEditor({
  file,
  onCancel,
  onSave,
}: {
  file: File;
  onCancel: () => void;
  onSave: (f: File) => void;
}) {
  const [src] = useState(() => URL.createObjectURL(file));
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [aspectKey, setAspectKey] = useState<AspectKey>("free");
  const [area, setArea] = useState<Area | null>(null);
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState<"crop" | "zoom" | "rotate">("crop");
  const [mounted, setMounted] = useState(false);

  const aspect = ASPECTS.find((a) => a.key === aspectKey)?.value;

  const onComplete = useCallback((_: Area, px: Area) => setArea(px), []);

  useEffect(() => {
    setMounted(true);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
      URL.revokeObjectURL(src);
    };
  }, [src]);

  const close = () => { URL.revokeObjectURL(src); onCancel(); };

  const save = async () => {
    if (!area) return;
    setSaving(true);
    try {
      const f = await getCroppedFile(src, area, rotation, file.name.replace(/\.[^.]+$/, "") + "-edited.jpg");
      onSave(f);
    } finally {
      setSaving(false);
      URL.revokeObjectURL(src);
    }
  };

  const reset = () => { setRotation(0); setZoom(1); setCrop({ x: 0, y: 0 }); setAspectKey("free"); };

  const editor = (
    <div
      className="fixed flex flex-col overflow-hidden bg-black overscroll-none"
      style={{
        top: "var(--visual-viewport-top, 0px)",
        left: "var(--visual-viewport-left, 0px)",
        width: "var(--visual-viewport-width, 100vw)",
        height: "var(--visual-viewport-height, 100dvh)",
        zIndex: 2147483647,
      }}
      role="dialog"
      aria-modal="true"
    >
      {/* Top bar */}
      <div
        className="grid shrink-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 border-b border-white/10 px-2 py-1.5 text-white sm:px-3 sm:py-2"
        style={{ paddingTop: "max(0.5rem, env(safe-area-inset-top))" }}
      >
        <button onClick={close} className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-2 text-sm font-medium hover:bg-white/10 sm:px-3">
          <X className="h-5 w-5" /> বাতিল
        </button>
        <div className="min-w-0 truncate text-center text-xs font-semibold opacity-80">ছবি এডিট</div>
        <button
          onClick={save}
          disabled={saving || !area}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-success px-2.5 py-2 text-sm font-bold text-white shadow-lg disabled:opacity-50 sm:gap-1.5 sm:px-4"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} সংরক্ষণ
        </button>
      </div>

      {/* Cropper canvas */}
      <div className="relative min-h-0 flex-1 touch-none">
        <Cropper
          image={src}
          crop={crop}
          zoom={zoom}
          minZoom={1}
          maxZoom={5}
          rotation={rotation}
          aspect={aspect}
          objectFit="contain"
          showGrid
          onCropChange={setCrop}
          onZoomChange={setZoom}
          onRotationChange={setRotation}
          onCropComplete={onComplete}
          restrictPosition={false}
        />
      </div>

      {/* Bottom controls */}
      <div
        className="max-h-[45%] shrink-0 overflow-y-auto overscroll-contain border-t border-white/10 bg-black/90 text-white backdrop-blur"
        style={{ paddingBottom: "max(0.5rem, env(safe-area-inset-bottom))" }}
      >
        {/* Tab content */}
        <div className="min-h-[58px] px-2 pb-2 pt-2 sm:min-h-[68px] sm:px-4 sm:pt-3">
          {tab === "crop" && (
            <div className="flex snap-x items-center gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {ASPECTS.map((a) => (
                <button
                  key={a.key}
                  onClick={() => setAspectKey(a.key)}
                  className={`shrink-0 snap-start rounded-full px-3 py-2 text-xs font-semibold transition ${
                    aspectKey === a.key ? "bg-primary text-primary-foreground" : "bg-white/10 text-white hover:bg-white/20"
                  }`}
                >
                  {a.label}
                </button>
              ))}
              <button
                onClick={reset}
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/10 px-3 py-2 text-xs font-semibold hover:bg-white/20"
              >
                <RefreshCw className="h-3.5 w-3.5" /> রিসেট
              </button>
            </div>
          )}

          {tab === "zoom" && (
            <div className="flex items-center gap-2 px-1 sm:gap-3">
              <button onClick={() => setZoom((z) => Math.max(1, +(z - 0.1).toFixed(2)))} className="rounded-lg bg-white/10 px-3 py-2 text-base font-bold hover:bg-white/20">−</button>
              <input
                type="range" min={1} max={5} step={0.05}
                value={zoom}
                onChange={(e) => setZoom(+e.target.value)}
                className="flex-1 h-2 accent-primary"
              />
              <button onClick={() => setZoom((z) => Math.min(5, +(z + 0.1).toFixed(2)))} className="rounded-lg bg-white/10 px-3 py-2 text-base font-bold hover:bg-white/20">+</button>
              <span className="w-12 text-right text-xs tabular-nums">{zoom.toFixed(2)}x</span>
            </div>
          )}

          {tab === "rotate" && (
            <div className="space-y-2">
              <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
                <button onClick={() => setRotation((r) => r - 90)} className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white/10 px-2.5 py-2 text-sm font-semibold hover:bg-white/20 sm:px-3">
                  <RotateCcw className="h-4 w-4" /> -90°
                </button>
                <input
                  type="range" min={-180} max={180} step={1}
                  value={rotation}
                  onChange={(e) => setRotation(+e.target.value)}
                  className="flex-1 h-2 accent-primary"
                />
                <button onClick={() => setRotation((r) => r + 90)} className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white/10 px-2.5 py-2 text-sm font-semibold hover:bg-white/20 sm:px-3">
                  <RotateCw className="h-4 w-4" /> +90°
                </button>
              </div>
              <div className="text-center text-xs tabular-nums opacity-70">{rotation}°</div>
            </div>
          )}
        </div>

        {/* Tab switcher - big touch targets */}
        <div className="grid grid-cols-3 border-t border-white/10">
          <TabBtn active={tab === "crop"} onClick={() => setTab("crop")} icon={<Maximize2 className="h-5 w-5" />} label="ক্রপ" />
          <TabBtn active={tab === "zoom"} onClick={() => setTab("zoom")} icon={<ZoomIn className="h-5 w-5" />} label="জুম" />
          <TabBtn active={tab === "rotate"} onClick={() => setTab("rotate")} icon={<RotateCw className="h-5 w-5" />} label="রোটেট" />
        </div>
      </div>
    </div>
  );

  if (!mounted) return null;
  return createPortal(editor, document.body);
}

function TabBtn({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string }) {
  return (
    <button
      onClick={onClick}
      className={`flex flex-col items-center justify-center gap-0.5 py-3 text-[11px] font-semibold transition ${
        active ? "bg-white/10 text-primary" : "text-white/80 hover:bg-white/5"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}
