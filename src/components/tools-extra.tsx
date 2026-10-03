// অতিরিক্ত টুল প্যানেল — PDF, ইমেজ, ভিডিও, টেক্সট (সব ব্রাউজারে চলে, সার্ভারে কিছু যায় না)
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { toBnDigits } from "@/lib/utils";
import { Download, Loader2, Plus, Trash2, Upload } from "lucide-react";

/* ---------- helpers ---------- */
function downloadBlob(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

function FileBtn({ accept, multiple, onPick, label }: { accept: string; multiple?: boolean; onPick: (f: File[]) => void; label: string }) {
  return (
    <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-primary/40 bg-primary/5 px-4 py-6 text-sm font-medium hover:bg-primary/10">
      <Upload className="h-4 w-4" /> {label}
      <input type="file" accept={accept} multiple={multiple} className="hidden"
        onChange={(e) => { const fs = Array.from(e.target.files || []); if (fs.length) onPick(fs); e.target.value = ""; }} />
    </label>
  );
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = rej;
    im.src = URL.createObjectURL(file);
  });
}

/* ---------- PDF: মার্জ ---------- */
export function PdfMergeTool() {
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const merge = async () => {
    if (files.length < 2) return toast.error("কমপক্ষে ২টি PDF দিন");
    setBusy(true);
    try {
      const { PDFDocument } = await import("pdf-lib");
      const out = await PDFDocument.create();
      for (const f of files) {
        const src = await PDFDocument.load(await f.arrayBuffer(), { ignoreEncryption: true });
        const pages = await out.copyPages(src, src.getPageIndices());
        pages.forEach((p) => out.addPage(p));
      }
      downloadBlob(new Blob([new Uint8Array(await out.save()).buffer as ArrayBuffer], { type: "application/pdf" }), "merged.pdf");
      toast.success("PDF মার্জ হয়েছে");
    } catch { toast.error("PDF মার্জ করা যায়নি — ফাইল ঠিক আছে কি না দেখুন"); }
    setBusy(false);
  };
  return (
    <div className="space-y-3">
      <FileBtn accept="application/pdf" multiple label="PDF ফাইল বাছাই করুন (একাধিক)" onPick={(fs) => setFiles((p) => [...p, ...fs])} />
      {files.map((f, i) => (
        <div key={i} className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm">
          <span className="truncate">{i + 1}. {f.name}</span>
          <button onClick={() => setFiles((p) => p.filter((_, j) => j !== i))} className="text-destructive"><Trash2 className="h-4 w-4" /></button>
        </div>
      ))}
      <Button onClick={merge} disabled={busy || files.length < 2} className="w-full">
        {busy ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Download className="mr-1 h-4 w-4" />} মার্জ করে ডাউনলোড
      </Button>
    </div>
  );
}

