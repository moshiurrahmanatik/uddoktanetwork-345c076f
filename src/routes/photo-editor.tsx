import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Camera, Download, Printer, Sparkles, Upload, Loader2, RotateCcw, Wallet, X, BookUser, Images, Stamp, Plane, Flag, Globe, Baby, Contact, SlidersHorizontal, Wand2, Droplets, Sun, Lightbulb, ScanFace, Scissors, Crop, CircleDot, Search, Palette, PenLine, QrCode } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import imgSuitBlack from "@/assets/dresses/suit-black.png";
import imgSuitGrey from "@/assets/dresses/suit-grey.png";
import imgBlazerNavy from "@/assets/dresses/blazer-navy.png";
import imgBlazerBrown from "@/assets/dresses/blazer-brown.png";
import imgShirtWhite from "@/assets/dresses/shirt-white.png";
import imgShirtBlue from "@/assets/dresses/shirt-blue.png";
import imgPanjabiWhite from "@/assets/dresses/panjabi-white.png";
import imgPanjabiBlack from "@/assets/dresses/panjabi-black.png";
import imgSareeRed from "@/assets/dresses/saree-red.png";
import imgSareeBlue from "@/assets/dresses/saree-blue.png";
import imgThreepiece from "@/assets/dresses/threepiece.png";
import imgHijab from "@/assets/dresses/hijab.png";
import { MobileUploadQR } from "@/components/MobileUploadQR";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { toast } from "sonner";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { toBnDigits } from "@/lib/utils";
import { REEDIT_KEY } from "@/lib/my-files";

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

const PRICE = 1;
const DPI = 300;
const mm = (v: number) => Math.round((v / 25.4) * DPI);
const bnToEn = (s: string) => s.replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d))).replace(/[^0-9.]/g, "");

const SIZES: { id: string; label: string; short: string; w: number; h: number; icon: LucideIcon }[] = [
  { id: "passport", label: "পাসপোর্ট", short: "পাসপোর্ট", w: 40, h: 50, icon: BookUser },
  { id: "dual", label: "ডুয়াল", short: "ডুয়াল", w: 40, h: 50, icon: Images },
  { id: "stamp", label: "স্ট্যাম্প", short: "স্ট্যাম্প", w: 20, h: 25, icon: Stamp },
  { id: "epass", label: "ই-পাস", short: "ই-পাস", w: 25, h: 30, icon: Plane },
  { id: "visa-us", label: "ভিসা (US)", short: "ভিসা US", w: 51, h: 51, icon: Flag },
  { id: "visa-bd", label: "ভিসা (বাংলাদেশ)", short: "ভিসা BD", w: 35, h: 45, icon: Globe },
  { id: "birth", label: "জন্ম নিবন্ধন", short: "জন্ম", w: 30, h: 40, icon: Baby },
  { id: "id", label: "আইডি কার্ড", short: "আইডি", w: 35, h: 45, icon: Contact },
];

const BGS: { label: string; color: string }[] = [
  { label: "সাদা", color: "#ffffff" }, { label: "অফ-হোয়াইট", color: "#f8f5ee" }, { label: "হালকা নীল", color: "#cfe3f7" },
  { label: "আকাশি", color: "#87ceeb" }, { label: "নীল", color: "#3b82f6" }, { label: "গাঢ় নীল", color: "#1e3a8a" },
  { label: "হালকা ধূসর", color: "#e5e7eb" }, { label: "ধূসর", color: "#9ca3af" }, { label: "গাঢ় ধূসর", color: "#4b5563" },
  { label: "কালো", color: "#111111" }, { label: "লাল", color: "#dc2626" }, { label: "মেরুন", color: "#7f1d1d" },
  { label: "গোলাপি", color: "#f9a8d4" }, { label: "কমলা", color: "#f97316" }, { label: "হলুদ", color: "#fde047" },
  { label: "ক্রিম", color: "#fef3c7" }, { label: "হালকা সবুজ", color: "#bbf7d0" }, { label: "সবুজ", color: "#16a34a" },
  { label: "গাঢ় সবুজ", color: "#14532d" }, { label: "ফিরোজা", color: "#14b8a6" }, { label: "বেগুনি", color: "#7c3aed" },
  { label: "ল্যাভেন্ডার", color: "#ddd6fe" }, { label: "বাদামি", color: "#92400e" }, { label: "বেইজ", color: "#e7d3b0" },
];

