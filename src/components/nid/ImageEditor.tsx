import { useCallback, useState } from "react";
import Cropper, { type Area } from "react-easy-crop";
import { RotateCw, RotateCcw, Check, X, Loader2 } from "lucide-react";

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
  out.width = area.width; out.height = area.height;
  out.getContext("2d")!.drawImage(rc, area.x, area.y, area.width, area.height, 0, 0, area.width, area.height);

  return new Promise<File>((res) => {
    out.toBlob((b) => res(new File([b || new Blob()], name, { type: "image/jpeg" })), "image/jpeg", 0.92);
  });
}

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
  const [area, setArea] = useState<Area | null>(null);
  const [saving, setSaving] = useState(false);

  const onComplete = useCallback((_: Area, px: Area) => setArea(px), []);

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

  return (
    <div className="fixed inset-0 z-[100] flex flex-col bg-black/90">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3 text-white">
        <div className="text-sm font-semibold">ছবি এডিট করুন (ক্রপ ও রোটেট)</div>
        <button onClick={() => { URL.revokeObjectURL(src); onCancel(); }} className="rounded-full p-1.5 hover:bg-white/10"><X className="h-5 w-5" /></button>
      </div>

      <div className="relative flex-1">
        <Cropper
          image={src}
          crop={crop}
          zoom={zoom}
          rotation={rotation}
          aspect={undefined}
          onCropChange={setCrop}
          onZoomChange={setZoom}
          onRotationChange={setRotation}
          onCropComplete={onComplete}
          restrictPosition={false}
        />
      </div>

      <div className="space-y-3 border-t border-white/10 bg-black/60 p-3 text-white">
        <div className="flex items-center gap-3">
          <span className="w-14 text-xs">জুম</span>
          <input type="range" min={1} max={4} step={0.05} value={zoom} onChange={(e) => setZoom(+e.target.value)} className="flex-1 accent-primary" />
        </div>
        <div className="flex items-center gap-3">
          <span className="w-14 text-xs">রোটেট</span>
          <input type="range" min={-180} max={180} step={1} value={rotation} onChange={(e) => setRotation(+e.target.value)} className="flex-1 accent-primary" />
          <span className="w-10 text-right text-xs tabular-nums">{rotation}°</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => setRotation((r) => r - 90)} className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-3 py-1.5 text-sm hover:bg-white/20"><RotateCcw className="h-4 w-4" /> -90°</button>
          <button onClick={() => setRotation((r) => r + 90)} className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-3 py-1.5 text-sm hover:bg-white/20"><RotateCw className="h-4 w-4" /> +90°</button>
          <button onClick={() => { setRotation(0); setZoom(1); setCrop({ x: 0, y: 0 }); }} className="rounded-lg bg-white/10 px-3 py-1.5 text-sm hover:bg-white/20">রিসেট</button>
          <div className="ml-auto flex gap-2">
            <button onClick={() => { URL.revokeObjectURL(src); onCancel(); }} className="rounded-lg border border-white/20 px-4 py-1.5 text-sm hover:bg-white/10">বাতিল</button>
            <button onClick={save} disabled={saving || !area} className="inline-flex items-center gap-1.5 rounded-lg bg-success px-4 py-1.5 text-sm font-semibold hover:opacity-90 disabled:opacity-50">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} সংরক্ষণ
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