/* ---------- PDF: স্প্লিট / পেজ বাদ / ঘোরানো ---------- */
export function PdfPagesTool({ mode }: { mode: "split" | "remove" | "rotate" }) {
  const [file, setFile] = useState<File | null>(null);
  const [pages, setPages] = useState("");
  const [angle, setAngle] = useState("90");
  const [busy, setBusy] = useState(false);
  const run = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const { PDFDocument, degrees } = await import("pdf-lib");
      const src = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true });
      const total = src.getPageCount();
      if (mode === "rotate") {
        src.getPages().forEach((p) => p.setRotation(degrees((p.getRotation().angle + parseInt(angle)) % 360)));
        downloadBlob(new Blob([new Uint8Array(await src.save()).buffer as ArrayBuffer], { type: "application/pdf" }), "rotated.pdf");
      } else {
        const wanted = new Set<number>();
        pages.split(/[,\s]+/).forEach((part) => {
          const m = part.match(/^(\d+)(?:-(\d+))?$/);
          if (!m) return;
          const a = parseInt(m[1]), b = parseInt(m[2] || m[1]);
          for (let i = a; i <= b; i++) if (i >= 1 && i <= total) wanted.add(i - 1);
        });
        if (!wanted.size) { toast.error("পেজ নম্বর দিন — যেমন: 1-3,5"); setBusy(false); return; }
        const out = await PDFDocument.create();
        const idx = mode === "split"
          ? [...wanted].sort((a, b) => a - b)
          : src.getPageIndices().filter((i) => !wanted.has(i));
        if (!idx.length) { toast.error("সব পেজ বাদ গেছে!"); setBusy(false); return; }
        (await out.copyPages(src, idx)).forEach((p) => out.addPage(p));
        downloadBlob(new Blob([new Uint8Array(await out.save()).buffer as ArrayBuffer], { type: "application/pdf" }), mode === "split" ? "split.pdf" : "pages-removed.pdf");
      }
      toast.success("হয়ে গেছে");
    } catch { toast.error("PDF প্রসেস করা যায়নি"); }
    setBusy(false);
  };
  return (
    <div className="space-y-3">
      <FileBtn accept="application/pdf" label="PDF ফাইল বাছাই করুন" onPick={(fs) => setFile(fs[0])} />
      {file && <p className="text-sm text-muted-foreground">নির্বাচিত: {file.name}</p>}
      {mode === "rotate" ? (
        <div>
          <Label>ঘোরানোর কোণ</Label>
          <Select value={angle} onValueChange={setAngle}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="90">৯০° (ডানে)</SelectItem>
              <SelectItem value="180">১৮০°</SelectItem>
              <SelectItem value="270">২৭০° (বামে)</SelectItem>
            </SelectContent>
          </Select>
        </div>
      ) : (
        <div>
          <Label>{mode === "split" ? "যে পেজগুলো আলাদা করবেন" : "যে পেজগুলো বাদ দেবেন"} (যেমন: 1-3,5)</Label>
          <Input value={pages} onChange={(e) => setPages(e.target.value)} placeholder="1-3,5" />
        </div>
      )}
      <Button onClick={run} disabled={busy || !file} className="w-full">
        {busy ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Download className="mr-1 h-4 w-4" />}
        {mode === "split" ? "আলাদা করে ডাউনলোড" : mode === "remove" ? "বাদ দিয়ে ডাউনলোড" : "ঘুরিয়ে ডাউনলোড"}
      </Button>
    </div>
  );
}

/* ---------- PDF: ওয়াটারমার্ক ---------- */
export function PdfWatermarkTool() {
  const [file, setFile] = useState<File | null>(null);
  const [text, setText] = useState("কপি");
  const [busy, setBusy] = useState(false);
  const run = async () => {
    if (!file || !text.trim()) return;
    setBusy(true);
    try {
      const { PDFDocument, rgb, degrees } = await import("pdf-lib");
      const src = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true });
      for (const p of src.getPages()) {
        const { width, height } = p.getSize();
        p.drawText(text, {
          x: width / 2 - text.length * 14, y: height / 2, size: 60,
          color: rgb(0.6, 0.6, 0.6), opacity: 0.25, rotate: degrees(45),
        });
      }
      downloadBlob(new Blob([new Uint8Array(await src.save()).buffer as ArrayBuffer], { type: "application/pdf" }), "watermarked.pdf");
      toast.success("ওয়াটারমার্ক বসেছে");
    } catch { toast.error("PDF প্রসেস করা যায়নি"); }
    setBusy(false);
  };
  return (
    <div className="space-y-3">
      <FileBtn accept="application/pdf" label="PDF ফাইল বাছাই করুন" onPick={(fs) => setFile(fs[0])} />
      <div><Label>ওয়াটারমার্ক লেখা (ইংরেজিতে ভালো কাজ করে)</Label>
        <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="COPY" /></div>
      <Button onClick={run} disabled={busy || !file} className="w-full">
        {busy ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Download className="mr-1 h-4 w-4" />} ওয়াটারমার্ক বসিয়ে ডাউনলোড
      </Button>
    </div>
  );
}

