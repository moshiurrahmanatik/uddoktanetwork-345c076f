import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Upload, Download, Printer, X, RotateCw, FlipHorizontal, RotateCcw, BookUser, Images, Stamp, Plane, Flag, Globe, Baby, Contact, Sparkles, Palette } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { toast } from "sonner";
import { toBnDigits } from "@/lib/utils";
import { saveMyFile } from "@/lib/my-files";

export const Route = createFileRoute("/manual-editor")({
  head: () => ({
    meta: [
      { title: "ম্যানুয়াল ফটো এডিটর — ফ্রি পাসপোর্ট সাইজ ছবি | উদ্যোক্তা নেটওয়ার্ক" },
      { name: "description", content: "নিজে হাতে ছবি ক্রপ, ঘোরানো, উজ্জ্বলতা ঠিক করে পাসপোর্ট/ডুয়াল/ভিসা সাইজে 4R বা A4 প্রিন্ট শিট বানান — সম্পূর্ণ ফ্রি।" },
      { property: "og:title", content: "ম্যানুয়াল ফটো এডিটর — উদ্যোক্তা নেটওয়ার্ক" },
      { property: "og:description", content: "ফ্রি ম্যানুয়াল এডিটর: ক্রপ, ঘোরানো, উজ্জ্বলতা ও প্রিন্ট শিট।" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ManualEditorPage,
});

const DPI = 300;
const mm = (v: number) => Math.round((v / 25.4) * DPI);

const SIZES: { id: string; short: string; w: number; h: number; icon: LucideIcon }[] = [
  { id: "passport", short: "পাসপোর্ট", w: 40, h: 50, icon: BookUser },
  { id: "dual", short: "ডুয়াল", w: 40, h: 50, icon: Images },
  { id: "stamp", short: "স্ট্যাম্প", w: 20, h: 25, icon: Stamp },
  { id: "epass", short: "ই-পাস", w: 25, h: 30, icon: Plane },
  { id: "visa-us", short: "ভিসা US", w: 51, h: 51, icon: Flag },
  { id: "visa-bd", short: "ভিসা BD", w: 35, h: 45, icon: Globe },
  { id: "birth", short: "জন্ম", w: 30, h: 40, icon: Baby },
  { id: "id", short: "আইডি", w: 35, h: 45, icon: Contact },
];
const PAPERS = [
  { id: "4r", label: "4R (৪×৬ ইঞ্চি)", w: 101.6, h: 152.4 },
  { id: "a4", label: "A4", w: 210, h: 297 },
];
const BORDERS = ["#ffffff", "#000000", "#cccccc", "#1e3a8a"];

type Adj = { zoom: number; ox: number; oy: number; rot: number; flip: boolean; bright: number; contrast: number; sat: number };
const DEF: Adj = { zoom: 1, ox: 0, oy: 0, rot: 0, flip: false, bright: 100, contrast: 100, sat: 100 };

function render(canvas: HTMLCanvasElement, w: number, h: number, img: HTMLImageElement | null, a: Adj, border?: string) {
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, w, h);
  if (!img) return;
  const rotated = a.rot % 180 !== 0;
  const iw = rotated ? img.height : img.width, ih = rotated ? img.width : img.height;
  const s = Math.max(w / iw, h / ih) * a.zoom;
  ctx.save();
  ctx.filter = `brightness(${a.bright}%) contrast(${a.contrast}%) saturate(${a.sat}%)`;
  ctx.translate(w / 2 + (a.ox / 100) * w, h / 2 + (a.oy / 100) * h);
  ctx.rotate((a.rot * Math.PI) / 180);
  if (a.flip) ctx.scale(-1, 1);
  ctx.drawImage(img, (-img.width * s) / 2, (-img.height * s) / 2, img.width * s, img.height * s);
  ctx.restore();
  if (border) { ctx.strokeStyle = border; ctx.lineWidth = Math.max(2, w * 0.012); ctx.strokeRect(0, 0, w, h); }
}

function ManualEditorPage() {
  const [size, setSize] = useState(SIZES[0]);
  const isDual = size.id === "dual";
  const [srcs, setSrcs] = useState<[string | null, string | null]>([null, null]);
  const imgs = useRef<[HTMLImageElement | null, HTMLImageElement | null]>([null, null]);
  const [adj, setAdj] = useState<[Adj, Adj]>([DEF, DEF]);
  const [slot, setSlot] = useState<0 | 1>(0);
  const [paper, setPaper] = useState(PAPERS[0]);
  const [copies, setCopies] = useState(8);
  const [border, setBorder] = useState<string | null>(null);
  const prev = [useRef<HTMLCanvasElement>(null), useRef<HTMLCanvasElement>(null)];
  const [tick, setTick] = useState(0);

  const a = adj[slot];
  const setA = (p: Partial<Adj>) => setAdj((o) => { const n = [...o] as [Adj, Adj]; n[slot] = { ...n[slot], ...p }; return n; });

  useEffect(() => {
    [0, 1].forEach((i) => {
      const c = prev[i].current; if (!c) return;
      render(c, 360, Math.round((360 * size.h) / size.w), imgs.current[i], adj[i], border ?? undefined);
    });
  }, [adj, size, srcs, border, tick]); // eslint-disable-line react-hooks/exhaustive-deps

  function pick(files: FileList | null | undefined, start: 0 | 1) {
    if (!files?.length) return;
    const list = Array.from(files).slice(0, isDual ? 2 : 1);
    list.forEach((f, k) => {
      const i = (start + k) as 0 | 1;
      if (!f.type.startsWith("image/")) return toast.error("শুধু ছবি ফাইল দিন");
      const url = URL.createObjectURL(f);
      const img = new Image();
      img.onload = () => { imgs.current[i] = img; setTick((t) => t + 1); };
      img.src = url;
      setSrcs((o) => { const n = [...o] as typeof o; n[i] = url; return n; });
      setAdj((o) => { const n = [...o] as [Adj, Adj]; n[i] = DEF; return n; });
    });
  }
  function clear(i: 0 | 1) {
    imgs.current[i] = null;
    setSrcs((o) => { const n = [...o] as typeof o; n[i] = null; return n; });
  }

  const full = (i: 0 | 1) => { const c = document.createElement("canvas"); render(c, mm(size.w), mm(size.h), imgs.current[i], adj[i], border ?? undefined); return c; };

  function downloadOne() {
    [0, 1].slice(0, isDual ? 2 : 1).forEach((i) => {
      if (!imgs.current[i]) return;
      const l = document.createElement("a");
      l.href = full(i as 0 | 1).toDataURL("image/jpeg", 0.95);
      l.download = `photo-${size.id}${isDual ? `-${i + 1}` : ""}.jpg`; l.click();
      saveMyFile("manual_photo", `ম্যানুয়াল এডিট — ${size.short}`, l.href);
    });
  }

  function buildSheet() {
    const one = full(0);
    const two = isDual && imgs.current[1] ? full(1) : null;
    const sheet = document.createElement("canvas");
    sheet.width = mm(paper.w); sheet.height = mm(paper.h);
    const ctx = sheet.getContext("2d")!;
    ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, sheet.width, sheet.height);
    const gap = mm(3), margin = mm(5);
    const cols = Math.max(1, Math.floor((sheet.width - margin * 2 + gap) / (one.width + gap)));
    const rows = Math.max(1, Math.floor((sheet.height - margin * 2 + gap) / (one.height + gap)));
    const n = Math.min(copies, cols * rows);
    for (let i = 0; i < n; i++) {
      const x = margin + (i % cols) * (one.width + gap), y = margin + Math.floor(i / cols) * (one.height + gap);
      ctx.drawImage(two && i % 2 === 1 ? two : one, x, y);
      ctx.strokeStyle = "#cccccc"; ctx.lineWidth = 2; ctx.strokeRect(x, y, one.width, one.height);
    }
    if (copies > cols * rows) toast.message(`এই কাগজে সর্বোচ্চ ${toBnDigits(cols * rows)}টি ছবি ধরে`);
    return sheet.toDataURL("image/jpeg", 0.95);
  }
  function downloadSheet() { if (!imgs.current[0]) return toast.error("আগে ছবি দিন"); const l = document.createElement("a"); l.href = buildSheet(); l.download = `print-sheet-${paper.id}.jpg`; l.click(); }
  function printSheet() {
    if (!imgs.current[0]) return toast.error("আগে ছবি দিন");
    const url = buildSheet(); const w = window.open("", "_blank");
    if (!w) return toast.error("পপআপ ব্লক — অনুমতি দিন");
    w.document.write(`<html><head><title>Print</title><style>@page{size:${paper.w}mm ${paper.h}mm;margin:0}body{margin:0}img{width:${paper.w}mm;height:${paper.h}mm;display:block}</style></head><body><img src="${url}" onload="setTimeout(()=>{window.print()},200)"/></body></html>`);
    w.document.close();
  }

  const tile = (on: boolean) => `flex flex-col items-center justify-center gap-1 rounded-lg border p-1.5 text-[10px] leading-tight transition ${on ? "border-primary bg-primary/10 text-primary font-semibold ring-2 ring-primary/30" : "border-border bg-card hover:bg-muted"}`;
  const head = (t: string) => <div className="border-l-4 border-primary pl-2 text-sm font-semibold">{t}</div>;
  const sl = (label: string, v: number, min: number, max: number, on: (n: number) => void, step = 1) => (
    <div className="space-y-1.5"><Label className="text-xs">{label}</Label><Slider value={[v]} min={min} max={max} step={step} onValueChange={([n]) => on(n)} /></div>
  );

  const slotView = (i: 0 | 1, title: string) => (
    <div className="relative flex min-h-[300px] flex-1 flex-col items-center justify-center rounded-xl border-2 border-dashed border-background/30 p-3">
      {srcs[i] ? (
        <>
          <button onClick={() => clear(i)} className="absolute right-2 top-2 rounded-full bg-destructive p-1 text-destructive-foreground" aria-label="মুছুন"><X className="h-4 w-4" /></button>
          <canvas ref={prev[i]} onClick={() => setSlot(i)} className={`max-h-[420px] w-auto max-w-full cursor-pointer rounded bg-background shadow ${isDual && slot === i ? "ring-4 ring-primary" : ""}`} />
          <div className="mt-2 text-xs text-background/70">{title}</div>
        </>
      ) : (
        <label className="flex cursor-pointer flex-col items-center gap-2 text-center text-background">
          <Upload className="h-8 w-8 opacity-70" />
          <div className="text-sm font-semibold">{title}</div>
          <div className="text-xs opacity-70">{isDual ? "একসাথে দুটি ছবিও বাছাই করতে পারেন" : "ক্লিক করে ছবি বাছাই করুন"}</div>
          <span className="rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground">ছবি আপলোড করুন</span>
          <input type="file" accept="image/*" multiple={isDual} className="hidden" onChange={(e) => pick(e.target.files, i)} />
        </label>
      )}
    </div>
  );

  return (
    <div className="space-y-4 p-3 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold">ম্যানুয়াল ফটো এডিটর</h1>
          <p className="text-xs text-muted-foreground">নিজে হাতে ক্রপ, ঘোরানো ও রং ঠিক করুন — সম্পূর্ণ ফ্রি, কোনো টাকা কাটবে না।</p>
        </div>
        <Button asChild variant="outline" size="sm"><Link to="/photo-editor"><Sparkles className="mr-1 h-4 w-4" />AI ফটো এডিটর</Link></Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-[280px_1fr_280px]">
        <Card className="space-y-4 p-4">
          {head("ছবির সাইজ")}
          <div className="grid grid-cols-4 gap-1.5">
            {SIZES.map((s) => (
              <button key={s.id} className={tile(size.id === s.id)} onClick={() => { setSize(s); setSlot(0); }}>
                <s.icon className="h-4 w-4" /><span>{toBnDigits(`${s.w}×${s.h}`)}</span><span>{s.short}</span>
              </button>
            ))}
          </div>
          {head("ঘোরানো ও উল্টানো")}
          <div className="grid grid-cols-3 gap-2">
            <Button variant="outline" size="sm" onClick={() => setA({ rot: (a.rot + 270) % 360 })}><RotateCcw className="h-4 w-4" /></Button>
            <Button variant="outline" size="sm" onClick={() => setA({ rot: (a.rot + 90) % 360 })}><RotateCw className="h-4 w-4" /></Button>
            <Button variant={a.flip ? "default" : "outline"} size="sm" onClick={() => setA({ flip: !a.flip })}><FlipHorizontal className="h-4 w-4" /></Button>
          </div>
          {head("রং ও আলো")}
          {sl("উজ্জ্বলতা", a.bright, 50, 150, (n) => setA({ bright: n }))}
          {sl("কনট্রাস্ট", a.contrast, 50, 150, (n) => setA({ contrast: n }))}
          {sl("রঙের গাঢ়তা", a.sat, 0, 200, (n) => setA({ sat: n }))}
          {head("ছবির বর্ডার")}
          <div className="flex items-center gap-2">
            <button className={`h-8 w-8 rounded border text-xs ${!border ? "ring-2 ring-primary" : ""}`} onClick={() => setBorder(null)}>✕</button>
            {BORDERS.map((c) => <button key={c} className={`h-8 w-8 rounded border ${border === c ? "ring-2 ring-primary" : ""}`} style={{ background: c }} onClick={() => setBorder(c)} />)}
            <label className="flex h-8 w-8 cursor-pointer items-center justify-center rounded border"><Palette className="h-4 w-4" /><input type="color" className="sr-only" onChange={(e) => setBorder(e.target.value)} /></label>
          </div>
          <Button variant="ghost" size="sm" className="w-full" onClick={() => setA(DEF)}>সব আগের মতো করুন</Button>
        </Card>

        <div className="flex flex-col gap-3 rounded-2xl bg-foreground p-4">
          <div className="flex flex-1 flex-col gap-3 md:flex-row">
            {slotView(0, isDual ? "বাম দিকের ছবি" : "একটি ছবি আপলোড করুন")}
            {isDual && slotView(1, "ডান দিকের ছবি")}
          </div>
          {isDual && <p className="text-center text-xs text-background/70">যে ছবিটি ঠিক করতে চান সেটিতে ক্লিক করুন — এখন: {slot === 0 ? "বামের ছবি" : "ডানের ছবি"}</p>}
        </div>

        <Card className="space-y-4 p-4">
          {head("ক্রপ ঠিক করুন")}
          {sl("জুম", a.zoom, 1, 3, (n) => setA({ zoom: n }), 0.01)}
          {sl("ডানে-বামে", a.ox, -50, 50, (n) => setA({ ox: n }))}
          {sl("উপরে-নিচে", a.oy, -50, 50, (n) => setA({ oy: n }))}
          <Button className="w-full" onClick={downloadOne} disabled={!srcs[0] && !srcs[1]}><Download className="mr-1 h-4 w-4" />JPG ডাউনলোড</Button>
          {head("প্রিন্ট শিট")}
          <div className="grid grid-cols-2 gap-2">
            {PAPERS.map((p) => <Button key={p.id} size="sm" variant={paper.id === p.id ? "default" : "outline"} onClick={() => setPaper(p)}>{p.label}</Button>)}
          </div>
          {sl(`কপি: ${toBnDigits(copies)}`, copies, 1, 40, setCopies)}
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" onClick={downloadSheet}><Download className="mr-1 h-4 w-4" />শিট</Button>
            <Button onClick={printSheet}><Printer className="mr-1 h-4 w-4" />প্রিন্ট</Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
