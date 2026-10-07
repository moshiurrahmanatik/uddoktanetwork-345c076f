import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Images, Download, Trash2, Upload } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { saveMyFile } from "@/lib/my-files";
import { toBnDigits } from "@/lib/utils";

export const Route = createFileRoute("/bulk-photo")({
  head: () => ({
    meta: [
      { title: "বাল্ক ফটো এডিট — উদ্যোক্তা নেটওয়ার্ক" },
      { name: "description", content: "একসাথে অনেক ছবি পাসপোর্ট/আইডি সাইজে কেটে ডাউনলোড করুন — ফ্রি।" },
      { property: "og:title", content: "বাল্ক ফটো এডিট — উদ্যোক্তা নেটওয়ার্ক" },
      { property: "og:description", content: "একসাথে অনেক ছবি নির্দিষ্ট সাইজে কাটুন ও ডাউনলোড করুন।" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: BulkPhoto,
});

const SIZES = [
  { id: "passport", short: "পাসপোর্ট", w: 40, h: 50 },
  { id: "dual", short: "ডুয়াল", w: 40, h: 50 },
  { id: "stamp", short: "স্ট্যাম্প", w: 20, h: 25 },
  { id: "epass", short: "ই-পাস", w: 25, h: 30 },
  { id: "visa-us", short: "ভিসা US", w: 51, h: 51 },
  { id: "visa-bd", short: "ভিসা BD", w: 35, h: 45 },
  { id: "birth", short: "জন্ম", w: 30, h: 40 },
  { id: "id", short: "আইডি", w: 35, h: 45 },
];
const DPI = 300;

type Item = { name: string; src: string; out?: string };

function loadImg(src: string) {
  return new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
}

async function process(src: string, wmm: number, hmm: number, bright: number): Promise<string> {
  const img = await loadImg(src);
  const W = Math.round((wmm / 25.4) * DPI), H = Math.round((hmm / 25.4) * DPI);
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, W, H);
  ctx.filter = `brightness(${bright}%)`;
  const s = Math.max(W / img.width, H / img.height);
  const dw = img.width * s, dh = img.height * s;
  ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2.6, dw, dh);
  return c.toDataURL("image/jpeg", 0.95);
}

function BulkPhoto() {
  const [items, setItems] = useState<Item[]>([]);
  const [size, setSize] = useState(SIZES[0]);
  const [bright, setBright] = useState(100);
  const [busy, setBusy] = useState(false);

  function add(files: FileList | null) {
    if (!files) return;
    const next = Array.from(files).filter((f) => f.type.startsWith("image/")).slice(0, 50).map((f) => ({ name: f.name.replace(/\.[^.]+$/, ""), src: URL.createObjectURL(f) }));
    setItems((o) => [...o, ...next].slice(0, 50));
  }

  async function runAll() {
    if (!items.length) return toast.error("আগে ছবি যোগ করুন");
    setBusy(true);
    const out: Item[] = [];
    for (const it of items) out.push({ ...it, out: await process(it.src, size.w, size.h, bright) });
    setItems(out);
    setBusy(false);
    toast.success(`${toBnDigits(out.length)}টি ছবি তৈরি হয়েছে`);
  }

  function dl(it: Item) {
    if (!it.out) return;
    const a = document.createElement("a"); a.href = it.out; a.download = `${it.name}-${size.id}.jpg`; a.click();
  }
  async function dlAll() {
    const done = items.filter((i) => i.out);
    for (const it of done) { dl(it); await new Promise((r) => setTimeout(r, 300)); }
    for (const it of done) saveMyFile("bulk_photo", `বাল্ক এডিট — ${size.short} — ${it.name}`, it.out!);
    toast.success("ডাউনলোড হয়েছে ও আমার ফাইলে জমা হয়েছে");
  }

  return (
    <div className="space-y-4 p-3 md:p-6">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold"><Images className="h-5 w-5 text-primary" />বাল্ক ফটো এডিট</h1>
        <p className="text-xs text-muted-foreground">একসাথে সর্বোচ্চ ৫০টি ছবি একই সাইজে কেটে নিন — ফ্রি।</p>
      </div>
      <Card className="space-y-3 p-4">
        <div className="flex flex-wrap gap-2">
          {SIZES.map((s) => (
            <button key={s.id} onClick={() => setSize(s)} className={`rounded-full border px-3 py-1 text-xs ${size.id === s.id ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted"}`}>
              {s.short} {toBnDigits(`${s.w}×${s.h}`)}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-3 text-xs">উজ্জ্বলতা
          <input type="range" min={70} max={140} value={bright} onChange={(e) => setBright(+e.target.value)} className="flex-1" />
          {toBnDigits(bright)}%
        </label>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline"><label className="cursor-pointer"><Upload className="mr-1 h-4 w-4" />ছবি যোগ করুন<input type="file" accept="image/*" multiple hidden onChange={(e) => add(e.target.files)} /></label></Button>
          <Button onClick={runAll} disabled={busy || !items.length}>{busy ? "প্রসেস হচ্ছে…" : "সব ছবি তৈরি করুন"}</Button>
          <Button variant="secondary" onClick={dlAll} disabled={!items.some((i) => i.out)}><Download className="mr-1 h-4 w-4" />সব ডাউনলোড</Button>
          {items.length > 0 && <Button variant="ghost" onClick={() => setItems([])}><Trash2 className="mr-1 h-4 w-4" />সব মুছুন</Button>}
        </div>
      </Card>
      {items.length === 0 ? (
        <Card className="p-8 text-center text-sm text-muted-foreground">কোনো ছবি যোগ করা হয়নি।</Card>
      ) : (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {items.map((it, idx) => (
            <Card key={idx} className="overflow-hidden">
              <div className="flex aspect-[4/5] items-center justify-center bg-muted">
                <img src={it.out || it.src} alt={it.name} className="h-full w-full object-contain" />
              </div>
              <div className="flex items-center gap-1 p-1.5">
                <span className="line-clamp-1 flex-1 text-[10px]">{it.name}</span>
                {it.out && <Button size="icon" variant="outline" className="h-6 w-6" onClick={() => dl(it)}><Download className="h-3 w-3" /></Button>}
                <Button size="icon" variant="ghost" className="h-6 w-6 text-destructive" onClick={() => setItems((o) => o.filter((_, i) => i !== idx))}><Trash2 className="h-3 w-3" /></Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