type DressColor = { label: string; hex: string; en: string };
const C = (label: string, hex: string, en: string): DressColor => ({ label, hex, en });
const DRESS_TYPES: { id: string; label: string; img: string; prompt: (c: string) => string; colors: DressColor[] }[] = [
  { id: "suit", label: "স্যুট ও টাই", img: imgSuitBlack, prompt: (c) => `a formal ${c} suit jacket with a white shirt and matching tie`,
    colors: [C("কালো", "#111111", "black"), C("ধূসর", "#6b7280", "grey"), C("নেভি", "#1e3a8a", "navy blue"), C("বাদামি", "#78350f", "brown"), C("মেরুন", "#7f1d1d", "maroon")] },
  { id: "blazer", label: "ব্লেজার", img: imgBlazerNavy, prompt: (c) => `a ${c} blazer over a white collared shirt`,
    colors: [C("নেভি", "#1e3a8a", "navy blue"), C("বাদামি", "#78350f", "dark brown"), C("কালো", "#111111", "black"), C("ধূসর", "#6b7280", "grey"), C("বেইজ", "#d6c4a0", "beige")] },
  { id: "shirt", label: "শার্ট", img: imgShirtWhite, prompt: (c) => `a neat ${c} formal collared shirt`,
    colors: [C("সাদা", "#ffffff", "white"), C("আকাশি", "#93c5fd", "light blue"), C("কালো", "#111111", "black"), C("লাল", "#dc2626", "red"), C("গোলাপি", "#f9a8d4", "pink"), C("সবুজ", "#16a34a", "green"), C("ধূসর", "#9ca3af", "grey")] },
  { id: "panjabi", label: "পাঞ্জাবি", img: imgPanjabiWhite, prompt: (c) => `a plain ${c} traditional Bangladeshi panjabi`,
    colors: [C("সাদা", "#ffffff", "white"), C("কালো", "#111111", "black"), C("ক্রিম", "#fef3c7", "cream"), C("আকাশি", "#93c5fd", "sky blue"), C("মেরুন", "#7f1d1d", "maroon"), C("সবুজ", "#166534", "dark green")] },
  { id: "saree", label: "শাড়ি", img: imgSareeRed, prompt: (c) => `an elegant ${c} traditional saree with matching blouse, keeping any existing headscarf exactly as is`,
    colors: [C("লাল", "#dc2626", "red"), C("নীল", "#2563eb", "blue"), C("সবুজ", "#16a34a", "green"), C("গোলাপি", "#ec4899", "pink"), C("হলুদ", "#eab308", "yellow"), C("বেগুনি", "#7c3aed", "purple")] },
  { id: "threepiece", label: "থ্রি-পিস", img: imgThreepiece, prompt: (c) => `a modest ${c} women's three-piece salwar kameez with dupatta, keeping any existing headscarf exactly as is`,
    colors: [C("গোলাপি", "#f472b6", "pink"), C("নীল", "#3b82f6", "blue"), C("সবুজ", "#22c55e", "green"), C("মেরুন", "#7f1d1d", "maroon"), C("কালো", "#111111", "black"), C("সাদা", "#ffffff", "white")] },
  { id: "hijab", label: "হিজাব ও আবায়া", img: imgHijab, prompt: (c) => `a modest ${c} hijab with a matching formal abaya`,
    colors: [C("কালো", "#111111", "black"), C("নেভি", "#1e3a8a", "navy blue"), C("বাদামি", "#78350f", "brown"), C("ধূসর", "#6b7280", "grey"), C("মেরুন", "#7f1d1d", "maroon")] },
];
// unused color-variant images kept for future
void [imgSuitGrey, imgBlazerBrown, imgShirtBlue, imgPanjabiBlack, imgSareeBlue];