/* ---------- PDF → ইমেজ ---------- */
export function PdfToImgTool() {
  const [file, setFile] = useState<File | null>(null);
  const [imgs, setImgs] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const run = async () => {
    if (!file) return;
    setBusy(true); setImgs([]);
    try {
      const pdfjs = await import("pdfjs-dist");
      pdfjs.GlobalWorkerOptions.workerSrc = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;
      const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
      const out: string[] = [];
      for (let i = 1; i <= Math.min(pdf.numPages, 20); i++) {
        const page = await pdf.getPage(i);
        const vp = page.getViewport({ scale: 2 });
        const cv = document.createElement("canvas");
        cv.width = vp.width; cv.height = vp.height;
        await page.render({ canvas: cv, canvasContext: cv.getContext("2d")!, viewport: vp } as any).promise;
        out.push(cv.toDataURL("image/jpeg", 0.9));
      }
      setImgs(out);
      toast.success(`${toBnDigits(out.length)} পেজ ছবিতে রূপান্তরিত`);
    } catch { toast.error("PDF পড়া যায়নি"); }
    setBusy(false);
  };
  return (
    <div className="space-y-3">
      <FileBtn accept="application/pdf" label="PDF ফাইল বাছাই করুন" onPick={(fs) => setFile(fs[0])} />
      <Button onClick={run} disabled={busy || !file} className="w-full">
        {busy ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : null} ছবিতে রূপান্তর করুন
      </Button>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {imgs.map((src, i) => (
          <div key={i} className="space-y-1">
            <img src={src} className="w-full rounded-lg border" alt={`পেজ ${i + 1}`} />
            <Button size="sm" variant="outline" className="w-full" onClick={() => {
              const a = document.createElement("a"); a.href = src; a.download = `page-${i + 1}.jpg`; a.click();
            }}><Download className="mr-1 h-3 w-3" /> পেজ {toBnDigits(i + 1)}</Button>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- ইমেজ → PDF ---------- */
export function Img2PdfTool() {
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const run = async () => {
    if (!files.length) return;
    setBusy(true);
    try {
      const { PDFDocument } = await import("pdf-lib");
      const doc = await PDFDocument.create();
      for (const f of files) {
        const buf = await f.arrayBuffer();
        const img = f.type === "image/png" ? await doc.embedPng(buf) : await doc.embedJpg(buf);
        const scale = Math.min(595 / img.width, 842 / img.height, 1);
        const page = doc.addPage([img.width * scale, img.height * scale]);
        page.drawImage(img, { x: 0, y: 0, width: img.width * scale, height: img.height * scale });
      }
      downloadBlob(new Blob([new Uint8Array(await doc.save()).buffer as ArrayBuffer], { type: "application/pdf" }), "images.pdf");
      toast.success("PDF তৈরি হয়েছে");
    } catch { toast.error("ছবি থেকে PDF বানানো যায়নি (JPG/PNG দিন)"); }
    setBusy(false);
  };
  return (
    <div className="space-y-3">
      <FileBtn accept="image/jpeg,image/png" multiple label="ছবি বাছাই করুন (JPG/PNG, একাধিক)" onPick={(fs) => setFiles((p) => [...p, ...fs])} />
      {files.map((f, i) => (
        <div key={i} className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm">
          <span className="truncate">{i + 1}. {f.name}</span>
          <button onClick={() => setFiles((p) => p.filter((_, j) => j !== i))} className="text-destructive"><Trash2 className="h-4 w-4" /></button>
        </div>
      ))}
      <Button onClick={run} disabled={busy || !files.length} className="w-full">
        {busy ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Download className="mr-1 h-4 w-4" />} PDF বানিয়ে ডাউনলোড
      </Button>
    </div>
  );
}

/* ---------- ইমেজ ওয়াটারমার্ক ---------- */
export function ImgWatermarkTool() {
  const [file, setFile] = useState<File | null>(null);
  const [text, setText] = useState("আপনার নাম");
  const [pos, setPos] = useState("br");
  const [out, setOut] = useState("");
  const run = async () => {
    if (!file || !text.trim()) return;
    const im = await loadImage(file);
    const cv = document.createElement("canvas");
    cv.width = im.naturalWidth; cv.height = im.naturalHeight;
    const ctx = cv.getContext("2d")!;
    ctx.drawImage(im, 0, 0);
    const px = Math.max(16, cv.width * 0.035);
    ctx.font = `600 ${px}px "Hind Siliguri", sans-serif`;
    ctx.fillStyle = "rgba(255,255,255,0.65)";
    ctx.strokeStyle = "rgba(0,0,0,0.35)";
    ctx.lineWidth = px / 12;
    const w = ctx.measureText(text).width;
    const x = pos.includes("r") ? cv.width - w - px : px;
    const y = pos.includes("b") ? cv.height - px : px * 1.6;
    ctx.strokeText(text, x, y);
    ctx.fillText(text, x, y);
    setOut(cv.toDataURL("image/jpeg", 0.92));
  };
  return (
    <div className="space-y-3">
      <FileBtn accept="image/*" label="ছবি বাছাই করুন" onPick={(fs) => { setFile(fs[0]); setOut(""); }} />
      <div className="grid grid-cols-2 gap-3">
        <div><Label>লেখা</Label><Input value={text} onChange={(e) => setText(e.target.value)} /></div>
        <div><Label>অবস্থান</Label>
          <Select value={pos} onValueChange={setPos}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="br">নিচে ডানে</SelectItem>
              <SelectItem value="bl">নিচে বামে</SelectItem>
              <SelectItem value="tr">উপরে ডানে</SelectItem>
              <SelectItem value="tl">উপরে বামে</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <Button onClick={run} disabled={!file} className="w-full">ওয়াটারমার্ক বসান</Button>
      {out && (
        <>
          <img src={out} className="w-full rounded-lg border" alt="ফলাফল" />
          <Button variant="outline" className="w-full" onClick={() => {
            const a = document.createElement("a"); a.href = out; a.download = "watermarked.jpg"; a.click();
          }}><Download className="mr-1 h-4 w-4" /> ডাউনলোড</Button>
        </>
      )}
    </div>
  );
}

/* ---------- ইমেজ কনভার্ট (JPG/PNG/WebP) ---------- */
export function ImgConvertTool() {
  const [file, setFile] = useState<File | null>(null);
  const [fmt, setFmt] = useState("image/jpeg");
  const [out, setOut] = useState("");
  const run = async () => {
    if (!file) return;
    const im = await loadImage(file);
    const cv = document.createElement("canvas");
    cv.width = im.naturalWidth; cv.height = im.naturalHeight;
    const ctx = cv.getContext("2d")!;
    if (fmt === "image/jpeg") { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height); }
    ctx.drawImage(im, 0, 0);
    setOut(cv.toDataURL(fmt, 0.92));
  };
  const ext = fmt === "image/png" ? "png" : fmt === "image/webp" ? "webp" : "jpg";
  return (
    <div className="space-y-3">
      <FileBtn accept="image/*" label="ছবি বাছাই করুন" onPick={(fs) => { setFile(fs[0]); setOut(""); }} />
      <div><Label>ফরম্যাট</Label>
        <Select value={fmt} onValueChange={setFmt}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="image/jpeg">JPG</SelectItem>
            <SelectItem value="image/png">PNG</SelectItem>
            <SelectItem value="image/webp">WebP</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <Button onClick={run} disabled={!file} className="w-full">রূপান্তর করুন</Button>
      {out && <Button variant="outline" className="w-full" onClick={() => {
        const a = document.createElement("a"); a.href = out; a.download = `converted.${ext}`; a.click();
      }}><Download className="mr-1 h-4 w-4" /> {ext.toUpperCase()} ডাউনলোড</Button>}
    </div>
  );
}

/* ---------- জব ফটো/স্বাক্ষর রিসাইজ ---------- */
export function JobPhotoTool() {
  const [file, setFile] = useState<File | null>(null);
  const [preset, setPreset] = useState("300x300");
  const [maxKb, setMaxKb] = useState("100");
  const [out, setOut] = useState<{ url: string; kb: number } | null>(null);
  const run = async () => {
    if (!file) return;
    const [w, h] = preset.split("x").map(Number);
    const im = await loadImage(file);
    const cv = document.createElement("canvas");
    cv.width = w; cv.height = h;
    const ctx = cv.getContext("2d")!;
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h);
    // cover ক্রপ
    const s = Math.max(w / im.naturalWidth, h / im.naturalHeight);
    const dw = im.naturalWidth * s, dh = im.naturalHeight * s;
    ctx.drawImage(im, (w - dw) / 2, (h - dh) / 2, dw, dh);
    let q = 0.92, url = "";
    const limit = parseInt(maxKb) * 1024;
    for (let i = 0; i < 8; i++) {
      url = cv.toDataURL("image/jpeg", q);
      const size = Math.round((url.length - 22) * 3 / 4);
      if (size <= limit || q <= 0.2) break;
      q -= 0.12;
    }
    const kb = Math.round((url.length - 22) * 3 / 4 / 1024);
    setOut({ url, kb });
  };
  return (
    <div className="space-y-3">
      <FileBtn accept="image/*" label="ছবি বাছাই করুন" onPick={(fs) => { setFile(fs[0]); setOut(null); }} />
      <div className="grid grid-cols-2 gap-3">
        <div><Label>প্রিসেট</Label>
          <Select value={preset} onValueChange={setPreset}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="300x300">ছবি ৩০০×৩০০</SelectItem>
              <SelectItem value="300x80">স্বাক্ষর ৩০০×৮০</SelectItem>
              <SelectItem value="600x600">ছবি ৬০০×৬০০</SelectItem>
              <SelectItem value="413x531">পাসপোর্ট ৪১৩×৫৩১</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div><Label>সর্বোচ্চ সাইজ (KB)</Label><Input value={maxKb} onChange={(e) => setMaxKb(e.target.value)} inputMode="numeric" /></div>
      </div>
      <Button onClick={run} disabled={!file} className="w-full">রিসাইজ করুন</Button>
      {out && (
        <div className="space-y-2 text-center">
          <img src={out.url} className="mx-auto rounded-lg border" alt="ফলাফল" />
          <p className="text-xs text-muted-foreground">সাইজ: {toBnDigits(out.kb)} KB</p>
          <Button variant="outline" className="w-full" onClick={() => {
            const a = document.createElement("a"); a.href = out.url; a.download = "job-photo.jpg"; a.click();
          }}><Download className="mr-1 h-4 w-4" /> ডাউনলোড</Button>
        </div>
      )}
    </div>
  );
}

/* ---------- স্বাক্ষর প্যাড ---------- */
export function SignatureTool() {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [empty, setEmpty] = useState(true);
  useEffect(() => {
    const cv = ref.current!;
    cv.width = cv.offsetWidth * 2; cv.height = 320;
    const ctx = cv.getContext("2d")!;
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.strokeStyle = "#1e3a8a"; ctx.lineWidth = 4; ctx.lineCap = "round";
  }, []);
  const pt = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) * 2, y: (e.clientY - r.top) * 2 };
  };
  return (
    <div className="space-y-3">
      <canvas ref={ref} className="h-40 w-full cursor-crosshair touch-none rounded-xl border bg-white"
        onPointerDown={(e) => { drawing.current = true; const ctx = ref.current!.getContext("2d")!; const p = pt(e); ctx.beginPath(); ctx.moveTo(p.x, p.y); (e.target as HTMLElement).setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => { if (!drawing.current) return; const ctx = ref.current!.getContext("2d")!; const p = pt(e); ctx.lineTo(p.x, p.y); ctx.stroke(); setEmpty(false); }}
        onPointerUp={() => { drawing.current = false; }} />
      <div className="flex gap-2">
        <Button variant="outline" className="flex-1" onClick={() => {
          const cv = ref.current!, ctx = cv.getContext("2d")!;
          ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height); setEmpty(true);
        }}>মুছুন</Button>
        <Button className="flex-1" disabled={empty} onClick={() => {
          const a = document.createElement("a"); a.href = ref.current!.toDataURL("image/png"); a.download = "signature.png"; a.click();
        }}><Download className="mr-1 h-4 w-4" /> PNG ডাউনলোড</Button>
      </div>
    </div>
  );
}

