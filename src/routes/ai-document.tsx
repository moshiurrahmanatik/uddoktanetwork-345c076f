import { createFileRoute, Link } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { FilePlus2, ImageUp, History, PenLine, Loader2, Printer, Upload, X, Wallet, Download, FileText, Image as ImageIcon } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { saveMyFile } from "@/lib/my-files";

export const Route = createFileRoute("/ai-document")({
  head: () => ({
    meta: [
      { title: "এআই ডকুমেন্ট — আবেদনপত্র, ছবি থেকে লেখা, প্রশ্নপত্র | উদ্যোক্তা নেটওয়ার্ক" },
      { name: "description", content: "AI দিয়ে যেকোনো ডকুমেন্ট লিখুন, ছবি থেকে টাইপ করুন, পুরনো কাগজ রিস্টোর করুন আর হাতে লেখা প্রশ্নপত্র ছাপার উপযোগী করুন।" },
      { property: "og:title", content: "এআই ডকুমেন্ট — উদ্যোক্তা নেটওয়ার্ক" },
      { property: "og:description", content: "ডকুমেন্ট তৈরি, ইমেজ থেকে ডকুমেন্ট, পুরনো ডকুমেন্ট রিস্টোর, হাতে লেখা প্রশ্নপত্র।" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AiDocumentPage,
});

const PRICE = 1;
const MODES: { id: string; label: string; desc: string; icon: LucideIcon; needImg: boolean; ph: string }[] = [
  { id: "create", label: "ডকুমেন্ট তৈরি", desc: "যা চান লিখুন — AI পুরো ডকুমেন্ট লিখে দেবে", icon: FilePlus2, needImg: false, ph: "যেমন: চেয়ারম্যান বরাবর ওয়ারিশ সনদের আবেদনপত্র, নাম: মোঃ করিম, গ্রাম: ..." },
  { id: "image", label: "ইমেজ থেকে ডকুমেন্ট", desc: "ছবির লেখা হুবহু টাইপ হয়ে যাবে", icon: ImageUp, needImg: true, ph: "ঐচ্ছিক — যেমন: শুধু টেবিলটা নিন" },
  { id: "restore", label: "পুরনো ডকুমেন্ট রিস্টোর", desc: "ঝাপসা/ছেঁড়া কাগজ পরিষ্কার করুন", icon: History, needImg: true, ph: "ঐচ্ছিক নির্দেশনা" },
  { id: "question", label: "হাতে লেখা প্রশ্নপত্র", desc: "হাতের লেখা প্রশ্ন ছাপার মতো করে সাজানো", icon: PenLine, needImg: true, ph: "ঐচ্ছিক — যেমন: প্রতিষ্ঠানের নাম যোগ করুন" },
];

function AiDocumentPage() {
  const qc = useQueryClient();
  const [mode, setMode] = useState(MODES[0]);
  const [prompt, setPrompt] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [restoreOut, setRestoreOut] = useState<"text" | "image">("text");
  const [busy, setBusy] = useState(false);
  const [html, setHtml] = useState<string | null>(null);
  const [img, setImg] = useState<string | null>(null);
  const docRef = useRef<HTMLDivElement>(null);

  function pick(f?: File | null) {
    if (!f) return;
    if (!f.type.startsWith("image/")) return toast.error("শুধু ছবি ফাইল দিন");
    if (f.size > 8 * 1024 * 1024) return toast.error("ছবি ৮MB-এর কম হতে হবে");
    setFile(f); setPreview(URL.createObjectURL(f));
  }

  async function run() {
    if (mode.needImg && !file) return toast.error("আগে ছবি আপলোড করুন");
    if (!mode.needImg && !prompt.trim()) return toast.error("কী ডকুমেন্ট চান লিখুন");
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return toast.error("লগইন করুন");
    setBusy(true);
    try {
      const fd = new FormData();
      fd.set("mode", mode.id); fd.set("prompt", prompt);
      if (mode.id === "restore") fd.set("output", restoreOut);
      if (file && mode.needImg) fd.set("image", file);
      const res = await fetch("/api/ai-document", { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: fd });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(out.error || "তৈরি ব্যর্থ হয়েছে");
      setHtml(out.html ?? null); setImg(out.image ?? null);
      saveMyFile(mode.id === "question" ? "question" : "document", (prompt.trim() || mode.label || "এআই ডকুমেন্ট").slice(0, 80), out.image ?? null, out.html ?? null);
      toast.success(`তৈরি হয়েছে — ৳${PRICE} কাটা হয়েছে`);
      qc.invalidateQueries();
    } catch (e: any) {
      toast.error(e.message);
    } finally { setBusy(false); }
  }

  function printDoc() {
    const w = window.open("", "_blank");
    if (!w) return toast.error("পপআপ ব্লক — অনুমতি দিন");
    const body = img ? `<img src="${img}" style="width:100%"/>` : docRef.current?.innerHTML ?? "";
    w.document.write(`<html><head><meta charset="utf-8"><title>Document</title><link href="https://fonts.googleapis.com/css2?family=Noto+Serif+Bengali:wght@400;700&display=swap" rel="stylesheet"><style>@page{size:A4;margin:18mm}body{font-family:'Noto Serif Bengali',serif;font-size:14px;line-height:1.7;color:#000}table{border-collapse:collapse;width:100%}td,th{border:1px solid #000;padding:4px 6px}h1,h2,h3{margin:.4em 0}</style></head><body>${body}<script>setTimeout(()=>window.print(),600)</script></body></html>`);
    w.document.close();
  }

  function downloadImg() {
    if (!img) return;
    const a = document.createElement("a"); a.href = img; a.download = "restored-document.jpg"; a.click();
  }

  return (
    <div className="space-y-4 p-3 md:p-6">
      <div className="rounded-2xl bg-gradient-to-br from-primary to-primary/70 p-5 text-primary-foreground">
        <h1 className="text-xl font-bold md:text-2xl">এআই ডকুমেন্ট</h1>
        <p className="mt-1 text-sm opacity-90">আপনার কোন ডকুমেন্ট দরকার? নিচে বিস্তারিত লিখুন — প্রতি কাজে ৳{PRICE}।</p>
      </div>

      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {MODES.map((m) => (
          <button key={m.id} onClick={() => { setMode(m); }}
            className={`flex flex-col items-start gap-1.5 rounded-xl border p-3 text-left transition ${mode.id === m.id ? "border-primary bg-primary/10 ring-2 ring-primary/30" : "border-border bg-card hover:bg-muted"}`}>
            <m.icon className={`h-5 w-5 ${mode.id === m.id ? "text-primary" : "text-muted-foreground"}`} />
            <span className="text-sm font-semibold">{m.label}</span>
            <span className="text-[11px] leading-tight text-muted-foreground">{m.desc}</span>
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[380px_1fr]">
        <Card className="space-y-3 p-4">
          {mode.needImg && (
            preview ? (
              <div className="relative">
                <img src={preview} alt="আপলোড করা ছবি" className="max-h-72 w-full rounded-lg border object-contain" />
                <button onClick={() => { setFile(null); setPreview(null); }} className="absolute right-2 top-2 rounded-full bg-destructive p-1 text-destructive-foreground" aria-label="মুছুন"><X className="h-4 w-4" /></button>
              </div>
            ) : (
              <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed p-6 text-center">
                <Upload className="h-8 w-8 text-muted-foreground" />
                <span className="text-sm font-semibold">ডকুমেন্টের ছবি আপলোড করুন</span>
                <span className="text-xs text-muted-foreground">পরিষ্কার আলোতে তোলা ছবি (৮MB পর্যন্ত)</span>
                <input type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
              </label>
            )
          )}
          {mode.id === "restore" && (
            <div className="grid grid-cols-2 gap-2">
              <Button size="sm" variant={restoreOut === "text" ? "default" : "outline"} onClick={() => setRestoreOut("text")}><FileText className="mr-1 h-4 w-4" />নতুন করে টাইপ</Button>
              <Button size="sm" variant={restoreOut === "image" ? "default" : "outline"} onClick={() => setRestoreOut("image")}><ImageIcon className="mr-1 h-4 w-4" />ছবি পরিষ্কার</Button>
            </div>
          )}
          <Textarea rows={mode.needImg ? 3 : 8} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder={mode.ph} />
          <Button className="w-full" onClick={run} disabled={busy}>
            {busy ? <><Loader2 className="mr-1 h-4 w-4 animate-spin" />তৈরি হচ্ছে… ২০–৬০ সেকেন্ড</> : <><FilePlus2 className="mr-1 h-4 w-4" />তৈরি করুন (৳{PRICE})</>}
          </Button>
          <Link to="/recharge" className="flex items-center justify-center gap-1 text-xs text-primary"><Wallet className="h-3.5 w-3.5" />ব্যালেন্স রিচার্জ</Link>
        </Card>

        <Card className="flex min-h-[500px] flex-col p-0">
          <div className="flex items-center justify-between border-b p-3">
            <span className="text-sm font-semibold">{img ? "রিস্টোর করা ছবি" : "ফলাফল — লেখায় ক্লিক করে এডিট করুন"}</span>
            <div className="flex gap-2">
              {img && <Button size="sm" variant="outline" onClick={downloadImg}><Download className="mr-1 h-4 w-4" />ছবি</Button>}
              <Button size="sm" onClick={printDoc} disabled={!html && !img}><Printer className="mr-1 h-4 w-4" />প্রিন্ট / PDF</Button>
            </div>
          </div>
          <div className="flex-1 overflow-auto bg-muted p-3 md:p-6">
            {img ? (
              <img src={img} alt="রিস্টোর করা ডকুমেন্ট" className="mx-auto max-w-full rounded bg-background shadow" />
            ) : html ? (
              <div ref={docRef} contentEditable suppressContentEditableWarning
                className="ai-doc mx-auto min-h-[800px] max-w-[794px] bg-background p-10 text-foreground shadow outline-none [&_h1]:text-xl [&_h1]:font-bold [&_h2]:text-lg [&_h2]:font-bold [&_h3]:font-semibold [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:my-2 [&_table]:w-full [&_td]:border [&_td]:p-1 [&_th]:border [&_th]:p-1 [&_ul]:list-disc [&_ul]:pl-6"
                dangerouslySetInnerHTML={{ __html: html }} />
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-2 text-center text-muted-foreground">
                <FileText className="h-10 w-10" />
                <p className="text-sm">এখানে আপনার ডকুমেন্ট দেখাবে</p>
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