const EXTRAS: { id: string; label: string; icon: LucideIcon; prompt: string }[] = [
  { id: "beauty", label: "সৌন্দর্য বৃদ্ধি", icon: Wand2, prompt: "subtly enhance the person's natural beauty while keeping their identity fully recognizable" },
  { id: "smooth", label: "ত্বক মসৃণ", icon: Droplets, prompt: "smooth the skin gently, removing temporary blemishes but keeping natural texture" },
  { id: "oil", label: "তৈলাক্ত ত্বক ঠিক", icon: Sun, prompt: "remove oily shine from the skin with a matte, even finish" },
  { id: "bright", label: "ছবি উজ্জ্বল", icon: Lightbulb, prompt: "brighten the photo with balanced exposure and vivid but natural colors" },
  { id: "studio", label: "স্টুডিও লাইটিং", icon: ScanFace, prompt: "apply professional studio lighting on the face, soft and even" },
  { id: "head", label: "মাথা সোজা", icon: Crop, prompt: "straighten the head so it faces the camera directly, level and centered" },
  { id: "hair", label: "চুল ঠিক", icon: Scissors, prompt: "tidy up stray hairs and make the hairstyle neat, keeping the same style" },
  { id: "halfbody", label: "হাফ বডি", icon: Crop, prompt: "frame as a half-body portrait showing head, shoulders and upper chest" },
  { id: "mole", label: "তিল/দাগ রাখা", icon: CircleDot, prompt: "keep all permanent moles and marks on the face exactly as they are" },
  { id: "nose", label: "নাক ফুল রাখুন", icon: Search, prompt: "keep the nose piercing/nose pin exactly as it is, do not remove it" },
  { id: "lipstick", label: "লিপস্টিক", icon: Palette, prompt: "apply a natural, subtle lipstick shade on the lips" },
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
  const [bg, setBg] = useState<string | null>("#ffffff");
  const [dressType, setDressType] = useState<string | null>(null);
  const [dressColor, setDressColor] = useState(0);
  const [qrOpen, setQrOpen] = useState(false);
  const activeDress = DRESS_TYPES.find((x) => x.id === dressType) ?? null;
  const dress = activeDress
    ? (() => { const c = activeDress.colors[dressColor] ?? activeDress.colors[0]; return { label: `${c.label} ${activeDress.label}`, prompt: activeDress.prompt(c.en) }; })()
    : null;
  const bgLabel = (hex: string) => BGS.find((b) => b.color === hex)?.label ?? "কাস্টম রং";
  const [size, setSize] = useState(SIZES[0]);
  const [zoom, setZoom] = useState(1);
  const [ox, setOx] = useState(0);
  const [oy, setOy] = useState(0);
  const [paper, setPaper] = useState(PAPERS[0]);
  const [copies, setCopies] = useState(8);
  const [origSrc, setOrigSrc] = useState<string | null>(null);
  const [file2, setFile2] = useState<File | null>(null);
  const [src2, setSrc2] = useState<string | null>(null);
  const [origSrc2, setOrigSrc2] = useState<string | null>(null);
  const [zoom2, setZoom2] = useState(1);
  const [ox2, setOx2] = useState(0);
  const [oy2, setOy2] = useState(0);
  const [activeSlot, setActiveSlot] = useState<1 | 2>(1);
  const [cropOpen, setCropOpen] = useState(false);
  const [cropZ, setCropZ] = useState(1);
  const [cropX, setCropX] = useState(0);
  const [cropY, setCropY] = useState(0);
  const [history, setHistory] = useState<{ id: string; url: string; label: string }[]>([]);
  const [useCustom, setUseCustom] = useState(false);
  const [cw, setCw] = useState("");
  const [ch, setCh] = useState("");
  const [customPrompt, setCustomPrompt] = useState("");
  const [extras, setExtras] = useState<string[]>([]);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const imgRef2 = useRef<HTMLImageElement | null>(null);
  const previewRef = useRef<HTMLCanvasElement>(null);
  const previewRef2 = useRef<HTMLCanvasElement>(null);
  const isDual = size.id === "dual";

  const cwN = parseFloat(bnToEn(cw)) || 0;
  const chN = parseFloat(bnToEn(ch)) || 0;
  const customOk = cwN >= 10 && cwN <= 120 && chN >= 10 && chN <= 120;
  const activeSize = useMemo(
    () => (useCustom && customOk ? { id: "custom", label: "নিজের সাইজ", w: Math.round(cwN), h: Math.round(chN) } : size),
    [useCustom, customOk, cwN, chN, size]
  );

  // ডাটাবেস থেকে সাম্প্রতিক এডিট লোড (পেজ রিফ্রেশেও থাকে)
  async function loadHistory() {
    const { data: rows } = await supabase
      .from("photo_edits" as any)
      .select("id, storage_path, label")
      .order("created_at", { ascending: false })
      .limit(20);
    if (!rows?.length) { setHistory([]); return; }
    const paths = (rows as any[]).map((r) => r.storage_path);
    const { data: signed } = await supabase.storage.from("photo-edits").createSignedUrls(paths, 60 * 60);
    const urlMap = new Map((signed || []).map((s: any) => [s.path, s.signedUrl]));
    setHistory(
      (rows as any[])
        .map((r) => ({ id: r.id, url: urlMap.get(r.storage_path) || "", label: r.label || "AI এডিট" }))
        .filter((r) => r.url)
    );
  }
  useEffect(() => { loadHistory(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);
  useEffect(() => {
    const u = sessionStorage.getItem(REEDIT_KEY);
    if (u) { sessionStorage.removeItem(REEDIT_KEY); loadForEdit(u); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!src) return;
    const img = new Image();
    img.onload = () => { imgRef.current = img; draw(); };
    if (!src.startsWith("blob:") && !src.startsWith("data:")) img.crossOrigin = "anonymous";
    img.src = src;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src]);

  useEffect(() => {
    if (!src2) { imgRef2.current = null; return; }
    const img = new Image();
    img.onload = () => { imgRef2.current = img; draw(); };
    if (!src2.startsWith("blob:") && !src2.startsWith("data:")) img.crossOrigin = "anonymous";
    img.src = src2;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src2]);

  useEffect(() => { draw(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [activeSize, zoom, ox, oy, zoom2, ox2, oy2]);

  function renderCrop(canvas: HTMLCanvasElement, wPx: number, hPx: number, img = imgRef.current, z = zoom, px = ox, py = oy) {
    canvas.width = wPx; canvas.height = hPx;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, wPx, hPx);
    if (!img) return;
    // পুরো ছবি ফ্রেমে রাখা (কাটবে না); ফাঁকা অংশ ছবির ব্যাকগ্রাউন্ড রঙে ভরাট
    try {
      const t = document.createElement("canvas"); t.width = 1; t.height = 1;
      const tc = t.getContext("2d")!;
      tc.drawImage(img, 0, 0, Math.max(1, img.width * 0.05), Math.max(1, img.height * 0.05), 0, 0, 1, 1);
      const [r, g, b] = tc.getImageData(0, 0, 1, 1).data;
      ctx.fillStyle = `rgb(${r},${g},${b})`; ctx.fillRect(0, 0, wPx, hPx);
    } catch { /* cross-origin — সাদা থাকবে */ }
    const scale = Math.min(wPx / img.width, hPx / img.height) * z;
    const dw = img.width * scale, dh = img.height * scale;
    const x = (wPx - dw) / 2 + (px / 100) * dw;
    const y = (hPx - dh) / 2 + (py / 100) * dh;
    ctx.drawImage(img, x, y, dw, dh);
  }

  function draw() {
    if (previewRef.current) renderCrop(previewRef.current, activeSize.w * 6, activeSize.h * 6);
    if (previewRef2.current) renderCrop(previewRef2.current, activeSize.w * 6, activeSize.h * 6, imgRef2.current, zoom2, ox2, oy2);
  }

  // আসল ছবি ক্রপ (সাইজের অনুপাতে, পূর্ণ রেজোলিউশনে)
  async function applyCrop() {
    const img = imgRef.current;
    if (!img) return;
    const ar = activeSize.w / activeSize.h;
    let W = img.width, H = Math.round(img.width / ar);
    if (H > img.height) { H = img.height; W = Math.round(img.height * ar); }
    const c = document.createElement("canvas");
    renderCrop(c, W, H, img, cropZ, cropX, cropY);
    const blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), "image/jpeg", 0.95));
    const f = new File([blob], "cropped.jpg", { type: "image/jpeg" });
    setFile(f);
    const u = URL.createObjectURL(f);
    setSrc(u); setOrigSrc(u);
    setZoom(1); setOx(0); setOy(0);
    setCropOpen(false);
    toast.success("ছবি ক্রপ হয়েছে");
  }

  async function loadForEdit(url: string) {
    try {
      const blob = await (await fetch(url)).blob();
      const f = new File([blob], "reedit.jpg", { type: blob.type || "image/jpeg" });
      const u = URL.createObjectURL(f);
      setFile(f); setSrc(u); setOrigSrc(u);
      setZoom(1); setOx(0); setOy(0);
      window.scrollTo({ top: 0, behavior: "smooth" });
      toast.success("ছবিটি আবার এডিটের জন্য লোড হয়েছে");
    } catch {
      toast.error("ছবি লোড করা যায়নি");
    }
  }

  function onPick(f: File | undefined, slot: 1 | 2 = 1) {
    if (!f) return;
    if (!f.type.startsWith("image/")) return toast.error("শুধু ছবি ফাইল দিন");
    if (f.size > 8 * 1024 * 1024) return toast.error("ছবি ৮MB-এর কম হতে হবে");
    const u = URL.createObjectURL(f);
    if (slot === 2) {
      setFile2(f); setSrc2(u); setOrigSrc2(u);
      setZoom2(1); setOx2(0); setOy2(0);
    } else {
      setFile(f); setSrc(u); setOrigSrc(u);
      setZoom(1); setOx(0); setOy(0);
    }
  }

  async function runAi() {
    const userPrompt = customPrompt.trim();
    if (!file || (!bg && !dress && !userPrompt && extras.length === 0)) return toast.error("ব্যাকগ্রাউন্ড, পোশাক, নির্দেশনা বা নিজের প্রম্পট বেছে নিন");
    const parts: string[] = [];
    const d = dress;
    const ex = EXTRAS.filter((x) => extras.includes(x.id));
    if (bg) parts.push(`Replace the background with a plain solid color (${bg.toUpperCase()}) studio background`);
    if (d) parts.push(`dress the person in ${d.prompt}`);
    ex.forEach((x) => parts.push(x.prompt));
    if (userPrompt) parts.push(`follow this additional user instruction (written in Bengali): "${userPrompt}"`);
    const prompt = `${parts.join(", and ")}. This is an official ID/passport photo. Keep the person's face, identity, facial features, skin tone, hairstyle, expression, head position and pose exactly unchanged except where the instructions above say otherwise. Even, soft frontal lighting. Photorealistic, no text.`;
    const label = `AI ফটো: ${[bg && `ব্যাকগ্রাউন্ড ${bgLabel(bg)}`, d?.label, ...ex.map((x) => x.label), userPrompt && "নিজের প্রম্পট"].filter(Boolean).join(", ")}`;

    const targets: [File, (u: string, f: File) => void][] = [[file, (u, f) => { setFile(f); setSrc(u); }]];
    if (isDual && file2) targets.push([file2, (u, f) => { setFile2(f); setSrc2(u); }]);

    // ফ্রি অন-ডিভাইস ব্যাকগ্রাউন্ড বদল — আনলিমিটেড, কোনো টাকা কাটে না
    const freeBg = async (color: string) => {
      const { removeBackground } = await import("@imgly/background-removal");
      for (const [f, apply] of targets) {
        const cut = await removeBackground(f);
        const img = await createImageBitmap(cut);
        const c = document.createElement("canvas");
        c.width = img.width; c.height = img.height;
        const ctx = c.getContext("2d")!;
        ctx.fillStyle = color; ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0);
        const blob = await new Promise<Blob>((r, j) => c.toBlob((b) => b ? r(b) : j(new Error("fail")), "image/jpeg", 0.95));
        apply(URL.createObjectURL(blob), new File([blob], "edited.jpg", { type: "image/jpeg" }));
      }
    };
    const onlyBg = !!bg && !d && !userPrompt && ex.length === 0;

    setBusy(true);
    try {
      if (onlyBg) {
        toast.info("ফ্রি এডিট চলছে — প্রথমবার একটু সময় লাগতে পারে");
        await freeBg(bg!);
        toast.success("ব্যাকগ্রাউন্ড বদল সম্পন্ন — ফ্রি");
        return;
      }
      const { data: s } = await supabase.auth.getSession();
      const token = s.session?.access_token;
      if (!token) { toast.error("আগে লগইন করুন"); return; }
      let done = 0;
      for (const [f, apply] of targets) {
        const fd = new FormData();
        fd.append("image", f);
        fd.append("prompt", prompt);
        fd.append("label", label);
        fd.append("size_label", activeSize.label);
        const res = await fetch("/api/photo-edit", { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: fd });
        const out = await res.json().catch(() => ({}));
        if (!res.ok) {
          if (res.status !== 402 && bg) {
            toast.info("AI ব্যস্ত — ফ্রি মোডে শুধু ব্যাকগ্রাউন্ড বদলানো হচ্ছে");
            await freeBg(bg);
            toast.success("ব্যাকগ্রাউন্ড বদল সম্পন্ন — ফ্রি");
          } else toast.error(out.error || "এডিট ব্যর্থ হয়েছে");
          break;
        }
        const blob = await (await fetch(out.image)).blob();
        apply(URL.createObjectURL(blob), new File([blob], "edited.jpg", { type: "image/jpeg" }));
        done++;
      }
      if (done) {
        loadHistory();
        toast.success(`এডিট সম্পন্ন — ৳${toBnDigits(PRICE * done)} কাটা হয়েছে`);
        qc.invalidateQueries();
      }
    } catch {
      toast.error("এডিট ব্যর্থ হয়েছে — আবার চেষ্টা করুন");
    } finally {
      setBusy(false);
    }
  }

  const canvasBlob = (canvas: HTMLCanvasElement) =>
    new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("ছবি তৈরি করা যায়নি")), "image/jpeg", 0.95);
    });

  function saveBlob(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  async function download() {
    if (!imgRef.current) return toast.error("আগে একটি ছবি আপলোড করুন");
    const filename = (suffix: string) => `photo-${activeSize.id}-${activeSize.w}x${activeSize.h}mm${suffix}.jpg`;
    const c = document.createElement("canvas");
    renderCrop(c, mm(activeSize.w), mm(activeSize.h));
    try {
      saveBlob(await canvasBlob(c), filename(isDual ? "-1" : ""));
      if (isDual && imgRef2.current) {
        const c2 = document.createElement("canvas");
        renderCrop(c2, mm(activeSize.w), mm(activeSize.h), imgRef2.current, zoom2, ox2, oy2);
        saveBlob(await canvasBlob(c2), filename("-2"));
      }
      toast.success("JPG ডাউনলোড হয়েছে");
    } catch {
      toast.error("JPG তৈরি করা যায়নি — ছবিটি আবার আপলোড করুন");
    }
  }

  function buildSheetCanvas() {
    const one = document.createElement("canvas");
    renderCrop(one, mm(activeSize.w), mm(activeSize.h));
    let two: HTMLCanvasElement | null = null;
    if (isDual && imgRef2.current) {
      two = document.createElement("canvas");
      renderCrop(two, mm(activeSize.w), mm(activeSize.h), imgRef2.current, zoom2, ox2, oy2);
    }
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
      ctx.drawImage(two && i % 2 === 1 ? two : one, x, y);
      ctx.strokeStyle = "#cccccc"; ctx.lineWidth = 2; ctx.strokeRect(x, y, one.width, one.height);
    }
    if (copies > cols * rows) toast.message(`এই কাগজে সর্বোচ্চ ${toBnDigits(cols * rows)}টি ছবি ধরে`);
    return sheet;
  }

  async function downloadSheet() {
    if (!imgRef.current) return toast.error("আগে একটি ছবি আপলোড করুন");
    try {
      saveBlob(await canvasBlob(buildSheetCanvas()), `print-sheet-${paper.id}.jpg`);
      toast.success("প্রিন্ট শিট ডাউনলোড হয়েছে");
    } catch {
      toast.error("প্রিন্ট শিট তৈরি করা যায়নি — ছবিটি আবার আপলোড করুন");
    }
  }

  async function printSheet() {
    if (!imgRef.current) return toast.error("আগে একটি ছবি আপলোড করুন");
    const w = window.open("", "_blank");
    if (!w) return toast.error("পপআপ ব্লক — অনুমতি দিন");
    w.document.write(`<html lang="bn"><head><title>প্রিন্ট প্রস্তুত হচ্ছে…</title></head><body style="font-family:sans-serif;text-align:center;padding:40px">প্রিন্ট প্রস্তুত হচ্ছে…</body></html>`);
    try {
      const url = URL.createObjectURL(await canvasBlob(buildSheetCanvas()));
      w.document.open();
      w.document.write(`<html lang="bn"><head><title>প্রিন্ট শিট</title><style>@page{size:${paper.w}mm ${paper.h}mm;margin:0}html,body{margin:0;padding:0}img{width:${paper.w}mm;height:${paper.h}mm;display:block}</style></head><body><img src="${url}" onload="setTimeout(()=>window.print(),300)"/></body></html>`);
      w.document.close();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      w.close();
      toast.error("প্রিন্ট শিট তৈরি করা যায়নি — ছবিটি আবার আপলোড করুন");
    }
  }

  const tile = (active: boolean) =>
    `relative flex flex-col items-center justify-center gap-1 rounded-lg border p-1.5 text-[10px] leading-tight transition ${active ? "border-primary bg-primary/10 text-primary font-semibold ring-2 ring-primary/30" : "border-border bg-card hover:bg-muted"}`;
  const head = (t: string, extra?: React.ReactNode) => (
    <div className="flex items-center justify-between border-l-4 border-primary pl-2 text-sm font-semibold">
      <span>{t}</span>{extra}
    </div>
  );

  const uploadBox = (slot: 1 | 2 = 1, title = "আপনার ছবি আপলোড করুন") => (
    <label className="flex h-full cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-background/30 p-6 text-center text-background">
      <Upload className="h-8 w-8 opacity-70" />
      <div className="text-sm font-semibold">{title}</div>
      <div className="text-xs opacity-70">সামনে থেকে তোলা পরিষ্কার ছবি (৮MB পর্যন্ত)</div>
      <span className="mt-1 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground">ছবি আপলোড করুন</span>
      <input type="file" accept="image/*" className="hidden" onChange={(e) => onPick(e.target.files?.[0], slot)} />
      {slot === 1 && (
        <button type="button" onClick={(e) => { e.preventDefault(); setQrOpen(true); }}
          className="mt-1 inline-flex items-center gap-1.5 rounded-md border border-background/40 px-3 py-1.5 text-xs font-semibold">
          <QrCode className="h-4 w-4" />মোবাইল থেকে আপলোড (QR স্ক্যান)
        </button>
      )}
    </label>
  );

  const clearSlot = (slot: 1 | 2) => {
    if (slot === 2) { setSrc2(null); setFile2(null); setOrigSrc2(null); }
    else { setSrc(null); setFile(null); setOrigSrc(null); }
  };

  const slotPanel = (slot: 1 | 2, oSrc: string | null, title: string) => (
    <div className="relative h-full min-h-[240px] rounded-lg lg:min-h-0">
      {oSrc ? (
        <div className="flex h-full flex-col items-center justify-center gap-2 rounded-lg border border-background/20 p-3">
          <span className="text-xs text-background/70">{title}</span>
          <img src={oSrc} alt={title} className="min-h-0 max-h-[280px] max-w-full rounded object-contain" />
          <button aria-label="মুছুন" onClick={() => clearSlot(slot)}
            className="absolute right-2 top-2 rounded-full bg-destructive p-1 text-destructive-foreground shadow">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : uploadBox(slot, title)}
    </div>
  );

  return (
    <div className="w-full min-w-0 space-y-4">
      {qrOpen && <MobileUploadQR onClose={() => setQrOpen(false)} onFile={(f) => { setQrOpen(false); onPick(f); }} />}
      <div className="grid min-w-0 gap-3 lg:grid-cols-[240px_minmax(0,1fr)_220px] xl:grid-cols-[minmax(280px,1fr)_minmax(0,1.7fr)_minmax(260px,1fr)]">
        {/* Left: settings */}
        <Card className="space-y-4 p-4">
          <div className="flex items-center gap-2 font-bold"><Camera className="h-5 w-5 text-primary" /> ছবির সেটিংস</div>

          <div className="space-y-2">
            {head("ছবির সাইজ")}
            <div className="grid grid-cols-4 gap-1.5">
              {SIZES.map((s) => (
                <button key={s.id} className={tile(size.id === s.id)} onClick={() => setSize(s)}>
                  <s.icon className="h-4 w-4" />
                  <span className="font-bold">{toBnDigits(s.w)}×{toBnDigits(s.h)}</span>
                  <span className="line-clamp-1">{s.short}</span>
                </button>
              ))}
              <button className={tile(useCustom)} onClick={() => setUseCustom(true)}>
                <SlidersHorizontal className="h-4 w-4" />
                <span className="font-bold">{useCustom && customOk ? `${toBnDigits(activeSize.w)}×${toBnDigits(activeSize.h)}` : "নিজের"}</span>
                <span>সাইজ</span>
              </button>
            </div>
            {useCustom && (
              <>
                <div className="flex items-center gap-1.5">
                  <Input inputMode="decimal" placeholder="প্রস্থ" value={cw} onChange={(e) => setCw(e.target.value)} className="h-8 text-xs" />
                  <span className="text-xs text-muted-foreground">×</span>
                  <Input inputMode="decimal" placeholder="উচ্চতা" value={ch} onChange={(e) => setCh(e.target.value)} className="h-8 text-xs" />
                  <span className="text-xs text-muted-foreground">মিমি</span>
                </div>
                {!customOk && <p className="text-[10px] text-destructive">প্রস্থ ও উচ্চতা ১০–১২০ মিমি-এর মধ্যে দিন</p>}
              </>
            )}
          </div>

          <div className="space-y-2">
            {head("ব্যাকগ্রাউন্ড")}
            <div className="flex flex-wrap gap-1.5">
              <button title="বদলাবো না" onClick={() => setBg(null)} className={`flex h-8 w-8 items-center justify-center rounded-lg border text-[10px] ${bg === null ? "ring-2 ring-primary" : ""}`}>✕</button>
              {BGS.map((b) => (
                <button key={b.color} title={b.label} aria-label={b.label} onClick={() => setBg(b.color)}
                  className={`h-8 w-8 rounded-lg border ${bg === b.color ? "ring-2 ring-primary ring-offset-2" : ""}`}
                  style={{ background: b.color }} />
              ))}
              <label title="কাস্টম রং" className={`relative flex h-8 w-8 cursor-pointer items-center justify-center overflow-hidden rounded-lg border ${bg && !BGS.some((b) => b.color === bg) ? "ring-2 ring-primary ring-offset-2" : ""}`}
                style={{ background: bg && !BGS.some((b) => b.color === bg) ? bg : undefined }}>
                <Palette className="h-4 w-4" />
                <input type="color" className="absolute inset-0 cursor-pointer opacity-0" value={bg ?? "#ffffff"} onChange={(e) => setBg(e.target.value)} />
              </label>
            </div>
            {bg && <div className="text-[11px] text-muted-foreground">বাছাই: {bgLabel(bg)} ({bg})</div>}
          </div>

          <div className="space-y-2">
            {head("পোশাক স্টাইল")}
            <div className="grid grid-cols-3 gap-1.5">
              <button className={tile(dressType === null)} onClick={() => setDressType(null)}><RotateCcw className="h-4 w-4" />বদলাবো না</button>
              {DRESS_TYPES.map((d) => (
                <button key={d.id} className={tile(dressType === d.id)} onClick={() => { setDressType(d.id); setDressColor(0); }}>
                  <img src={d.img} alt={d.label} loading="lazy" className="h-10 w-10 rounded object-contain" />
                  <span className="line-clamp-2">{d.label}</span>
                </button>
              ))}
            </div>
            {activeDress && (
              <div className="rounded-lg border bg-muted/40 p-2">
                <div className="mb-1.5 text-[11px] font-semibold">{activeDress.label}-এর রং বাছুন</div>
                <div className="flex flex-wrap gap-1.5">
                  {activeDress.colors.map((c, i) => (
                    <button key={c.en} onClick={() => setDressColor(i)}
                      className={`flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] ${dressColor === i ? "border-primary bg-primary/10 font-semibold text-primary" : "bg-card"}`}>
                      <span className="h-3.5 w-3.5 rounded-full border" style={{ background: c.hex }} />{c.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="space-y-2">
            {head("অতিরিক্ত নির্দেশনা")}
            <div className="grid grid-cols-3 gap-1.5">
              {EXTRAS.map((x) => (
                <button
                  key={x.id}
                  className={tile(extras.includes(x.id))}
                  onClick={() => setExtras((p) => (p.includes(x.id) ? p.filter((i) => i !== x.id) : [...p, x.id]))}
                >
                  <x.icon className="h-4 w-4" />
                  <span className="line-clamp-2">{x.label}</span>
                </button>
              ))}
            </div>
            <p className="text-[10px] text-muted-foreground">একাধিক বেছে নিতে পারেন — আবার চাপ দিলে বাদ যাবে।</p>
          </div>

          {useCustom && (
          <div className="space-y-2">
            {head("নিজের প্রম্পট (বাংলায়)")}
            <Textarea
              placeholder="যেমন: চশমা সরিয়ে দিন, চুল গোছান, ছবি আরও পরিষ্কার করুন…"
              value={customPrompt}
              onChange={(e) => setCustomPrompt(e.target.value)}
              rows={3}
              maxLength={300}
              className="text-sm"
            />
            <p className="text-[10px] text-muted-foreground">ঐচ্ছিক — ব্যাকগ্রাউন্ড বা পোশাক ছাড়াও শুধু নিজের কথা লিখেই এডিট করাতে পারেন।</p>
          </div>
          )}

          <Button className="w-full" disabled={!src || busy || (!bg && !dress && !customPrompt.trim() && extras.length === 0)} onClick={runAi}>
            {busy ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Sparkles className="mr-1 h-4 w-4" />} ছবি জেনারেট করুন (৳{toBnDigits(PRICE)})
          </Button>
          <Link to="/recharge" className="flex items-center justify-center gap-1 text-xs text-primary"><Wallet className="h-3 w-3" /> ব্যালেন্স রিচার্জ</Link>
        </Card>

        {/* Center: dark canvas */}
        <div className="flex min-h-[440px] self-start overflow-hidden rounded-xl bg-foreground p-3 shadow-lg lg:h-[clamp(420px,62dvh,520px)] lg:min-h-0">
          <div className="flex min-h-0 w-full flex-col">
          <div className="grid min-h-0 flex-1 gap-3 sm:grid-cols-2">
            {isDual ? (
              <>
                {slotPanel(1, origSrc, "বাম দিকের ছবি আপলোড করুন")}
                {slotPanel(2, origSrc2, "ডান দিকের ছবি আপলোড করুন")}
              </>
            ) : slotPanel(1, origSrc, "আসল ছবি")}
            <div className={`relative flex min-h-[240px] flex-col items-center justify-center gap-2 rounded-lg border border-background/20 p-3 lg:min-h-0 ${isDual ? "sm:col-span-2" : ""}`}>
              <span className="text-xs text-background/70">ফলাফল ({toBnDigits(activeSize.w)}×{toBnDigits(activeSize.h)} মিমি)</span>
              <div className={`flex items-center justify-center gap-3 ${isDual ? "flex-row flex-wrap" : ""}`}>
                {src ? <canvas ref={previewRef} className="max-h-[280px] w-auto max-w-full rounded shadow" />
                  : <div className="text-sm text-background/60">এখানে এডিট করা ছবি দেখাবে</div>}
                {isDual && src2 && <canvas ref={previewRef2} className="max-h-[280px] w-auto max-w-full rounded shadow" />}
              </div>
              {busy && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-xl bg-foreground/85 text-background">
                  <Loader2 className="h-8 w-8 animate-spin" />
                  <span className="text-sm">AI এডিট হচ্ছে… ২০–৬০ সেকেন্ড</span>
                </div>
              )}
            </div>
          </div>
          {(src || src2) && (
            <div className="mt-2 flex shrink-0 flex-wrap justify-center gap-2 border-t border-background/15 pt-2">
              {src && (
                <Button variant="outline" size="sm" onClick={() => { setCropZ(1); setCropX(0); setCropY(0); setCropOpen(true); }}>
                  <Crop className="mr-1 h-4 w-4" /> ছবি ক্রপ করুন
                </Button>
              )}
              <Button variant="destructive" size="sm" onClick={() => { clearSlot(1); clearSlot(2); }}>
                <X className="mr-1 h-4 w-4" /> ছবি মুছে নতুন করুন
              </Button>
            </div>
          )}
          </div>
        </div>

        {/* Right: adjust + print */}
        <Card className="space-y-4 p-4">
          <div className="space-y-3">
            {head("ক্রপ ঠিক করুন")}
            {isDual && src2 && (
              <div className="grid grid-cols-2 gap-1.5">
                <button className={tile(activeSlot === 1)} onClick={() => setActiveSlot(1)}>বামের ছবি</button>
                <button className={tile(activeSlot === 2)} onClick={() => setActiveSlot(2)}>ডানের ছবি</button>
              </div>
            )}
            <div><Label className="text-xs">জুম</Label><Slider min={1} max={3} step={0.01} value={[activeSlot === 2 ? zoom2 : zoom]} onValueChange={(v) => (activeSlot === 2 ? setZoom2 : setZoom)(v[0])} /></div>
            <div><Label className="text-xs">ডানে-বামে</Label><Slider min={-30} max={30} step={0.5} value={[activeSlot === 2 ? ox2 : ox]} onValueChange={(v) => (activeSlot === 2 ? setOx2 : setOx)(v[0])} /></div>
            <div><Label className="text-xs">উপরে-নিচে</Label><Slider min={-30} max={30} step={0.5} value={[activeSlot === 2 ? oy2 : oy]} onValueChange={(v) => (activeSlot === 2 ? setOy2 : setOy)(v[0])} /></div>
            <Button className="w-full" size="sm" disabled={!src} onClick={download}><Download className="mr-1 h-4 w-4" /> JPG ডাউনলোড</Button>
          </div>
          <div className="space-y-3">
            {head("প্রিন্ট শিট")}
            <div className="grid grid-cols-2 gap-1.5">
              {PAPERS.map((p) => (
                <button key={p.id} className={tile(paper.id === p.id)} onClick={() => setPaper(p)}>{p.label}</button>
              ))}
            </div>
            <div><Label className="text-xs">কপি: {toBnDigits(copies)}</Label><Slider min={1} max={40} step={1} value={[copies]} onValueChange={(v) => setCopies(v[0])} /></div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" className="flex-1" disabled={!src} onClick={downloadSheet}><Download className="h-4 w-4" /></Button>
              <Button size="sm" className="flex-1" disabled={!src} onClick={printSheet}><Printer className="mr-1 h-4 w-4" /> প্রিন্ট</Button>
            </div>
          </div>
        </Card>
      </div>

      {/* ক্রপ মডাল */}
      {cropOpen && origSrc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/60 p-4" onClick={() => setCropOpen(false)}>
          <div className="w-full max-w-md rounded-2xl bg-card p-4 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="font-bold">ছবি ক্রপ করুন ({toBnDigits(activeSize.w)}×{toBnDigits(activeSize.h)} মিমি অনুপাতে)</h3>
              <button aria-label="বন্ধ" onClick={() => setCropOpen(false)} className="rounded p-1 hover:bg-muted"><X className="h-4 w-4" /></button>
            </div>
            <div className="relative mx-auto overflow-hidden rounded-lg bg-muted" style={{ aspectRatio: `${activeSize.w}/${activeSize.h}`, maxHeight: 360 }}>
              <img src={origSrc} alt="ক্রপ" className="absolute left-1/2 top-1/2 max-w-none"
                style={{ width: "100%", transform: `translate(calc(-50% + ${cropX}%), calc(-50% + ${cropY}%)) scale(${cropZ})`, transformOrigin: "center" }} />
            </div>
            <div className="mt-3 space-y-2">
              <div><Label className="text-xs">জুম</Label><Slider min={1} max={3} step={0.01} value={[cropZ]} onValueChange={(v) => setCropZ(v[0])} /></div>
              <div><Label className="text-xs">ডানে-বামে</Label><Slider min={-50} max={50} step={0.5} value={[cropX]} onValueChange={(v) => setCropX(v[0])} /></div>
              <div><Label className="text-xs">উপরে-নিচে</Label><Slider min={-50} max={50} step={0.5} value={[cropY]} onValueChange={(v) => setCropY(v[0])} /></div>
            </div>
            <div className="mt-3 flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setCropOpen(false)}>বাতিল</Button>
              <Button className="flex-1" onClick={applyCrop}><Crop className="mr-1 h-4 w-4" /> ক্রপ করুন</Button>
            </div>
          </div>
        </div>
      )}

      {/* Recent edits */}
      <Card className="p-4">
        {head("সাম্প্রতিক এডিট করা ছবি", <span className="text-xs font-normal text-muted-foreground">{toBnDigits(history.length)}টি</span>)}
        {history.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">এখনো কোনো ছবি এডিট করা হয়নি।</p>
        ) : (
          <div className="mt-3 flex gap-3 overflow-x-auto pb-2">
            {history.map((h, i) => (
              <button key={h.id} onClick={() => loadForEdit(h.url)} title="আবার এডিট করুন" className="shrink-0 overflow-hidden rounded-lg border hover:ring-2 hover:ring-primary">
                <img src={h.url} alt={`এডিট ${i + 1}`} className="h-36 w-28 object-cover" />
              </button>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