/* ---------- বারকোড জেনারেটর ---------- */
export function BarcodeTool() {
  const [text, setText] = useState("");
  const svgRef = useRef<SVGSVGElement>(null);
  const [made, setMade] = useState(false);
  const run = async () => {
    if (!text.trim()) return;
    const JsBarcode = (await import("jsbarcode")).default;
    try {
      JsBarcode(svgRef.current, text, { format: "CODE128", width: 2, height: 90, fontSize: 16 });
      setMade(true);
    } catch { toast.error("বারকোড বানানো যায়নি — লেখা ঠিক আছে কি না দেখুন"); }
  };
  return (
    <div className="space-y-3">
      <div><Label>পণ্যের কোড / লেখা</Label><Input value={text} onChange={(e) => setText(e.target.value)} placeholder="যেমন: SKU-12345" /></div>
      <Button onClick={run} className="w-full">বারকোড বানান</Button>
      <div className={`rounded-xl border bg-white p-4 text-center ${made ? "" : "hidden"}`}>
        <svg ref={svgRef} className="mx-auto" />
      </div>
      {made && (
        <Button variant="outline" className="w-full" onClick={() => {
          const svg = svgRef.current!;
          const cv = document.createElement("canvas");
          cv.width = svg.viewBox.baseVal.width || 400; cv.height = (svg.viewBox.baseVal.height || 120) + 20;
          const ctx = cv.getContext("2d")!;
          ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height);
          const im = new Image();
          im.onload = () => { ctx.drawImage(im, 0, 0); const a = document.createElement("a"); a.href = cv.toDataURL("image/png"); a.download = "barcode.png"; a.click(); };
          im.src = "data:image/svg+xml;base64," + btoa(new XMLSerializer().serializeToString(svg));
        }}><Download className="mr-1 h-4 w-4" /> PNG ডাউনলোড</Button>
      )}
    </div>
  );
}

