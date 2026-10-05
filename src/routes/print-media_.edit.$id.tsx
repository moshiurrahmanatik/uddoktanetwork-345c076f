import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Download, Printer, Plus, Trash2, Type, Loader2, Bold, AlignLeft, AlignCenter, AlignRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { toBnDigits } from "@/lib/utils";
import { saveMyFile } from "@/lib/my-files";

export const Route = createFileRoute("/print-media_/edit/$id")({
  head: () => ({
    meta: [
      { title: "পোস্টার এডিটর — প্রিন্ট মিডিয়া | উদ্যোক্তা নেটওয়ার্ক" },
      { name: "description", content: "টেমপ্লেটের উপর নিজের নাম, ঠিকানা, তারিখ লিখে পোস্টার এডিট করে ডাউনলোড ও প্রিন্ট করুন।" },
      { property: "og:title", content: "পোস্টার এডিটর — উদ্যোক্তা নেটওয়ার্ক" },
      { property: "og:description", content: "টেমপ্লেটে নিজের তথ্য বসিয়ে পোস্টার তৈরি করুন।" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PosterEditor,
});

type Tpl = {
  id: string;
  title: string;
  category: string;
  image_url: string;
  storage_path: string | null;
  price: number;
  downloads: number;
  layers?: Layer[] | null;
};

type Layer = {
  id: number;
  text: string;
  x: number; // 0-1 (কেন্দ্র বিন্দু)
  y: number; // 0-1
  size: number; // ক্যানভাস প্রস্থের শতাংশ
  color: string;
  bold: boolean;
  align: "left" | "center" | "right";
};

const BUCKET = "print-templates";
const COLORS = ["#ffffff", "#000000", "#facc15", "#ef4444", "#22c55e", "#3b82f6", "#f97316", "#e879f9"];
const FONT = `"Hind Siliguri", "Noto Sans Bengali", "SolaimanLipi", sans-serif`;

let lid = 1;
const newLayer = (text = "নতুন লেখা", y = 0.5): Layer => ({
  id: lid++, text, x: 0.5, y, size: 5, color: "#ffffff", bold: true, align: "center",
});

function PosterEditor() {
  const { id } = Route.useParams();
  const [tpl, setTpl] = useState<Tpl | null>(null);
  const [imgUrl, setImgUrl] = useState("");
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [layers, setLayers] = useState<Layer[]>([]);
  const [sel, setSel] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ id: number; dx: number; dy: number } | null>(null);

  // টেমপ্লেট লোড
  useEffect(() => {
    (async () => {
      const { data, error } = await supabase.from("print_templates").select("*").eq("id", id).maybeSingle();
      if (error || !data) { toast.error("টেমপ্লেট পাওয়া যায়নি"); setLoading(false); return; }
      const t = data as Tpl;
      setTpl(t);
      // টেমপ্লেটের আগে থেকে থাকা লেখাগুলো এডিটযোগ্য লেয়ার হিসেবে বসানো
      if (Array.isArray(t.layers) && t.layers.length > 0) {
        const ls = t.layers.map((l, i) => ({ ...l, id: i + 1 }));
        lid = ls.length + 1;
        setLayers(ls);
      }
      const path = t.storage_path || t.image_url;
      const { data: s } = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600);
      if (s?.signedUrl) setImgUrl(s.signedUrl);
      setLoading(false);
    })();
  }, [id]);

  // ছবি লোড
  useEffect(() => {
    if (!imgUrl) return;
    const im = new Image();
    im.crossOrigin = "anonymous";
    im.onload = async () => { try { await document.fonts.ready; } catch { /* noop */ } setImg(im); };
    im.onerror = () => toast.error("ছবি লোড হয়নি");
    im.src = imgUrl;
  }, [imgUrl]);

  const draw = useCallback(() => {
    const cv = canvasRef.current;
    if (!cv || !img) return;
    cv.width = img.naturalWidth;
    cv.height = img.naturalHeight;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(img, 0, 0);
    for (const l of layers) {
      const px = (l.size / 100) * cv.width;
      ctx.font = `${l.bold ? "700" : "400"} ${px}px ${FONT}`;
      ctx.textAlign = l.align;
      ctx.textBaseline = "middle";
      const x = l.x * cv.width;
      const y = l.y * cv.height;
      // হালকা ছায়া যাতে লেখা পড়া যায়
      ctx.shadowColor = "rgba(0,0,0,0.55)";
      ctx.shadowBlur = px * 0.12;
      ctx.fillStyle = l.color;
      const lines = l.text.split("\n");
      lines.forEach((line, i) => {
        ctx.fillText(line, x, y + (i - (lines.length - 1) / 2) * px * 1.25);
      });
      ctx.shadowBlur = 0;
      // নির্বাচিত লেয়ারে ড্যাশ বক্স
      if (l.id === sel) {
        const w = Math.max(...lines.map((s) => ctx.measureText(s).width), 10);
        const h = lines.length * px * 1.25;
        const bx = l.align === "center" ? x - w / 2 : l.align === "right" ? x - w : x;
        ctx.strokeStyle = "#7c3aed";
        ctx.lineWidth = Math.max(2, cv.width / 400);
        ctx.setLineDash([10, 8]);
        ctx.strokeRect(bx - 10, y - h / 2 - 10, w + 20, h + 20);
        ctx.setLineDash([]);
      }
    }
  }, [img, layers, sel]);

  useEffect(() => { draw(); }, [draw]);

  // ক্যানভাসে ক্লিক/ড্র্যাগ
  const toFrac = (e: React.PointerEvent) => {
    const cv = canvasRef.current!;
    const r = cv.getBoundingClientRect();
    return { fx: (e.clientX - r.left) / r.width, fy: (e.clientY - r.top) / r.height };
  };

  const hitLayer = (fx: number, fy: number): Layer | null => {
    const cv = canvasRef.current;
    if (!cv) return null;
    const ctx = cv.getContext("2d");
    if (!ctx) return null;
    for (let i = layers.length - 1; i >= 0; i--) {
      const l = layers[i];
      const px = (l.size / 100) * cv.width;
      ctx.font = `${l.bold ? "700" : "400"} ${px}px ${FONT}`;
      const lines = l.text.split("\n");
      const w = Math.max(...lines.map((s) => ctx.measureText(s).width), 10) / cv.width;
      const h = (lines.length * px * 1.25) / cv.height;
      const bx = l.align === "center" ? l.x - w / 2 : l.align === "right" ? l.x - w : l.x;
      if (fx >= bx - 0.02 && fx <= bx + w + 0.02 && fy >= l.y - h / 2 - 0.02 && fy <= l.y + h / 2 + 0.02) return l;
    }
    return null;
  };

  const onDown = (e: React.PointerEvent) => {
    const { fx, fy } = toFrac(e);
    const hit = hitLayer(fx, fy);
    if (hit) {
      setSel(hit.id);
      dragRef.current = { id: hit.id, dx: hit.x - fx, dy: hit.y - fy };
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
    } else setSel(null);
  };
  const onMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    const { fx, fy } = toFrac(e);
    setLayers((ls) => ls.map((l) => l.id === d.id ? {
      ...l,
      x: Math.min(1, Math.max(0, fx + d.dx)),
      y: Math.min(1, Math.max(0, fy + d.dy)),
    } : l));
  };
  const onUp = () => { dragRef.current = null; };

  const upd = (lid2: number, patch: Partial<Layer>) =>
    setLayers((ls) => ls.map((l) => l.id === lid2 ? { ...l, ...patch } : l));

  const removeLayer = (lid2: number) => {
    setLayers((ls) => ls.filter((l) => l.id !== lid2));
    if (sel === lid2) setSel(null);
  };

  const renderPng = (): string | null => {
    const cv = canvasRef.current;
    if (!cv || !img) return null;
    // নির্বাচন বক্স ছাড়া রেন্ডার
    const off = document.createElement("canvas");
    off.width = cv.width; off.height = cv.height;
    const ctx = off.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0);
    for (const l of layers) {
      const px = (l.size / 100) * off.width;
      ctx.font = `${l.bold ? "700" : "400"} ${px}px ${FONT}`;
      ctx.textAlign = l.align;
      ctx.textBaseline = "middle";
      ctx.shadowColor = "rgba(0,0,0,0.55)";
      ctx.shadowBlur = px * 0.12;
      ctx.fillStyle = l.color;
      const lines = l.text.split("\n");
      lines.forEach((line, i) => {
        ctx.fillText(line, l.x * off.width, l.y * off.height + (i - (lines.length - 1) / 2) * px * 1.25);
      });
      ctx.shadowBlur = 0;
    }
    return off.toDataURL("image/jpeg", 0.92);
  };

  const download = () => {
    const url = renderPng();
    if (!url) return;
    const a = document.createElement("a");
    a.href = url;
    a.download = `${tpl?.title || "poster"}-edited.jpg`;
    a.click();
    if (tpl) supabase.from("print_templates").update({ downloads: tpl.downloads + 1 }).eq("id", tpl.id).then(() => {});
    saveMyFile("print_media", tpl?.title || "পোস্টার", url);
    toast.success("ডাউনলোড শুরু হয়েছে");
  };

  const print = () => {
    const url = renderPng();
    if (!url) return;
    const w = window.open("", "_blank");
    if (!w) { toast.error("পপআপ ব্লক হয়েছে"); return; }
    w.document.write(`<html><head><title>${tpl?.title || "poster"}</title><style>@page{size:A4;margin:8mm}body{margin:0;display:flex;justify-content:center}img{max-width:100%;max-height:280mm}</style></head><body><img src="${url}" onload="setTimeout(()=>{window.print();window.close()},300)"/></body></html>`);
    w.document.close();
  };

  const selLayer = layers.find((l) => l.id === sel) || null;

  return (
    <div className="mx-auto max-w-7xl space-y-4 p-4">
      {/* টপবার */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-gradient-to-r from-fuchsia-600 to-indigo-700 p-4 text-white shadow">
        <Link to="/print-media">
          <Button size="sm" variant="secondary" className="bg-white/15 text-white hover:bg-white/25">
            <ArrowLeft className="mr-1 h-4 w-4" /> প্রিন্ট মিডিয়া
          </Button>
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-bold">{tpl?.title || "পোস্টার এডিটর"}</h1>
          <p className="text-xs text-white/80">লেখায় ক্লিক করে টেনে সারান, ডান পাশে তথ্য বদলান</p>
        </div>
        <Button size="sm" variant="secondary" onClick={print} className="bg-white/15 text-white hover:bg-white/25">
          <Printer className="mr-1 h-4 w-4" /> প্রিন্ট
        </Button>
        <Button size="sm" onClick={download} className="bg-white text-purple-700 hover:bg-white/90">
          <Download className="mr-1 h-4 w-4" /> ডাউনলোড
        </Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        {/* ক্যানভাস */}
        <div ref={wrapRef} className="flex items-start justify-center rounded-2xl bg-muted/60 p-3">
          {loading || !img ? (
            <div className="flex h-96 items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-purple-600" /></div>
          ) : (
            <canvas
              ref={canvasRef}
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              className="max-h-[75vh] w-auto max-w-full cursor-move touch-none rounded-lg shadow-lg"
            />
          )}
        </div>

        {/* ডান প্যানেল — আপনার তথ্য দিন */}
        <div className="space-y-3">
          <div className="rounded-2xl border bg-card p-4">
            <h2 className="mb-3 flex items-center gap-2 font-semibold"><Type className="h-4 w-4 text-purple-600" /> আপনার তথ্য দিন</h2>
            <Button size="sm" variant="outline" className="mb-3 w-full" onClick={() => {
              const l = newLayer(`লেখা ${toBnDigits(layers.length + 1)}`, 0.3 + (layers.length % 5) * 0.12);
              setLayers((ls) => [...ls, l]);
              setSel(l.id);
            }}>
              <Plus className="mr-1 h-4 w-4" /> নতুন লেখা যোগ করুন
            </Button>

            {layers.length === 0 && (
              <p className="rounded-lg bg-accent/60 p-3 text-xs text-muted-foreground">
                উপরের বাটনে চাপ দিয়ে লেখা যোগ করুন — যেমন আপনার নাম, দোকানের নাম, ঠিকানা, তারিখ। তারপর ক্যানভাসে টেনে জায়গা ঠিক করুন।
              </p>
            )}

            <div className="max-h-[55vh] space-y-3 overflow-y-auto pr-1">
              {layers.map((l) => (
                <div key={l.id}
                  onClick={() => setSel(l.id)}
                  className={`rounded-xl border p-3 transition ${sel === l.id ? "border-purple-500 bg-purple-50/50 dark:bg-purple-950/20" : "bg-background"}`}>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-semibold text-muted-foreground">লেখা {toBnDigits(layers.indexOf(l) + 1)}</span>
                    <button onClick={(e) => { e.stopPropagation(); removeLayer(l.id); }}
                      className="rounded p-1 text-destructive hover:bg-destructive/10" aria-label="মুছুন">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <Textarea value={l.text} rows={2}
                    onChange={(e) => upd(l.id, { text: e.target.value })}
                    className="mb-2 text-sm" placeholder="এখানে লিখুন…" />
                  <div className="mb-2 flex items-center gap-2">
                    <span className="text-[11px] text-muted-foreground">সাইজ</span>
                    <input type="range" min={1.5} max={15} step={0.5} value={l.size}
                      onChange={(e) => upd(l.id, { size: parseFloat(e.target.value) })}
                      className="flex-1 accent-purple-600" />
                    <span className="w-8 text-right text-[11px]">{toBnDigits(l.size)}%</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {COLORS.map((c) => (
                      <button key={c} onClick={() => upd(l.id, { color: c })}
                        className={`h-6 w-6 rounded-full border-2 ${l.color === c ? "border-purple-600 ring-2 ring-purple-300" : "border-black/10"}`}
                        style={{ backgroundColor: c }} aria-label={c} />
                    ))}
                    <label className="relative h-6 w-6 cursor-pointer overflow-hidden rounded-full border-2 border-dashed border-purple-400" title="কাস্টম রং">
                      <input type="color" value={l.color} onChange={(e) => upd(l.id, { color: e.target.value })}
                        className="absolute inset-0 cursor-pointer opacity-0" />
                      <span className="flex h-full w-full items-center justify-center text-[10px] font-bold text-purple-600">+</span>
                    </label>
                    <div className="ml-auto flex gap-1">
                      <button onClick={() => upd(l.id, { bold: !l.bold })}
                        className={`rounded p-1.5 ${l.bold ? "bg-purple-600 text-white" : "bg-accent"}`} aria-label="বোল্ড">
                        <Bold className="h-3.5 w-3.5" />
                      </button>
                      {([["left", AlignLeft], ["center", AlignCenter], ["right", AlignRight]] as const).map(([a, Icon]) => (
                        <button key={a} onClick={() => upd(l.id, { align: a })}
                          className={`rounded p-1.5 ${l.align === a ? "bg-purple-600 text-white" : "bg-accent"}`} aria-label={a}>
                          <Icon className="h-3.5 w-3.5" />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {selLayer && (
            <p className="rounded-lg bg-purple-50 p-2 text-center text-xs text-purple-700 dark:bg-purple-950/40 dark:text-purple-300">
              নির্বাচিত লেখাটি ক্যানভাসে টেনে সারাতে পারেন
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
