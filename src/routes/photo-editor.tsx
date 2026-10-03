import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Camera, Download, Printer, Sparkles, Upload, Loader2, RotateCcw, Wallet } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { toBnDigits } from "@/lib/utils";

export const Route = createFileRoute("/photo-editor")({
  head: () => ({
    meta: [
      { title: "AI ফটো এডিটর — পাসপোর্ট ও NID সাইজ ছবি | উদ্যোক্তা নেটওয়ার্ক" },
      { name: "description", content: "AI দিয়ে ব্যাকগ্রাউন্ড ও পোশাক বদলান, পাসপোর্ট/ভিসা/NID সাইজে ক্রপ করুন এবং A4 বা 4R কাগজে প্রিন্ট শিট বানান।" },
      { property: "og:title", content: "AI ফটো এডিটর — উদ্যোক্তা নেটওয়ার্ক" },
      { property: "og:description", content: "পাসপোর্ট সাইজ ছবি, ব্যাকগ্রাউন্ড ও পোশাক বদল, প্রিন্ট শিট — এক জায়গায়।" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PhotoEditorPage,
});

const PRICE = 5;
const DPI = 300;
const mm = (v: number) => Math.round((v / 25.4) * DPI);

const SIZES = [
  { id: "passport", label: "পাসপোর্ট", w: 45, h: 55 },
  { id: "visa", label: "ভিসা (US)", w: 51, h: 51 },
  { id: "stamp", label: "স্ট্যাম্প / NID / জন্মনিবন্ধন", w: 30, h: 40 },
  { id: "id", label: "আইডি কার্ড", w: 35, h: 45 },
];

const BGS = [
  { id: "white", label: "সাদা", color: "#ffffff", prompt: "plain pure white (#FFFFFF)" },
  { id: "blue", label: "হালকা নীল", color: "#cfe3f7", prompt: "plain light blue (#CFE3F7)" },
  { id: "sky", label: "নীল", color: "#3b82f6", prompt: "plain solid blue (#3B82F6)" },
  { id: "grey", label: "ধূসর", color: "#d1d5db", prompt: "plain light grey (#D1D5DB)" },
];

const DRESSES = [
  { id: "suit", label: "কালো স্যুট ও টাই", prompt: "a formal black suit jacket with a white shirt and dark tie" },
  { id: "blazer", label: "নেভি ব্লেজার", prompt: "a navy blue blazer over a white collared shirt" },
  { id: "shirt", label: "সাদা শার্ট", prompt: "a neat white formal collared shirt" },
  { id: "panjabi", label: "পাঞ্জাবি", prompt: "a plain white traditional Bangladeshi panjabi" },
  { id: "women", label: "মেয়েদের ফরমাল", prompt: "modest formal women's attire with a plain dark blazer, keeping any existing headscarf exactly as is" },
];

const PAPERS = [
  { id: "4r", label: "4R (4×6 ইঞ্চি)", w: 101.6, h: 152.4 },
  { id: "a4", label: "A4", w: 210, h: 297 },
];

function PhotoEditorPage() {
  const qc = useQueryClient();
  const [src, setSrc] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [bg, setBg] = useState<string | null>("white");
  const [dress, setDress] = useState<string | null>(null);
  const [size, setSize] = useState(SIZES[0]);
  const [zoom, setZoom] = useState(1);
  const [ox, setOx] = useState(0);
  const [oy, setOy] = useState(0);
  const [paper, setPaper] = useState(PAPERS[0]);
  const [copies, setCopies] = useState(8);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const previewRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!src) return;
    const img = new Image();
    img.onload = () => { imgRef.current = img; draw(); };
    img.src = src;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src]);

  useEffect(() => { draw(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [size, zoom, ox, oy]);

  function renderCrop(canvas: HTMLCanvasElement, wPx: number, hPx: number) {
    const img = imgRef.current;
    canvas.width = wPx; canvas.height = hPx;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, wPx, hPx);
    if (!img) return;
    const scale = Math.max(wPx / img.width, hPx / img.height) * zoom;
    const dw = img.width * scale, dh = img.height * scale;
    const x = (wPx - dw) / 2 + (ox / 100) * dw;
    const y = (hPx - dh) / 2 + (oy / 100) * dh;
    ctx.drawImage(img, x, y, dw, dh);
  }

  function draw() {
    if (!previewRef.current) return;
    renderCrop(previewRef.current, size.w * 6, size.h * 6);
  }

  function onPick(f: File | undefined) {
    if (!f) return;
    if (!f.type.startsWith("image/")) return toast.error("শুধু ছবি ফাইল দিন");
    if (f.size > 8 * 1024 * 1024) return toast.error("ছবি ৮MB-এর কম হতে হবে");
    setFile(f);
    setSrc(URL.createObjectURL(f));
    setZoom(1); setOx(0); setOy(0);
  }

  async function runAi() {
    if (!file || (!bg && !dress)) return toast.error("ব্যাকগ্রাউন্ড বা পোশাক বেছে নিন");
    const parts: string[] = [];
    const b = BGS.find((x) => x.id === bg);
    const d = DRESSES.find((x) => x.id === dress);
    if (b) parts.push(`Replace the background with a ${b.prompt} studio background`);
    if (d) parts.push(`dress the person in ${d.prompt}`);
    const prompt = `${parts.join(", and ")}. This is an official ID/passport photo. Keep the person's face, identity, facial features, skin tone, hairstyle, expression, head position and pose exactly unchanged. Even, soft frontal lighting. Photorealistic, no text.`;
    const label = `AI ফটো: ${[b?.label && `ব্যাকগ্রাউন্ড ${b.label}`, d?.label].filter(Boolean).join(", ")}`;

    setBusy(true);
    try {
      const { data: s } = await supabase.auth.getSession();
      const token = s.session?.access_token;
      if (!token) { toast.error("আগে লগইন করুন"); return; }
      const fd = new FormData();
      fd.append("image", file);
      fd.append("prompt", prompt);
      fd.append("label", label);
      const res = await fetch("/api/photo-edit", { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: fd });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) { toast.error(out.error || "এডিট ব্যর্থ হয়েছে"); return; }
      const blob = await (await fetch(out.image)).blob();
      setFile(new File([blob], "edited.jpg", { type: "image/jpeg" }));
      setSrc(out.image);
      toast.success(`এডিট সম্পন্ন — ৳${toBnDigits(PRICE)} কাটা হয়েছে`);
      qc.invalidateQueries();
    } catch {
      toast.error("নেটওয়ার্ক সমস্যা — আবার চেষ্টা করুন");
    } finally {
      setBusy(false);
    }
  }

  function download() {
    const c = document.createElement("canvas");
    renderCrop(c, mm(size.w), mm(size.h));
    const a = document.createElement("a");
    a.href = c.toDataURL("image/jpeg", 0.95);
    a.download = `photo-${size.id}-${size.w}x${size.h}mm.jpg`;
    a.click();
  }

  function buildSheet() {
    const one = document.createElement("canvas");
    renderCrop(one, mm(size.w), mm(size.h));
    const sheet = document.createElement("canvas");
    sheet.width = mm(paper.w); sheet.height = mm(paper.h);
    const ctx = sheet.getContext("2d")!;
    ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, sheet.width, sheet.height);
    const gap = mm(3), margin = mm(5);
    const cols = Math.max(1, Math.floor((sheet.width - margin * 2 + gap) / (one.width + gap)));
    const rows = Math.max(1, Math.floor((sheet.height - margin * 2 + gap) / (one.height + gap)));
    const n = Math.min(copies, cols * rows);
    for (let i = 0; i < n; i++) {
      const x = margin + (i % cols) * (one.width + gap);
      const y = margin + Math.floor(i / cols) * (one.height + gap);
      ctx.drawImage(one, x, y);
      ctx.strokeStyle = "#cccccc"; ctx.lineWidth = 2; ctx.strokeRect(x, y, one.width, one.height);
    }
    if (copies > cols * rows) toast.message(`এই কাগজে সর্বোচ্চ ${toBnDigits(cols * rows)}টি ছবি ধরে`);
    return sheet.toDataURL("image/jpeg", 0.95);
  }

  function downloadSheet() {
    const a = document.createElement("a");
    a.href = buildSheet();
    a.download = `print-sheet-${paper.id}.jpg`;
    a.click();
  }

  function printSheet() {
    const url = buildSheet();
    const w = window.open("", "_blank");
    if (!w) return toast.error("পপআপ ব্লক — অনুমতি দিন");
    w.document.write(`<html><head><title>Print</title><style>@page{size:${paper.w}mm ${paper.h}mm;margin:0}body{margin:0}img{width:${paper.w}mm;height:${paper.h}mm;display:block}</style></head><body><img src="${url}" onload="setTimeout(()=>{window.print()},200)"/></body></html>`);
    w.document.close();
  }

  const chip = (active: boolean) =>
    `px-3 py-2 rounded-lg border text-sm transition ${active ? "border-primary bg-primary/10 text-primary font-semibold" : "border-border bg-card hover:bg-muted"}`;

  return (
    <div className="mx-auto max-w-5xl p-4 space-y-4">
      <div className="rounded-2xl bg-gradient-to-br from-primary to-primary/70 p-5 text-primary-foreground">
        <div className="flex items-center gap-2 text-xl font-bold"><Camera className="h-6 w-6" /> AI ফটো এডিটর</div>
        <p className="mt-1 text-sm opacity-90">ব্যাকগ্রাউন্ড ও পোশাক বদল (প্রতি এডিটে ৳{toBnDigits(PRICE)}) • সাইজে ক্রপ ও প্রিন্ট শিট ফ্রি</p>
      </div>

      {!src ? (
        <label className="flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-border bg-card p-10 text-center hover:bg-muted">
          <Upload className="h-10 w-10 text-muted-foreground" />
          <div className="font-semibold">ছবি আপলোড করুন</div>
          <div className="text-xs text-muted-foreground">সামনে থেকে তোলা পরিষ্কার ছবি দিন (৮MB পর্যন্ত)</div>
          <input type="file" accept="image/*" className="hidden" onChange={(e) => onPick(e.target.files?.[0])} />
        </label>
      ) : (
        <div className="grid gap-4 md:grid-cols-[1fr_1.2fr]">
          <Card className="p-4 space-y-3">
            <div className="relative flex justify-center rounded-xl bg-muted p-4">
              <canvas ref={previewRef} className="max-h-[360px] w-auto max-w-full rounded shadow" />
              {busy && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-xl bg-background/80">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                  <span className="text-sm">AI এডিট হচ্ছে… ২০–৬০ সেকেন্ড</span>
                </div>
              )}
            </div>
            <div className="space-y-3">
              <div><Label>জুম</Label><Slider min={1} max={3} step={0.01} value={[zoom]} onValueChange={(v) => setZoom(v[0])} /></div>
              <div><Label>ডানে-বামে</Label><Slider min={-30} max={30} step={0.5} value={[ox]} onValueChange={(v) => setOx(v[0])} /></div>
              <div><Label>উপরে-নিচে</Label><Slider min={-30} max={30} step={0.5} value={[oy]} onValueChange={(v) => setOy(v[0])} /></div>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => { setSrc(null); setFile(null); }}><RotateCcw className="mr-1 h-4 w-4" /> নতুন ছবি</Button>
              <Button className="flex-1" onClick={download}><Download className="mr-1 h-4 w-4" /> JPG ডাউনলোড</Button>
            </div>
          </Card>

          <div className="space-y-4">
            <Card className="p-4 space-y-3">
              <div className="font-semibold">১. সাইজ</div>
              <div className="flex flex-wrap gap-2">
                {SIZES.map((s) => (
                  <button key={s.id} className={chip(size.id === s.id)} onClick={() => setSize(s)}>
                    {s.label} <span className="text-xs opacity-70">({toBnDigits(s.w)}×{toBnDigits(s.h)} মিমি)</span>
                  </button>
                ))}
              </div>
            </Card>

            <Card className="p-4 space-y-3">
              <div className="flex items-center justify-between font-semibold"><span>২. AI এডিট</span><span className="text-xs text-muted-foreground">৳{toBnDigits(PRICE)} / এডিট</span></div>
              <div className="text-sm text-muted-foreground">ব্যাকগ্রাউন্ড</div>
              <div className="flex flex-wrap gap-2">
                <button className={chip(bg === null)} onClick={() => setBg(null)}>বদলাবো না</button>
                {BGS.map((b) => (
                  <button key={b.id} className={chip(bg === b.id)} onClick={() => setBg(b.id)}>
                    <span className="mr-1 inline-block h-3 w-3 rounded-full border align-middle" style={{ background: b.color }} />{b.label}
                  </button>
                ))}
              </div>
              <div className="text-sm text-muted-foreground">পোশাক</div>
              <div className="flex flex-wrap gap-2">
                <button className={chip(dress === null)} onClick={() => setDress(null)}>বদলাবো না</button>
                {DRESSES.map((d) => (
                  <button key={d.id} className={chip(dress === d.id)} onClick={() => setDress(d.id)}>{d.label}</button>
                ))}
              </div>
              <Button className="w-full" disabled={busy || (!bg && !dress)} onClick={runAi}>
                {busy ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Sparkles className="mr-1 h-4 w-4" />} AI দিয়ে এডিট করুন (৳{toBnDigits(PRICE)})
              </Button>
              <Link to="/recharge" className="flex items-center justify-center gap-1 text-xs text-primary"><Wallet className="h-3 w-3" /> ব্যালেন্স রিচার্জ</Link>
            </Card>

            <Card className="p-4 space-y-3">
              <div className="font-semibold">৩. প্রিন্ট শিট</div>
              <div className="flex flex-wrap gap-2">
                {PAPERS.map((p) => (
                  <button key={p.id} className={chip(paper.id === p.id)} onClick={() => setPaper(p)}>{p.label}</button>
                ))}
              </div>
              <div className="flex items-center gap-3">
                <Label className="shrink-0">কপি: {toBnDigits(copies)}</Label>
                <Slider min={1} max={40} step={1} value={[copies]} onValueChange={(v) => setCopies(v[0])} />
              </div>
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={downloadSheet}><Download className="mr-1 h-4 w-4" /> শিট ডাউনলোড</Button>
                <Button className="flex-1" onClick={printSheet}><Printer className="mr-1 h-4 w-4" /> প্রিন্ট</Button>
              </div>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