/* ---------- নোটিশ জেনারেটর ---------- */
export function NoticeTool() {
  const [org, setOrg] = useState("");
  const [title, setTitle] = useState("নোটিশ");
  const [body, setBody] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [out, setOut] = useState("");
  const run = () => {
    if (!org.trim() || !body.trim()) return toast.error("প্রতিষ্ঠানের নাম ও বিবরণ দিন");
    setOut(`${org}\n${"─".repeat(30)}\n\n${title}\n\n${body}\n\nতারিখ: ${date}\n\n........................\nস্বাক্ষর`);
  };
  return (
    <div className="space-y-3">
      <div><Label>প্রতিষ্ঠানের নাম</Label><Input value={org} onChange={(e) => setOrg(e.target.value)} /></div>
      <div className="grid grid-cols-2 gap-3">
        <div><Label>শিরোনাম</Label><Input value={title} onChange={(e) => setTitle(e.target.value)} /></div>
        <div><Label>তারিখ</Label><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
      </div>
      <div><Label>বিবরণ</Label><Textarea rows={4} value={body} onChange={(e) => setBody(e.target.value)} placeholder="এতদ্দ্বারা জানানো যাইতেছে যে…" /></div>
      <Button onClick={run} className="w-full">নোটিশ বানান</Button>
      {out && (
        <>
          <pre className="whitespace-pre-wrap rounded-xl border bg-card p-4 text-sm">{out}</pre>
          <Button variant="outline" className="w-full" onClick={() => { navigator.clipboard.writeText(out); toast.success("কপি হয়েছে"); }}>কপি করুন</Button>
        </>
      )}
    </div>
  );
}

/* ---------- ভিডিও টুল (ffmpeg.wasm — ব্রাউজারে চলে) ---------- */
type VMode = "compress" | "trim" | "audio" | "speed" | "gif" | "rotate";
export function VideoTool({ mode }: { mode: VMode }) {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [prog, setProg] = useState(0);
  const [start, setStart] = useState("0");
  const [end, setEnd] = useState("10");
  const [speed, setSpeed] = useState("1.5");
  const run = async () => {
    if (!file) return;
    if (file.size > 100 * 1024 * 1024) return toast.error("১০০ MB-এর ছোট ভিডিও দিন");
    setBusy(true); setProg(0);
    try {
      const { FFmpeg } = await import("@ffmpeg/ffmpeg");
      const { fetchFile, toBlobURL } = await import("@ffmpeg/util");
      const ff = new FFmpeg();
      ff.on("progress", ({ progress }) => setProg(Math.round(progress * 100)));
      const base = "https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/esm";
      await ff.load({
        coreURL: await toBlobURL(`${base}/ffmpeg-core.js`, "text/javascript"),
        wasmURL: await toBlobURL(`${base}/ffmpeg-core.wasm`, "application/wasm"),
      });
      const ext = file.name.split(".").pop() || "mp4";
      await ff.writeFile(`in.${ext}`, await fetchFile(file));
      let outName = "out.mp4";
      let args: string[] = [];
      if (mode === "compress") args = ["-i", `in.${ext}`, "-vcodec", "libx264", "-crf", "30", "-preset", "fast", outName];
      else if (mode === "trim") args = ["-ss", start, "-to", end, "-i", `in.${ext}`, "-c", "copy", outName];
      else if (mode === "audio") { outName = "out.mp3"; args = ["-i", `in.${ext}`, "-q:a", "4", outName]; }
      else if (mode === "speed") { const s = parseFloat(speed) || 1.5; args = ["-i", `in.${ext}`, "-filter:v", `setpts=${1 / s}*PTS`, "-filter:a", `atempo=${Math.min(s, 2)}`, outName]; }
      else if (mode === "gif") { outName = "out.gif"; args = ["-i", `in.${ext}`, "-t", "8", "-vf", "fps=10,scale=480:-1", outName]; }
      else if (mode === "rotate") args = ["-i", `in.${ext}`, "-vf", "transpose=1", "-c:a", "copy", outName];
      await ff.exec(args);
      const data = await ff.readFile(outName);
      const mime = outName.endsWith(".mp3") ? "audio/mpeg" : outName.endsWith(".gif") ? "image/gif" : "video/mp4";
      const buf = new Uint8Array(data as Uint8Array);
      downloadBlob(new Blob([buf.buffer as ArrayBuffer], { type: mime }), outName);
      toast.success("ভিডিও প্রসেস সম্পন্ন");
    } catch (e) {
      console.error(e);
      toast.error("ভিডিও প্রসেস করা যায়নি — ছোট ফাইল দিয়ে চেষ্টা করুন");
    }
    setBusy(false);
  };
  const labels: Record<VMode, string> = {
    compress: "কম্প্রেস করে ডাউনলোড", trim: "কেটে ডাউনলোড", audio: "অডিও বের করুন",
    speed: "স্পিড বদলে ডাউনলোড", gif: "GIF বানান", rotate: "ঘুরিয়ে ডাউনলোড",
  };
  return (
    <div className="space-y-3">
      <FileBtn accept="video/*" label="ভিডিও বাছাই করুন (১০০ MB পর্যন্ত)" onPick={(fs) => setFile(fs[0])} />
      {file && <p className="text-sm text-muted-foreground">নির্বাচিত: {file.name} ({toBnDigits(Math.round(file.size / 1048576))} MB)</p>}
      {mode === "trim" && (
        <div className="grid grid-cols-2 gap-3">
          <div><Label>শুরু (সেকেন্ড)</Label><Input value={start} onChange={(e) => setStart(e.target.value)} inputMode="numeric" /></div>
          <div><Label>শেষ (সেকেন্ড)</Label><Input value={end} onChange={(e) => setEnd(e.target.value)} inputMode="numeric" /></div>
        </div>
      )}
      {mode === "speed" && (
        <div><Label>স্পিড</Label>
          <Select value={speed} onValueChange={setSpeed}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="0.5">০.৫× (স্লো)</SelectItem>
              <SelectItem value="1.5">১.৫×</SelectItem>
              <SelectItem value="2">২×</SelectItem>
            </SelectContent>
          </Select>
        </div>
      )}
      <Button onClick={run} disabled={busy || !file} className="w-full">
        {busy ? <><Loader2 className="mr-1 h-4 w-4 animate-spin" /> প্রসেস হচ্ছে… {toBnDigits(prog)}%</> : labels[mode]}
      </Button>
      <p className="text-xs text-muted-foreground">ভিডিও আপনার ফোন/কম্পিউটারেই প্রসেস হয় — সার্ভারে আপলোড হয় না। বড় ফাইলে সময় লাগতে পারে।</p>
    </div>
  );
}

/* ---------- ছবি থেকে লেখা (OCR) ---------- */
export function OcrTool() {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState("");
  const run = async () => {
    if (!file) return;
    setBusy(true); setText("");
    try {
      const Tesseract = (await import("tesseract.js")).default;
      const r = await Tesseract.recognize(file, "ben+eng");
      setText(r.data.text.trim() || "(কোনো লেখা পাওয়া যায়নি)");
    } catch { toast.error("লেখা পড়া যায়নি — পরিষ্কার ছবি দিন"); }
    setBusy(false);
  };
  return (
    <div className="space-y-3">
      <FileBtn accept="image/*" label="ছবি বাছাই করুন" onPick={(fs) => { setFile(fs[0]); setText(""); }} />
      <Button onClick={run} disabled={busy || !file} className="w-full">
        {busy ? <><Loader2 className="mr-1 h-4 w-4 animate-spin" /> লেখা পড়া হচ্ছে…</> : "লেখা বের করুন"}
      </Button>
      {text && (
        <>
          <Textarea rows={8} value={text} onChange={(e) => setText(e.target.value)} />
          <Button variant="outline" className="w-full" onClick={() => { navigator.clipboard.writeText(text); toast.success("কপি হয়েছে"); }}>কপি করুন</Button>
        </>
      )}
    </div>
  );
}

/* ---------- পাসপোর্ট/NID → PDF ---------- */
export function Id2PdfTool() {
  return <Img2PdfTool />;
}

// eslint-disable-next-line react-refresh/only-export-components
export const EXTRA_ICON = { Plus };
