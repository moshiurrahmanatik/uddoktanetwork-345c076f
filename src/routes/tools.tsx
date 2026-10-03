import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Wrench, Calculator, Calendar, Coins, Ruler, QrCode, ImageDown,
  Percent, Receipt, Search, Copy, Check, Download, Type, Link as LinkIcon,
  CalendarDays, HeartPulse, TrendingUp, Code2, Braces, DollarSign,
  Globe, ExternalLink, Building2, GraduationCap, Plane, ShoppingBag,
  Newspaper, Banknote, Briefcase, Stethoscope, Hash, Crop, RotateCcw,
  Expand, Star, Camera, FileText, LayoutTemplate, Images, CalendarClock,
} from "lucide-react";
// qrcode is loaded dynamically inside QrTool below.
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { toBnDigits } from "@/lib/utils";
import {
  PdfMergeTool, PdfPagesTool, PdfWatermarkTool, PdfToImgTool, Img2PdfTool, Id2PdfTool,
  ImgWatermarkTool, ImgConvertTool, JobPhotoTool, SignatureTool, BarcodeTool, NoticeTool,
  OcrTool, VideoTool,
} from "@/components/tools-extra";

export const Route = createFileRoute("/tools")({
  head: () => ({
    meta: [
      { title: "টুলস ও ক্যালকুলেটর — উদ্যোক্তা নেটওয়ার্ক" },
      { name: "description", content: "বয়স, EMI, ট্যাক্স, ইউনিট কনভার্টার, QR জেনারেটর, ইমেজ কম্প্রেস — উদ্যোক্তা ও দোকানের দৈনন্দিন কাজের জন্য সবকিছু এক জায়গায়।" },
    ],
  }),
  component: ToolsPage,
});

type ToolKey =
  | "calculator" | "age" | "emi" | "tax" | "percent" | "convert"
  | "qr" | "image" | "text" | "url"
  | "datediff" | "bmi" | "profit" | "base64" | "json" | "currency" | "discount"
  | "num2words" | "datefmt" | "imgresize" | "imgcrop" | "imgrotate"
  | "pdfmerge" | "pdfsplit" | "pdfremove" | "pdfrotate" | "pdfwatermark" | "pdftoimg"
  | "img2pdf" | "id2pdf" | "imgwatermark" | "imgconvert" | "signature" | "barcode"
  | "jobphoto" | "notice" | "ocr"
  | "videocompress" | "videotrim" | "videoaudio" | "videospeed" | "videogif" | "videorotate";

type ToolCat = "calc" | "image" | "text" | "general" | "pdf" | "video";
const CATS: { key: ToolCat | "all" | "fav"; label: string }[] = [
  { key: "all", label: "সব" },
  { key: "fav", label: "প্রিয়" },
  { key: "calc", label: "ক্যালকুলেটর" },
  { key: "pdf", label: "পিডিএফ টুলস" },
  { key: "image", label: "ইমেজ টুলস" },
  { key: "video", label: "ভিডিও টুলস" },
  { key: "text", label: "টেক্সট টুলস" },
  { key: "general", label: "সাধারণ" },
];

type ToolDef = { key: ToolKey; title: string; desc: string; icon: any; color: string; cat: ToolCat; badge?: "নতুন" | "হট" };

const TOOLS: ToolDef[] = [
  { key: "calculator", title: "ক্যালকুলেটর", desc: "সাধারণ গণনা", icon: Calculator, color: "from-blue-500 to-blue-600", cat: "calc" },
  { key: "age", title: "বয়স ক্যালকুলেটর", desc: "জন্ম তারিখ থেকে সঠিক বয়স", icon: Calendar, color: "from-emerald-500 to-emerald-600", cat: "calc" },
  { key: "datediff", title: "তারিখের পার্থক্য", desc: "দুই তারিখের মাঝে দিন/মাস/বছর", icon: CalendarDays, color: "from-sky-500 to-sky-600", cat: "calc" },
  { key: "datefmt", title: "তারিখ ফরম্যাট", desc: "বাংলা/ইংরেজি তারিখ ও বার", icon: CalendarClock, color: "from-cyan-500 to-sky-600", cat: "calc", badge: "নতুন" },
  { key: "emi", title: "EMI ক্যালকুলেটর", desc: "মাসিক কিস্তি ও সুদ", icon: Coins, color: "from-amber-500 to-amber-600", cat: "calc", badge: "হট" },
  { key: "tax", title: "আয়কর ক্যালকুলেটর", desc: "ব্যক্তিগত আয়কর (বাংলাদেশ)", icon: Receipt, color: "from-rose-500 to-rose-600", cat: "calc" },
  { key: "percent", title: "শতাংশ ক্যালকুলেটর", desc: "%, ছাড়, বৃদ্ধি/হ্রাস", icon: Percent, color: "from-violet-500 to-violet-600", cat: "calc" },
  { key: "discount", title: "ছাড়/মার্কআপ", desc: "MRP থেকে ছাড় হিসাব", icon: Percent, color: "from-pink-500 to-pink-600", cat: "calc" },
  { key: "profit", title: "প্রফিট মার্জিন", desc: "ক্রয়/বিক্রয় থেকে লাভ %", icon: TrendingUp, color: "from-lime-500 to-lime-600", cat: "calc" },
  { key: "currency", title: "কারেন্সি কনভার্টার", desc: "BDT ↔ USD/INR/SAR/AED ইত্যাদি", icon: DollarSign, color: "from-green-600 to-green-700", cat: "calc" },
  { key: "convert", title: "ইউনিট কনভার্টার", desc: "দৈর্ঘ্য, ওজন, তাপমাত্রা, আয়তন", icon: Ruler, color: "from-indigo-500 to-indigo-600", cat: "calc" },
  { key: "bmi", title: "BMI ক্যালকুলেটর", desc: "শরীরের ওজন/উচ্চতা থেকে BMI", icon: HeartPulse, color: "from-red-500 to-red-600", cat: "calc" },
  { key: "num2words", title: "সংখ্যা থেকে কথায়", desc: "১২৩৪৫ → বারো হাজার…", icon: Hash, color: "from-emerald-500 to-green-600", cat: "text", badge: "নতুন" },
  { key: "text", title: "টেক্সট অ্যানালাইজার", desc: "অক্ষর/শব্দ/লাইন কাউন্ট", icon: Type, color: "from-fuchsia-500 to-fuchsia-600", cat: "text" },
  { key: "url", title: "URL এনকোডার", desc: "লিংক encode/decode", icon: LinkIcon, color: "from-cyan-500 to-cyan-600", cat: "text" },
  { key: "base64", title: "Base64 এনকোডার", desc: "টেক্সট ↔ Base64", icon: Code2, color: "from-slate-500 to-slate-600", cat: "text" },
  { key: "json", title: "JSON ফরম্যাটার", desc: "JSON সুন্দর করে দেখান/চেক করুন", icon: Braces, color: "from-zinc-500 to-zinc-600", cat: "text" },
  { key: "image", title: "ইমেজ কম্প্রেস", desc: "ছবির সাইজ ছোট করুন", icon: ImageDown, color: "from-orange-500 to-orange-600", cat: "image", badge: "হট" },
  { key: "imgresize", title: "ইমেজ রিসাইজ", desc: "ছবির প্রস্থ/উচ্চতা বদলান", icon: Expand, color: "from-teal-500 to-teal-600", cat: "image", badge: "নতুন" },
  { key: "imgcrop", title: "ইমেজ ক্রপ", desc: "ছবির অংশ কেটে নিন", icon: Crop, color: "from-green-500 to-emerald-600", cat: "image", badge: "নতুন" },
  { key: "imgrotate", title: "ইমেজ রোটেট/ফ্লিপ", desc: "ঘোরান বা উল্টান", icon: RotateCcw, color: "from-blue-500 to-indigo-600", cat: "image", badge: "নতুন" },
  { key: "qr", title: "QR জেনারেটর", desc: "যেকোনো লেখা/লিংকের QR কোড", icon: QrCode, color: "from-teal-500 to-teal-600", cat: "general", badge: "হট" },
  // PDF টুলস
  { key: "pdfmerge", title: "পিডিএফ মার্জ", desc: "একাধিক PDF একত্র করুন", icon: FileText, color: "from-cyan-500 to-cyan-600", cat: "pdf", badge: "নতুন" },
  { key: "pdfsplit", title: "পিডিএফ স্প্লিট", desc: "নির্দিষ্ট পেজ আলাদা করুন", icon: FileText, color: "from-sky-500 to-sky-600", cat: "pdf", badge: "নতুন" },
  { key: "pdfremove", title: "পেজ রিমুভ", desc: "PDF থেকে পেজ বাদ দিন", icon: FileText, color: "from-blue-500 to-blue-600", cat: "pdf" },
  { key: "pdfrotate", title: "পিডিএফ রোটেট", desc: "পেজ ঘুরিয়ে নিন", icon: RotateCcw, color: "from-indigo-500 to-indigo-600", cat: "pdf" },
  { key: "pdfwatermark", title: "পিডিএফ ওয়াটারমার্ক", desc: "PDF-এ ওয়াটারমার্ক বসান", icon: FileText, color: "from-violet-500 to-violet-600", cat: "pdf" },
  { key: "pdftoimg", title: "পিডিএফ টু ইমেজ", desc: "PDF পেজ ছবিতে রূপান্তর", icon: Images, color: "from-purple-500 to-purple-600", cat: "pdf" },
  { key: "img2pdf", title: "ইমেজ টু পিডিএফ", desc: "ছবি থেকে PDF বানান", icon: FileText, color: "from-fuchsia-500 to-fuchsia-600", cat: "pdf", badge: "হট" },
  { key: "id2pdf", title: "পাসপোর্ট/NID টু পিডিএফ", desc: "পরিচয়পত্রের ছবি থেকে PDF", icon: FileText, color: "from-pink-500 to-pink-600", cat: "pdf" },
  // ইমেজ টুলস (অতিরিক্ত)
  { key: "imgwatermark", title: "ইমেজ ওয়াটারমার্ক", desc: "ছবিতে নাম/লোগো লেখা বসান", icon: Type, color: "from-amber-500 to-orange-600", cat: "image", badge: "নতুন" },
  { key: "imgconvert", title: "ইমেজ কনভার্টার", desc: "JPG ↔ PNG ↔ WebP", icon: ImageDown, color: "from-lime-500 to-green-600", cat: "image", badge: "নতুন" },
  { key: "jobphoto", title: "জব ফটো ও সিগনেচার রিসাইজ", desc: "৩০০×৩০০ ছবি, ৩০০×৮০ স্বাক্ষর", icon: Crop, color: "from-emerald-500 to-teal-600", cat: "image", badge: "হট" },
  { key: "signature", title: "ডিজিটাল স্বাক্ষর", desc: "আঁকুন ও PNG ডাউনলোড", icon: Type, color: "from-blue-600 to-indigo-700", cat: "image" },
  // ভিডিও টুলস
  { key: "videocompress", title: "ভিডিও কম্প্রেস", desc: "ভিডিওর সাইজ ছোট করুন", icon: Images, color: "from-rose-500 to-rose-600", cat: "video", badge: "নতুন" },
  { key: "videotrim", title: "ভিডিও ট্রিম", desc: "অংশ কেটে নিন", icon: Crop, color: "from-red-500 to-red-600", cat: "video" },
  { key: "videoaudio", title: "ভিডিও থেকে অডিও", desc: "MP3 বের করুন", icon: Newspaper, color: "from-orange-500 to-amber-600", cat: "video" },
  { key: "videospeed", title: "ভিডিও স্পিড", desc: "দ্রুত/ধীর করুন", icon: TrendingUp, color: "from-yellow-500 to-amber-600", cat: "video" },
  { key: "videogif", title: "ভিডিও থেকে GIF", desc: "ছোট GIF বানান", icon: Images, color: "from-green-500 to-emerald-600", cat: "video" },
  { key: "videorotate", title: "ভিডিও রোটেট", desc: "ভিডিও ঘুরিয়ে নিন", icon: RotateCcw, color: "from-teal-500 to-cyan-600", cat: "video" },
  // টেক্সট/সাধারণ (অতিরিক্ত)
  { key: "ocr", title: "ছবি থেকে লেখা", desc: "ছবির লেখা টেক্সটে আনুন (OCR)", icon: Type, color: "from-sky-500 to-blue-600", cat: "text", badge: "নতুন" },
  { key: "barcode", title: "বারকোড জেনারেটর", desc: "পণ্যের কোডের বারকোড", icon: Hash, color: "from-slate-600 to-slate-700", cat: "general", badge: "নতুন" },
  { key: "notice", title: "নোটিশ জেনারেটর", desc: "অফিসিয়াল নোটিশ বানান", icon: Newspaper, color: "from-purple-500 to-violet-600", cat: "general", badge: "নতুন" },
];

const APP_TOOLS = [
  { to: "/photo-editor", title: "AI ফটো এডিটর", desc: "পাসপোর্ট ছবি, পোশাক, ব্যাকগ্রাউন্ড", icon: Camera, color: "from-pink-500 to-rose-600", badge: "হট" as const },
  { to: "/manual-editor", title: "ম্যানুয়াল ফটো এডিটর", desc: "ক্রপ, জুম, প্রিন্ট শিট — ফ্রি", icon: Images, color: "from-cyan-500 to-cyan-600" },
  { to: "/ai-document", title: "এআই ডকুমেন্ট", desc: "আবেদন, চিঠি, প্রশ্নপত্র তৈরি", icon: FileText, color: "from-violet-500 to-purple-600", badge: "নতুন" as const },
  { to: "/print-media", title: "প্রিন্ট মিডিয়া", desc: "পোস্টার/কার্ড টেমপ্লেট এডিট ও ডাউনলোড", icon: LayoutTemplate, color: "from-fuchsia-500 to-pink-600", badge: "নতুন" as const },
];

type LinkGroup = { title: string; icon: any; color: string; links: { name: string; url: string }[] };

const USEFUL_LINKS: LinkGroup[] = [
  {
    title: "সরকারি সেবা", icon: Building2, color: "from-emerald-500 to-emerald-600",
    links: [
      { name: "বাংলাদেশ ফর্ম", url: "https://forms.mygov.bd" },
      { name: "জাতীয় তথ্য বাতায়ন", url: "https://www.bangladesh.gov.bd" },
      { name: "জন্ম ও মৃত্যু নিবন্ধন", url: "https://bdris.gov.bd" },
      { name: "NID সেবা", url: "https://services.nidw.gov.bd" },
      { name: "পাসপোর্ট (ePassport)", url: "https://www.epassport.gov.bd" },
      { name: "ভিসা যাচাই", url: "https://www.visa.gov.bd" },
      { name: "ই-নামজারি (ভূমি)", url: "https://mutation.land.gov.bd" },
      { name: "ভূমি উন্নয়ন কর", url: "https://ldtax.gov.bd" },
      { name: "অনলাইন খতিয়ান", url: "https://eporcha.gov.bd" },
      { name: "ট্রেড লাইসেন্স অনলাইন", url: "https://tradelicense.lgd.gov.bd" },
      { name: "BRTA সেবা", url: "https://bsp.brta.gov.bd" },
      { name: "TIN সার্টিফিকেট", url: "https://secure.incometax.gov.bd" },
      { name: "VAT অনলাইন", url: "https://vat.gov.bd" },
      { name: "পল্লী বিদ্যুৎ বিল", url: "https://www.rebpbs.com" },
      { name: "DPDC বিল", url: "https://dpdcservice.dpdc.gov.bd" },
      { name: "ডেসকো বিল", url: "https://prepaid.desco.org.bd" },
      { name: "ঢাকা WASA", url: "https://dwasa.gov.bd" },
      { name: "তিতাস গ্যাস", url: "https://www.titasgas.org.bd" },
      { name: "চাকরি বাতায়ন", url: "https://www.bdjobs.gov.bd" },
      { name: "কোর্ট কেস সার্চ", url: "https://causelist.judiciary.gov.bd" },
    ],
  },
  {
    title: "শিক্ষা", icon: GraduationCap, color: "from-indigo-500 to-indigo-600",
    links: [
      { name: "শিক্ষা মন্ত্রণালয়", url: "https://moedu.gov.bd" },
      { name: "শিক্ষা বোর্ড রেজাল্ট", url: "https://eboardresults.com" },
      { name: "PSC/SSC/HSC রেজাল্ট", url: "https://www.educationboardresults.gov.bd" },
      { name: "একাদশ ভর্তি", url: "https://xiclassadmission.gov.bd" },
      { name: "গুচ্ছ ভর্তি (GST)", url: "https://gstadmission.ac.bd" },
      { name: "Banbeis", url: "https://banbeis.gov.bd" },
      { name: "ঢাকা বিশ্ববিদ্যালয়", url: "https://du.ac.bd" },
      { name: "Khan Academy বাংলা", url: "https://bn.khanacademy.org" },
      { name: "10 Minute School", url: "https://10minuteschool.com" },
      { name: "Muktopaath", url: "https://muktopaath.gov.bd" },
    ],
  },
  {
    title: "ব্যাংকিং ও পেমেন্ট", icon: Banknote, color: "from-amber-500 to-amber-600",
    links: [
      { name: "বিকাশ", url: "https://www.bkash.com" },
      { name: "নগদ", url: "https://nagad.com.bd" },
      { name: "রকেট (DBBL)", url: "https://www.dutchbanglabank.com" },
      { name: "উপায়", url: "https://upaybd.com" },
      { name: "সোনালী ব্যাংক", url: "https://www.sonalibank.com.bd" },
      { name: "ইসলামী ব্যাংক", url: "https://www.islamibankbd.com" },
      { name: "ব্র্যাক ব্যাংক", url: "https://www.bracbank.com" },
      { name: "বাংলাদেশ ব্যাংক", url: "https://www.bb.org.bd" },
    ],
  },
  {
    title: "ভ্রমণ ও পরিবহন", icon: Plane, color: "from-sky-500 to-sky-600",
    links: [
      { name: "Bangladesh Railway টিকিট", url: "https://eticket.railway.gov.bd" },
      { name: "ShohoZ বাস", url: "https://www.shohoz.com" },
      { name: "BusBD", url: "https://busbd.com.bd" },
      { name: "Pathao", url: "https://pathao.com" },
      { name: "Uber", url: "https://www.uber.com" },
      { name: "Biman Bangladesh", url: "https://www.biman-airlines.com" },
      { name: "US-Bangla Airlines", url: "https://usbair.com" },
      { name: "Skyscanner", url: "https://www.skyscanner.com" },
      { name: "Google Maps", url: "https://maps.google.com" },
    ],
  },
  {
    title: "চাকরি ও ব্যবসা", icon: Briefcase, color: "from-violet-500 to-violet-600",
    links: [
      { name: "Bdjobs", url: "https://www.bdjobs.com" },
      { name: "LinkedIn", url: "https://www.linkedin.com" },
      { name: "Skill.jobs", url: "https://skill.jobs" },
      { name: "Chakri.com", url: "https://chakri.com" },
      { name: "Upwork", url: "https://www.upwork.com" },
      { name: "Fiverr", url: "https://www.fiverr.com" },
      { name: "RJSC", url: "https://app.roc.gov.bd" },
    ],
  },
  {
    title: "ই-কমার্স ও কুরিয়ার", icon: ShoppingBag, color: "from-orange-500 to-orange-600",
    links: [
      { name: "Daraz", url: "https://www.daraz.com.bd" },
      { name: "Chaldal", url: "https://chaldal.com" },
      { name: "Pickaboo", url: "https://www.pickaboo.com" },
      { name: "Othoba", url: "https://www.othoba.com" },
      { name: "Rokomari (বই)", url: "https://www.rokomari.com" },
      { name: "Foodpanda", url: "https://www.foodpanda.com.bd" },
      { name: "Pathao Courier", url: "https://merchant.pathao.com" },
      { name: "RedX Courier", url: "https://redx.com.bd" },
      { name: "Steadfast Courier", url: "https://steadfast.com.bd" },
    ],
  },
  {
    title: "স্বাস্থ্য", icon: Stethoscope, color: "from-red-500 to-red-600",
    links: [
      { name: "DGHS (স্বাস্থ্য)", url: "https://dghs.gov.bd" },
      { name: "সুরক্ষা টিকা", url: "https://surokkha.gov.bd" },
      { name: "Doctorola", url: "https://www.doctorola.com" },
      { name: "Praava Health", url: "https://praavahealth.com" },
      { name: "MedEx (ঔষধ)", url: "https://medex.com.bd" },
    ],
  },
  {
    title: "সংবাদ ও তথ্য", icon: Newspaper, color: "from-stone-500 to-stone-600",
    links: [
      { name: "Prothom Alo", url: "https://www.prothomalo.com" },
      { name: "Daily Star", url: "https://www.thedailystar.net" },
      { name: "BBC বাংলা", url: "https://www.bbc.com/bengali" },
      { name: "Jugantor", url: "https://www.jugantor.com" },
      { name: "Kaler Kantho", url: "https://www.kalerkantho.com" },
      { name: "BTV Live", url: "https://www.btv.gov.bd" },
      { name: "Wikipedia বাংলা", url: "https://bn.wikipedia.org" },
      { name: "Google Translate", url: "https://translate.google.com" },
    ],
  },
];

function ToolsPage() {
  const [active, setActive] = useState<ToolKey | null>(null);
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState<ToolCat | "all" | "fav">("all");
  const [favs, setFavs] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem("tools_favs") || "[]"); } catch { return []; }
  });

  const toggleFav = (k: string) => {
    setFavs((prev) => {
      const next = prev.includes(k) ? prev.filter((x) => x !== k) : [...prev, k];
      try { localStorage.setItem("tools_favs", JSON.stringify(next)); } catch {}
      return next;
    });
  };

  const filtered = useMemo(() => {
    let list = TOOLS;
    if (cat === "fav") list = list.filter((t) => favs.includes(t.key));
    else if (cat !== "all") list = list.filter((t) => t.cat === cat);
    const q = query.trim().toLowerCase();
    if (q) list = list.filter((t) => (t.title + " " + t.desc).toLowerCase().includes(q));
    return list;
  }, [query, cat, favs]);

  const Active = active ? TOOLS.find((t) => t.key === active) : null;

  return (
    <div className="container max-w-5xl py-6 space-y-6">
      <header>
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <Wrench className="h-6 w-6 text-primary" /> টুলস ও ক্যালকুলেটর
        </h1>
        <p className="text-sm text-muted-foreground">
          দৈনন্দিন কাজের জন্য সবগুলো টুল এক জায়গায় — আর ব্রাউজারে গিয়ে খুঁজতে হবে না।
        </p>
      </header>

      <div className="relative">
        <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="টুল খুঁজুন… যেমন: ইমেজ, EMI, QR"
          className="pl-9 h-11"
        />
      </div>

      {!active && (
        <div className="flex flex-wrap gap-2">
          {CATS.map((c) => {
            const count = c.key === "all" ? TOOLS.length
              : c.key === "fav" ? favs.length
              : TOOLS.filter((t) => t.cat === c.key).length;
            const on = cat === c.key;
            return (
              <button
                key={c.key}
                onClick={() => setCat(c.key)}
                className={`flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                  on ? "bg-foreground text-background border-foreground" : "bg-card hover:border-primary/40"
                }`}
              >
                {c.key === "fav" && <Star className={`h-3 w-3 ${on ? "" : "text-amber-500"}`} />}
                {c.label}
                <span className={`rounded-full px-1.5 text-[10px] ${on ? "bg-background/20" : "bg-muted"}`}>{toBnDigits(count)}</span>
              </button>
            );
          })}
        </div>
      )}

      {!active && (
        <div className="grid grid-cols-3 gap-x-2 gap-y-5 sm:grid-cols-4 lg:grid-cols-6">
          {filtered.map((t) => (
            <div key={t.key} className="relative flex flex-col items-center text-center">
              {t.badge && (
                <span className={`absolute -top-1 left-1/2 -translate-x-[130%] z-10 rounded-full px-1.5 py-0.5 text-[9px] font-bold text-white shadow ${t.badge === "নতুন" ? "bg-emerald-500" : "bg-rose-500"}`}>
                  {t.badge}
                </span>
              )}
              <button
                onClick={() => toggleFav(t.key)}
                className="absolute -top-1 right-[8%] z-10 rounded-full p-1 text-muted-foreground/50 hover:text-amber-500"
                aria-label="প্রিয়"
              >
                <Star className={`h-3.5 w-3.5 ${favs.includes(t.key) ? "fill-amber-400 text-amber-400" : ""}`} />
              </button>
              <button onClick={() => setActive(t.key)} className="group flex flex-col items-center gap-2">
                <span className={`flex h-16 w-16 items-center justify-center rounded-[28%] bg-gradient-to-br ${t.color} text-white shadow-md transition-transform group-hover:scale-105 group-active:scale-95 sm:h-[4.5rem] sm:w-[4.5rem]`}>
                  <t.icon className="h-7 w-7" />
                </span>
                <span className="text-xs font-medium leading-tight">{t.title}</span>
              </button>
            </div>
          ))}
          {filtered.length === 0 && (
            <p className="col-span-full py-8 text-center text-sm text-muted-foreground">কোনো টুল পাওয়া যায়নি</p>
          )}
        </div>
      )}

      {!active && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold">অ্যাপের বিশেষ টুল</h2>
          <div className="grid grid-cols-3 gap-x-2 gap-y-5 sm:grid-cols-4 lg:grid-cols-6">
            {APP_TOOLS.map((t) => (
              <div key={t.to} className="relative flex flex-col items-center text-center">
                {t.badge && (
                  <span className={`absolute -top-1 left-1/2 -translate-x-[130%] z-10 rounded-full px-1.5 py-0.5 text-[9px] font-bold text-white shadow ${t.badge === "নতুন" ? "bg-emerald-500" : "bg-rose-500"}`}>
                    {t.badge}
                  </span>
                )}
                <Link to={t.to} className="group flex flex-col items-center gap-2">
                  <span className={`flex h-16 w-16 items-center justify-center rounded-[28%] bg-gradient-to-br ${t.color} text-white shadow-md transition-transform group-hover:scale-105 group-active:scale-95 sm:h-[4.5rem] sm:w-[4.5rem]`}>
                    <t.icon className="h-7 w-7" />
                  </span>
                  <span className="text-xs font-medium leading-tight">{t.title}</span>
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}

      {!active && (
        <section className="space-y-3 pt-2">
          <div className="flex items-center gap-2">
            <Globe className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-bold">দরকারি ওয়েবসাইট ও সেবা</h2>
          </div>
          <p className="text-xs text-muted-foreground">প্রায়ই দরকার হয় এমন ১০০+ গুরুত্বপূর্ণ লিংক — এক ক্লিকেই যান।</p>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {USEFUL_LINKS.map((g) => {
              const matched = !query.trim()
                ? g.links
                : g.links.filter((l) => l.name.toLowerCase().includes(query.trim().toLowerCase()));
              if (matched.length === 0) return null;
              return (
                <Card key={g.title} className="p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <div className={`inline-flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br ${g.color} text-white`}>
                      <g.icon className="h-4 w-4" />
                    </div>
                    <p className="font-semibold">{g.title}</p>
                    <span className="ml-auto text-xs text-muted-foreground">{toBnDigits(matched.length)}টি</span>
                  </div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {matched.map((l) => (
                      <a
                        key={l.url}
                        href={l.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between gap-2 rounded-md border bg-muted/30 px-2.5 py-1.5 text-sm hover:bg-primary/10 hover:border-primary/40 transition group"
                      >
                        <span className="truncate">{l.name}</span>
                        <ExternalLink className="h-3.5 w-3.5 text-muted-foreground group-hover:text-primary shrink-0" />
                      </a>
                    ))}
                  </div>
                </Card>
              );
            })}
          </div>
        </section>
      )}

      {Active && (
        <Card className="p-4 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className={`inline-flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br ${Active.color} text-white`}>
                <Active.icon className="h-5 w-5" />
              </div>
              <div>
                <p className="font-semibold leading-tight">{Active.title}</p>
                <p className="text-xs text-muted-foreground">{Active.desc}</p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => setActive(null)}>← ফিরুন</Button>
          </div>
          <ToolPanel which={Active.key} />
        </Card>
      )}
    </div>
  );
}

function ToolPanel({ which }: { which: ToolKey }) {
  switch (which) {
    case "calculator": return <CalculatorTool />;
    case "age": return <AgeTool />;
    case "datediff": return <DateDiffTool />;
    case "emi": return <EmiTool />;
    case "tax": return <TaxTool />;
    case "percent": return <PercentTool />;
    case "discount": return <DiscountTool />;
    case "profit": return <ProfitTool />;
    case "currency": return <CurrencyTool />;
    case "convert": return <ConvertTool />;
    case "bmi": return <BmiTool />;
    case "qr": return <QrTool />;
    case "image": return <ImageTool />;
    case "text": return <TextTool />;
    case "url": return <UrlTool />;
    case "base64": return <Base64Tool />;
    case "json": return <JsonTool />;
    case "num2words": return <Num2WordsTool />;
    case "datefmt": return <DateFmtTool />;
    case "imgresize": return <ImgResizeTool />;
    case "imgcrop": return <ImgCropTool />;
    case "imgrotate": return <ImgRotateTool />;
    case "pdfmerge": return <PdfMergeTool />;
    case "pdfsplit": return <PdfPagesTool mode="split" />;
    case "pdfremove": return <PdfPagesTool mode="remove" />;
    case "pdfrotate": return <PdfPagesTool mode="rotate" />;
    case "pdfwatermark": return <PdfWatermarkTool />;
    case "pdftoimg": return <PdfToImgTool />;
    case "img2pdf": return <Img2PdfTool />;
    case "id2pdf": return <Id2PdfTool />;
    case "imgwatermark": return <ImgWatermarkTool />;
    case "imgconvert": return <ImgConvertTool />;
    case "jobphoto": return <JobPhotoTool />;
    case "signature": return <SignatureTool />;
    case "barcode": return <BarcodeTool />;
    case "notice": return <NoticeTool />;
    case "ocr": return <OcrTool />;
    case "videocompress": return <VideoTool mode="compress" />;
    case "videotrim": return <VideoTool mode="trim" />;
    case "videoaudio": return <VideoTool mode="audio" />;
    case "videospeed": return <VideoTool mode="speed" />;
    case "videogif": return <VideoTool mode="gif" />;
    case "videorotate": return <VideoTool mode="rotate" />;
  }
}

/* ---------------- Calculator ---------------- */
function CalculatorTool() {
  const [expr, setExpr] = useState("");
  const result = useMemo(() => {
    if (!expr.trim()) return "";
    try {
      const safe = expr.replace(/[^0-9+\-*/().% ]/g, "");
      // eslint-disable-next-line no-new-func
      const v = Function(`"use strict"; return (${safe})`)();
      if (typeof v !== "number" || !isFinite(v)) return "—";
      return String(Math.round(v * 1e6) / 1e6);
    } catch { return "—"; }
  }, [expr]);
  return (
    <div className="space-y-3 max-w-md">
      <Label>এক্সপ্রেশন (যেমন: 1500*0.15+200)</Label>
      <Input value={expr} onChange={(e) => setExpr(e.target.value)} placeholder="যেমন: (1200+300)*0.85" />
      <div className="rounded-lg border bg-muted/40 p-4">
        <div className="text-xs text-muted-foreground">ফলাফল</div>
        <div className="text-2xl font-bold">{result || "—"}</div>
      </div>
    </div>
  );
}

/* ---------------- Age ---------------- */
function AgeTool() {
  const [dob, setDob] = useState("");
  const [asOf, setAsOf] = useState(new Date().toISOString().slice(0, 10));
  const out = useMemo(() => {
    if (!dob) return null;
    const a = new Date(dob), b = new Date(asOf);
    if (isNaN(a.getTime()) || isNaN(b.getTime()) || a > b) return null;
    let y = b.getFullYear() - a.getFullYear();
    let m = b.getMonth() - a.getMonth();
    let d = b.getDate() - a.getDate();
    if (d < 0) { m -= 1; d += new Date(b.getFullYear(), b.getMonth(), 0).getDate(); }
    if (m < 0) { y -= 1; m += 12; }
    const totalDays = Math.floor((b.getTime() - a.getTime()) / 86400000);
    return { y, m, d, totalDays };
  }, [dob, asOf]);
  return (
    <div className="space-y-3 max-w-md">
      <div className="grid grid-cols-2 gap-2">
        <div><Label>জন্ম তারিখ</Label><Input type="date" value={dob} onChange={(e) => setDob(e.target.value)} /></div>
        <div><Label>হিসাব করুন</Label><Input type="date" value={asOf} onChange={(e) => setAsOf(e.target.value)} /></div>
      </div>
      {out && (
        <div className="rounded-lg border bg-muted/40 p-4 space-y-1">
          <div className="text-2xl font-bold">{toBnDigits(out.y)} বছর {toBnDigits(out.m)} মাস {toBnDigits(out.d)} দিন</div>
          <div className="text-xs text-muted-foreground">মোট {toBnDigits(out.totalDays)} দিন</div>
        </div>
      )}
    </div>
  );
}

/* ---------------- EMI ---------------- */
function EmiTool() {
  const [p, setP] = useState("100000");
  const [r, setR] = useState("12");
  const [n, setN] = useState("12");
  const out = useMemo(() => {
    const P = Number(p), R = Number(r) / 12 / 100, N = Number(n);
    if (!P || !N || R < 0) return null;
    const emi = R === 0 ? P / N : (P * R * Math.pow(1 + R, N)) / (Math.pow(1 + R, N) - 1);
    const total = emi * N;
    return { emi, total, interest: total - P };
  }, [p, r, n]);
  return (
    <div className="space-y-3 max-w-md">
      <div className="grid grid-cols-3 gap-2">
        <div><Label>লোন (৳)</Label><Input value={p} onChange={(e) => setP(e.target.value)} inputMode="decimal" /></div>
        <div><Label>সুদ (% বার্ষিক)</Label><Input value={r} onChange={(e) => setR(e.target.value)} inputMode="decimal" /></div>
        <div><Label>মাস</Label><Input value={n} onChange={(e) => setN(e.target.value)} inputMode="numeric" /></div>
      </div>
      {out && (
        <div className="rounded-lg border bg-muted/40 p-4 space-y-1">
          <div className="text-xl font-bold">মাসিক EMI: ৳ {out.emi.toFixed(0)}</div>
          <div className="text-xs text-muted-foreground">মোট পরিশোধ ৳ {out.total.toFixed(0)} • সুদ ৳ {out.interest.toFixed(0)}</div>
        </div>
      )}
    </div>
  );
}

/* ---------------- Tax (BD individual, simplified slabs FY 2024-25) ---------------- */
function TaxTool() {
  const [income, setIncome] = useState("400000");
  const [type, setType] = useState<"male" | "female" | "senior">("male");
  const out = useMemo(() => {
    const slabsBase: [number, number][] = [
      [350000, 0], [100000, 0.05], [400000, 0.10], [500000, 0.15], [500000, 0.20], [Infinity, 0.25],
    ];
    let exempt = 350000;
    if (type === "female" || type === "senior") exempt = 400000;
    const slabs: [number, number][] = [[exempt, 0], ...slabsBase.slice(1)];
    let inc = Math.max(0, Number(income) || 0), tax = 0;
    for (const [w, rate] of slabs) {
      const take = Math.min(inc, w);
      tax += take * rate;
      inc -= take;
      if (inc <= 0) break;
    }
    return { tax, exempt };
  }, [income, type]);
  return (
    <div className="space-y-3 max-w-md">
      <div className="grid grid-cols-2 gap-2">
        <div><Label>বার্ষিক আয় (৳)</Label><Input value={income} onChange={(e) => setIncome(e.target.value)} inputMode="decimal" /></div>
        <div>
          <Label>ক্যাটাগরি</Label>
          <Select value={type} onValueChange={(v) => setType(v as any)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="male">পুরুষ</SelectItem>
              <SelectItem value="female">মহিলা</SelectItem>
              <SelectItem value="senior">৬৫+ / প্রতিবন্ধী</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="rounded-lg border bg-muted/40 p-4 space-y-1">
        <div className="text-xl font-bold">আয়কর: ৳ {out.tax.toFixed(0)}</div>
        <div className="text-xs text-muted-foreground">করমুক্ত সীমা: ৳ {out.exempt.toLocaleString("bn-BD")} • আনুমানিক হিসাব</div>
      </div>
    </div>
  );
}

/* ---------------- Percent ---------------- */
function PercentTool() {
  const [a, setA] = useState("100");
  const [b, setB] = useState("15");
  const va = Number(a) || 0, vb = Number(b) || 0;
  return (
    <div className="space-y-3 max-w-md">
      <div className="grid grid-cols-2 gap-2">
        <div><Label>মান</Label><Input value={a} onChange={(e) => setA(e.target.value)} inputMode="decimal" /></div>
        <div><Label>%</Label><Input value={b} onChange={(e) => setB(e.target.value)} inputMode="decimal" /></div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Stat label={`${b}% of ${a}`} value={(va * vb / 100).toFixed(2)} />
        <Stat label={`${a} বৃদ্ধি ${b}%`} value={(va * (1 + vb / 100)).toFixed(2)} />
        <Stat label={`${a} ছাড় ${b}%`} value={(va * (1 - vb / 100)).toFixed(2)} />
        <Stat label={`${a} ÷ ${b} ×100`} value={vb ? (va / vb * 100).toFixed(2) : "—"} />
      </div>
    </div>
  );
}
function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border bg-muted/40 px-3 py-2">
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div className="text-base font-semibold">{value}</div>
    </div>
  );
}

/* ---------------- Convert ---------------- */
const UNITS: Record<string, Record<string, number>> = {
  দৈর্ঘ্য: { "মিটার": 1, "কিমি": 1000, "সেমি": 0.01, "মিমি": 0.001, "ফুট": 0.3048, "ইঞ্চি": 0.0254, "মাইল": 1609.344 },
  ওজন:    { "কেজি": 1, "গ্রাম": 0.001, "মণ": 37.3242, "সের": 0.9331, "টন": 1000, "পাউন্ড": 0.453592 },
  আয়তন:   { "লিটার": 1, "মিলি": 0.001, "ঘন মিটার": 1000, "গ্যালন": 3.78541 },
};
function ConvertTool() {
  const cats = Object.keys(UNITS);
  const [cat, setCat] = useState(cats[0]);
  const units = Object.keys(UNITS[cat]);
  const [from, setFrom] = useState(units[0]);
  const [to, setTo] = useState(units[1]);
  const [val, setVal] = useState("1");
  const [tempC, setTempC] = useState("0");
  const result = useMemo(() => {
    const v = Number(val) || 0;
    return (v * UNITS[cat][from]) / UNITS[cat][to];
  }, [val, cat, from, to]);
  return (
    <div className="space-y-3 max-w-md">
      <div className="grid grid-cols-3 gap-2">
        <div>
          <Label>ক্যাটাগরি</Label>
          <Select value={cat} onValueChange={(v) => { setCat(v); const u = Object.keys(UNITS[v]); setFrom(u[0]); setTo(u[1] ?? u[0]); }}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>{cats.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div>
          <Label>থেকে</Label>
          <Select value={from} onValueChange={setFrom}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>{units.map((u) => <SelectItem key={u} value={u}>{u}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div>
          <Label>প্রতি</Label>
          <Select value={to} onValueChange={setTo}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>{units.map((u) => <SelectItem key={u} value={u}>{u}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>
      <Input value={val} onChange={(e) => setVal(e.target.value)} inputMode="decimal" />
      <div className="rounded-lg border bg-muted/40 p-4">
        <div className="text-xs text-muted-foreground">ফলাফল</div>
        <div className="text-xl font-bold">{result.toLocaleString("bn-BD", { maximumFractionDigits: 4 })} {to}</div>
      </div>
      <div className="border-t pt-3">
        <Label>তাপমাত্রা — সেলসিয়াস → অন্যান্য</Label>
        <Input value={tempC} onChange={(e) => setTempC(e.target.value)} inputMode="decimal" />
        <div className="grid grid-cols-2 gap-2 mt-2">
          <Stat label="ফারেনহাইট" value={(Number(tempC) * 9 / 5 + 32).toFixed(2) + "°F"} />
          <Stat label="কেলভিন" value={(Number(tempC) + 273.15).toFixed(2) + "K"} />
        </div>
      </div>
    </div>
  );
}

/* ---------------- QR ---------------- */
function QrTool() {
  const [text, setText] = useState("https://uddoktanetwork.com");
  const [src, setSrc] = useState("");
  useEffect(() => {
    if (!text) { setSrc(""); return; }
    let cancelled = false;
    (async () => {
      try {
        const QRCode = (await import("qrcode")).default;
        const url = await QRCode.toDataURL(text, { width: 320, margin: 1 });
        if (!cancelled) setSrc(url);
      } catch {
        if (!cancelled) setSrc("");
      }
    })();
    return () => { cancelled = true; };
  }, [text]);
  return (
    <div className="space-y-3 max-w-md">
      <Label>টেক্সট বা লিংক</Label>
      <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} />
      {src && (
        <div className="flex flex-col items-center gap-2">
          <img src={src} alt="QR" className="rounded-lg border bg-white p-2" width={240} height={240} />
          <a href={src} download="qr.png">
            <Button size="sm" variant="outline" className="gap-1"><Download className="h-4 w-4" /> ডাউনলোড</Button>
          </a>
        </div>
      )}
    </div>
  );
}

/* ---------------- Image compressor ---------------- */
function ImageTool() {
  const [src, setSrc] = useState("");
  const [outUrl, setOutUrl] = useState("");
  const [origSize, setOrigSize] = useState(0);
  const [outSize, setOutSize] = useState(0);
  const [quality, setQuality] = useState(0.7);
  const [maxW, setMaxW] = useState(1280);
  const fileRef = useRef<HTMLInputElement>(null);

  const handle = (file: File) => {
    setOrigSize(file.size);
    const reader = new FileReader();
    reader.onload = () => setSrc(reader.result as string);
    reader.readAsDataURL(file);
  };

  const compress = () => {
    if (!src) return;
    const img = new Image();
    img.onload = () => {
      const ratio = Math.min(1, maxW / img.width);
      const w = Math.round(img.width * ratio);
      const h = Math.round(img.height * ratio);
      const canvas = document.createElement("canvas");
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, w, h);
      canvas.toBlob((blob) => {
        if (!blob) return;
        setOutSize(blob.size);
        setOutUrl(URL.createObjectURL(blob));
      }, "image/jpeg", quality);
    };
    img.src = src;
  };

  return (
    <div className="space-y-3 max-w-md">
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && handle(e.target.files[0])} />
      <Button variant="outline" onClick={() => fileRef.current?.click()}>ছবি বাছাই করুন</Button>
      {src && (
        <>
          <div className="grid grid-cols-2 gap-2">
            <div><Label>মান (০.১–১)</Label><Input type="number" min="0.1" max="1" step="0.05" value={quality} onChange={(e) => setQuality(Number(e.target.value))} /></div>
            <div><Label>সর্বোচ্চ প্রস্থ (px)</Label><Input type="number" value={maxW} onChange={(e) => setMaxW(Number(e.target.value))} /></div>
          </div>
          <Button onClick={compress} className="gap-1"><ImageDown className="h-4 w-4" /> কম্প্রেস করুন</Button>
          <div className="text-xs text-muted-foreground">মূল: {(origSize / 1024).toFixed(0)} KB {outSize > 0 && `→ নতুন: ${(outSize / 1024).toFixed(0)} KB (সাশ্রয় ${((1 - outSize / origSize) * 100).toFixed(0)}%)`}</div>
          {outUrl && (
            <div className="space-y-2">
              <img src={outUrl} alt="কম্প্রেসড" className="rounded-lg border max-h-60 mx-auto" />
              <a href={outUrl} download="compressed.jpg"><Button size="sm" variant="outline" className="gap-1"><Download className="h-4 w-4" /> ডাউনলোড</Button></a>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/* ---------------- Text ---------------- */
function TextTool() {
  const [text, setText] = useState("");
  const stats = useMemo(() => {
    const chars = text.length;
    const charsNoSpace = text.replace(/\s/g, "").length;
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    const lines = text ? text.split("\n").length : 0;
    return { chars, charsNoSpace, words, lines };
  }, [text]);
  return (
    <div className="space-y-3 max-w-md">
      <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={6} placeholder="এখানে লেখা পেস্ট করুন…" />
      <div className="grid grid-cols-4 gap-2">
        <Stat label="অক্ষর" value={toBnDigits(stats.chars)} />
        <Stat label="স্পেস বাদে" value={toBnDigits(stats.charsNoSpace)} />
        <Stat label="শব্দ" value={toBnDigits(stats.words)} />
        <Stat label="লাইন" value={toBnDigits(stats.lines)} />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={() => setText(text.toUpperCase())}>UPPER</Button>
        <Button size="sm" variant="outline" onClick={() => setText(text.toLowerCase())}>lower</Button>
        <Button size="sm" variant="outline" onClick={() => setText(text.replace(/\s+/g, " ").trim())}>স্পেস কমান</Button>
        <Button size="sm" variant="outline" onClick={() => setText("")}>মুছুন</Button>
      </div>
    </div>
  );
}

/* ---------------- URL ---------------- */
function UrlTool() {
  const [v, setV] = useState("");
  const [copied, setCopied] = useState<"enc" | "dec" | null>(null);
  const enc = useMemo(() => { try { return encodeURIComponent(v); } catch { return ""; } }, [v]);
  const dec = useMemo(() => { try { return decodeURIComponent(v); } catch { return ""; } }, [v]);
  const copy = async (val: string, k: "enc" | "dec") => {
    try { await navigator.clipboard.writeText(val); setCopied(k); toast.success("কপি হয়েছে"); setTimeout(() => setCopied(null), 1500); } catch {}
  };
  return (
    <div className="space-y-3 max-w-md">
      <Label>লেখা / URL</Label>
      <Textarea value={v} onChange={(e) => setV(e.target.value)} rows={3} />
      <div className="space-y-2">
        <div>
          <Label className="text-xs flex items-center justify-between">Encode <Button size="sm" variant="ghost" className="h-6 px-2" onClick={() => copy(enc, "enc")}>{copied === "enc" ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}</Button></Label>
          <div className="rounded border bg-muted/40 p-2 text-xs break-all font-mono">{enc || "—"}</div>
        </div>
        <div>
          <Label className="text-xs flex items-center justify-between">Decode <Button size="sm" variant="ghost" className="h-6 px-2" onClick={() => copy(dec, "dec")}>{copied === "dec" ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}</Button></Label>
          <div className="rounded border bg-muted/40 p-2 text-xs break-all font-mono">{dec || "—"}</div>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Date Difference ---------------- */
function DateDiffTool() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState(new Date().toISOString().slice(0, 10));
  const out = useMemo(() => {
    if (!from || !to) return null;
    const a = new Date(from), b = new Date(to);
    if (isNaN(a.getTime()) || isNaN(b.getTime())) return null;
    const sign = a > b ? -1 : 1;
    const [s, e] = a > b ? [b, a] : [a, b];
    let y = e.getFullYear() - s.getFullYear();
    let m = e.getMonth() - s.getMonth();
    let d = e.getDate() - s.getDate();
    if (d < 0) { m -= 1; d += new Date(e.getFullYear(), e.getMonth(), 0).getDate(); }
    if (m < 0) { y -= 1; m += 12; }
    const days = Math.round((e.getTime() - s.getTime()) / 86400000);
    return { y, m, d, days, sign };
  }, [from, to]);
  return (
    <div className="space-y-3 max-w-md">
      <div className="grid grid-cols-2 gap-2">
        <div><Label>শুরু</Label><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
        <div><Label>শেষ</Label><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
      </div>
      {out && (
        <div className="rounded-lg border bg-muted/40 p-4 space-y-1">
          <div className="text-xl font-bold">
            {out.sign < 0 ? "−" : ""}{toBnDigits(out.y)} বছর {toBnDigits(out.m)} মাস {toBnDigits(out.d)} দিন
          </div>
          <div className="text-xs text-muted-foreground">
            মোট {toBnDigits(out.days)} দিন • {toBnDigits(Math.round(out.days / 7))} সপ্তাহ
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------- Discount / Markup ---------------- */
function DiscountTool() {
  const [mrp, setMrp] = useState("1000");
  const [pct, setPct] = useState("10");
  const m = Number(mrp) || 0, p = Number(pct) || 0;
  const off = m * p / 100;
  return (
    <div className="space-y-3 max-w-md">
      <div className="grid grid-cols-2 gap-2">
        <div><Label>মূল মূল্য (৳)</Label><Input value={mrp} onChange={(e) => setMrp(e.target.value)} inputMode="decimal" /></div>
        <div><Label>ছাড় (%)</Label><Input value={pct} onChange={(e) => setPct(e.target.value)} inputMode="decimal" /></div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Stat label="ছাড়ের পরিমাণ" value={`৳ ${off.toFixed(2)}`} />
        <Stat label="বিক্রয় মূল্য" value={`৳ ${(m - off).toFixed(2)}`} />
        <Stat label="মার্কআপ (১০%)" value={`৳ ${(m * 1.10).toFixed(2)}`} />
        <Stat label="VAT সহ (১৫%)" value={`৳ ${(m * 1.15).toFixed(2)}`} />
      </div>
    </div>
  );
}

/* ---------------- Profit Margin ---------------- */
function ProfitTool() {
  const [cost, setCost] = useState("100");
  const [sell, setSell] = useState("130");
  const c = Number(cost) || 0, s = Number(sell) || 0;
  const profit = s - c;
  const marginOnCost = c > 0 ? (profit / c) * 100 : 0;
  const marginOnSell = s > 0 ? (profit / s) * 100 : 0;
  return (
    <div className="space-y-3 max-w-md">
      <div className="grid grid-cols-2 gap-2">
        <div><Label>ক্রয়মূল্য (৳)</Label><Input value={cost} onChange={(e) => setCost(e.target.value)} inputMode="decimal" /></div>
        <div><Label>বিক্রয়মূল্য (৳)</Label><Input value={sell} onChange={(e) => setSell(e.target.value)} inputMode="decimal" /></div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Stat label="লাভ/ক্ষতি" value={`৳ ${profit.toFixed(2)}`} />
        <Stat label="ক্রয়ের উপর %" value={`${marginOnCost.toFixed(2)}%`} />
        <Stat label="বিক্রয়ের উপর %" value={`${marginOnSell.toFixed(2)}%`} />
        <Stat label="ROI" value={c > 0 ? `${((profit / c) * 100).toFixed(1)}%` : "—"} />
      </div>
    </div>
  );
}

/* ---------------- Currency Converter ---------------- */
const DEFAULT_RATES: Record<string, number> = {
  USD: 119.5, INR: 1.42, SAR: 31.85, AED: 32.55, MYR: 27.6, EUR: 130.2, GBP: 152.4, KWD: 388.9, QAR: 32.8, SGD: 88.6,
};
function CurrencyTool() {
  const [amount, setAmount] = useState("100");
  const [from, setFrom] = useState("USD");
  const [to, setTo] = useState("BDT");
  const [rates, setRates] = useState(DEFAULT_RATES);
  const a = Number(amount) || 0;
  const inBdt = from === "BDT" ? a : a * (rates[from] || 0);
  const result = to === "BDT" ? inBdt : inBdt / (rates[to] || 1);
  const codes = ["BDT", ...Object.keys(rates)];
  return (
    <div className="space-y-3 max-w-md">
      <p className="text-[11px] text-muted-foreground">রেট আনুমানিক — দরকার হলে নিচ থেকে এডিট করুন।</p>
      <div className="grid grid-cols-3 gap-2">
        <div><Label>পরিমাণ</Label><Input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" /></div>
        <div>
          <Label>থেকে</Label>
          <Select value={from} onValueChange={setFrom}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>{codes.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div>
          <Label>প্রতি</Label>
          <Select value={to} onValueChange={setTo}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>{codes.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>
      <div className="rounded-lg border bg-muted/40 p-4">
        <div className="text-xs text-muted-foreground">ফলাফল</div>
        <div className="text-2xl font-bold">{result.toLocaleString("bn-BD", { maximumFractionDigits: 2 })} {to}</div>
      </div>
      <details className="rounded-lg border bg-muted/20 p-3">
        <summary className="cursor-pointer text-sm font-medium">রেট এডিট করুন (১ ইউনিট = ? ৳)</summary>
        <div className="grid grid-cols-2 gap-2 mt-2">
          {Object.keys(rates).map((c) => (
            <div key={c} className="flex items-center gap-1">
              <span className="text-xs w-12">{c}</span>
              <Input value={String(rates[c])} onChange={(e) => setRates({ ...rates, [c]: Number(e.target.value) || 0 })} inputMode="decimal" className="h-8" />
            </div>
          ))}
        </div>
      </details>
    </div>
  );
}

/* ---------------- BMI ---------------- */
function BmiTool() {
  const [w, setW] = useState("60");
  const [hCm, setHCm] = useState("170");
  const wt = Number(w) || 0, ht = (Number(hCm) || 0) / 100;
  const bmi = ht > 0 ? wt / (ht * ht) : 0;
  const cat = bmi === 0 ? "—"
    : bmi < 18.5 ? "কম ওজন"
    : bmi < 25 ? "স্বাভাবিক"
    : bmi < 30 ? "অতিরিক্ত ওজন"
    : "স্থূলতা";
  const tone = bmi === 0 ? "" : bmi < 18.5 ? "text-amber-600" : bmi < 25 ? "text-emerald-600" : bmi < 30 ? "text-orange-600" : "text-rose-600";
  return (
    <div className="space-y-3 max-w-md">
      <div className="grid grid-cols-2 gap-2">
        <div><Label>ওজন (কেজি)</Label><Input value={w} onChange={(e) => setW(e.target.value)} inputMode="decimal" /></div>
        <div><Label>উচ্চতা (সেমি)</Label><Input value={hCm} onChange={(e) => setHCm(e.target.value)} inputMode="decimal" /></div>
      </div>
      <div className="rounded-lg border bg-muted/40 p-4">
        <div className="text-xs text-muted-foreground">BMI</div>
        <div className={`text-3xl font-bold ${tone}`}>{bmi ? bmi.toFixed(1) : "—"}</div>
        <div className={`text-sm font-medium ${tone}`}>{cat}</div>
        <div className="mt-2 text-[11px] text-muted-foreground">আদর্শ ওজন: {ht > 0 ? `${(18.5 * ht * ht).toFixed(0)}–${(24.9 * ht * ht).toFixed(0)} কেজি` : "—"}</div>
      </div>
    </div>
  );
}

/* ---------------- Base64 ---------------- */
function Base64Tool() {
  const [text, setText] = useState("");
  const enc = useMemo(() => { try { return btoa(unescape(encodeURIComponent(text))); } catch { return ""; } }, [text]);
  const dec = useMemo(() => { try { return decodeURIComponent(escape(atob(text))); } catch { return ""; } }, [text]);
  const copy = async (v: string) => { try { await navigator.clipboard.writeText(v); toast.success("কপি হয়েছে"); } catch {} };
  return (
    <div className="space-y-3 max-w-md">
      <Label>ইনপুট (টেক্সট অথবা Base64)</Label>
      <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} />
      <div>
        <Label className="text-xs flex items-center justify-between">Encode <Button size="sm" variant="ghost" className="h-6 px-2" onClick={() => copy(enc)}><Copy className="h-3 w-3" /></Button></Label>
        <div className="rounded border bg-muted/40 p-2 text-xs break-all font-mono max-h-32 overflow-auto">{enc || "—"}</div>
      </div>
      <div>
        <Label className="text-xs flex items-center justify-between">Decode <Button size="sm" variant="ghost" className="h-6 px-2" onClick={() => copy(dec)}><Copy className="h-3 w-3" /></Button></Label>
        <div className="rounded border bg-muted/40 p-2 text-xs break-all font-mono max-h-32 overflow-auto">{dec || "—"}</div>
      </div>
    </div>
  );
}

/* ---------------- JSON Formatter ---------------- */
function JsonTool() {
  const [text, setText] = useState('{"name":"Lovable","ok":true}');
  const [out, setOut] = useState("");
  const [err, setErr] = useState("");
  const format = (indent: number) => {
    try {
      const obj = JSON.parse(text);
      setOut(JSON.stringify(obj, null, indent));
      setErr("");
    } catch (e: any) {
      setErr(e.message || "Invalid JSON");
      setOut("");
    }
  };
  return (
    <div className="space-y-3 max-w-2xl">
      <Label>JSON ইনপুট</Label>
      <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={6} className="font-mono text-xs" />
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={() => format(2)}>সুন্দর (2)</Button>
        <Button size="sm" variant="outline" onClick={() => format(4)}>সুন্দর (4)</Button>
        <Button size="sm" variant="outline" onClick={() => format(0)}>মিনিফাই</Button>
        <Button size="sm" variant="ghost" onClick={() => { navigator.clipboard.writeText(out); toast.success("কপি হয়েছে"); }} disabled={!out}>কপি</Button>
      </div>
      {err && <div className="rounded-md border border-destructive/40 bg-destructive/10 p-2 text-xs text-destructive">{err}</div>}
      {out && <pre className="rounded-md border bg-muted/40 p-3 text-xs font-mono whitespace-pre overflow-auto max-h-64">{out}</pre>}
    </div>
  );
}

/* ---------------- সংখ্যা থেকে কথায় ---------------- */
const BN_ONES = ["", "এক", "দুই", "তিন", "চার", "পাঁচ", "ছয়", "সাত", "আট", "নয়", "দশ", "এগারো", "বারো", "তেরো", "চৌদ্দ", "পনেরো", "ষোলো", "সতেরো", "আঠারো", "উনিশ"];
const BN_TENS = ["", "দশ", "বিশ", "ত্রিশ", "চল্লিশ", "পঞ্চাশ", "ষাট", "সত্তর", "আশি", "নব্বই"];
function twoBn(n: number): string {
  if (n < 20) return BN_ONES[n];
  return BN_TENS[Math.floor(n / 10)] + (n % 10 ? " " + BN_ONES[n % 10] : "");
}
function threeBn(n: number): string {
  const h = Math.floor(n / 100), r = n % 100;
  return (h ? BN_ONES[h] + " শত" + (r ? " " : "") : "") + (r ? twoBn(r) : "");
}
function bnWords(n: number): string {
  if (n === 0) return "শূন্য";
  let out = "";
  const koti = Math.floor(n / 1e7); n %= 1e7;
  const lakh = Math.floor(n / 1e5); n %= 1e5;
  const hajar = Math.floor(n / 1e3); n %= 1e3;
  if (koti) out += bnWords(koti) + " কোটি ";
  if (lakh) out += twoBn(lakh) + " লক্ষ ";
  if (hajar) out += twoBn(hajar) + " হাজার ";
  if (n) out += threeBn(n);
  return out.trim();
}
function Num2WordsTool() {
  const [v, setV] = useState("12345");
  const n = Math.floor(Math.abs(Number(v) || 0));
  const words = v.trim() ? bnWords(Math.min(n, 99999999999)) : "";
  return (
    <div className="space-y-3 max-w-md">
      <Label>সংখ্যা লিখুন</Label>
      <Input value={v} onChange={(e) => setV(e.target.value)} inputMode="numeric" placeholder="যেমন: 12345" />
      {words && (
        <div className="rounded-lg border bg-muted/40 p-4">
          <div className="text-xs text-muted-foreground">কথায়</div>
          <div className="text-xl font-bold">{words}</div>
          <div className="text-xs text-muted-foreground mt-1">টাকায়: {words} টাকা মাত্র</div>
          <Button size="sm" variant="outline" className="mt-2 gap-1" onClick={() => { navigator.clipboard.writeText(words); toast.success("কপি হয়েছে"); }}>
            <Copy className="h-3.5 w-3.5" /> কপি করুন
          </Button>
        </div>
      )}
    </div>
  );
}

/* ---------------- তারিখ ফরম্যাট ---------------- */
const BN_MONTHS = ["জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"];
const BN_DAYS = ["রবিবার", "সোমবার", "মঙ্গলবার", "বুধবার", "বৃহস্পতিবার", "শুক্রবার", "শনিবার"];
function DateFmtTool() {
  const [d, setD] = useState(new Date().toISOString().slice(0, 10));
  const date = useMemo(() => { const x = new Date(d); return isNaN(x.getTime()) ? null : x; }, [d]);
  return (
    <div className="space-y-3 max-w-md">
      <Label>তারিখ বাছাই করুন</Label>
      <Input type="date" value={d} onChange={(e) => setD(e.target.value)} />
      {date && (
        <div className="grid grid-cols-1 gap-2">
          <Stat label="বাংলায়" value={`${toBnDigits(date.getDate())} ${BN_MONTHS[date.getMonth()]} ${toBnDigits(date.getFullYear())}`} />
          <Stat label="বার" value={BN_DAYS[date.getDay()]} />
          <Stat label="ইংরেজি (DD/MM/YYYY)" value={`${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")}/${date.getFullYear()}`} />
          <Stat label="ইংরেজি (YYYY-MM-DD)" value={d} />
        </div>
      )}
    </div>
  );
}

/* ---------------- ইমেজ টুলস (রিসাইজ/ক্রপ/রোটেট) ---------------- */
function useImageFile() {
  const [src, setSrc] = useState("");
  const [name, setName] = useState("image");
  const fileRef = useRef<HTMLInputElement>(null);
  const handle = (file: File) => {
    setName(file.name.replace(/\.[^.]+$/, ""));
    const reader = new FileReader();
    reader.onload = () => setSrc(reader.result as string);
    reader.readAsDataURL(file);
  };
  const picker = (
    <>
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && handle(e.target.files[0])} />
      <Button variant="outline" onClick={() => fileRef.current?.click()}>ছবি বাছাই করুন</Button>
    </>
  );
  return { src, name, picker };
}

function ImgResizeTool() {
  const { src, name, picker } = useImageFile();
  const [w, setW] = useState("800");
  const [h, setH] = useState("600");
  const [keepRatio, setKeepRatio] = useState(true);
  const [out, setOut] = useState("");
  const run = () => {
    if (!src) return;
    const img = new Image();
    img.onload = () => {
      let W = Number(w) || img.width, H = Number(h) || img.height;
      if (keepRatio) H = Math.round((img.height / img.width) * W);
      const c = document.createElement("canvas");
      c.width = W; c.height = H;
      c.getContext("2d")?.drawImage(img, 0, 0, W, H);
      setOut(c.toDataURL("image/jpeg", 0.92));
    };
    img.src = src;
  };
  return (
    <div className="space-y-3 max-w-md">
      {picker}
      {src && (
        <>
          <div className="grid grid-cols-2 gap-2">
            <div><Label>প্রস্থ (px)</Label><Input value={w} onChange={(e) => setW(e.target.value)} inputMode="numeric" /></div>
            <div><Label>উচ্চতা (px)</Label><Input value={h} onChange={(e) => setH(e.target.value)} inputMode="numeric" disabled={keepRatio} /></div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={keepRatio} onChange={(e) => setKeepRatio(e.target.checked)} /> অনুপাত ঠিক রাখুন
          </label>
          <Button onClick={run} className="gap-1"><Expand className="h-4 w-4" /> রিসাইজ করুন</Button>
          {out && (
            <div className="space-y-2">
              <img src={out} alt="রিসাইজড" className="rounded-lg border max-h-60 mx-auto" />
              <a href={out} download={`${name}-resized.jpg`}><Button size="sm" variant="outline" className="gap-1"><Download className="h-4 w-4" /> ডাউনলোড</Button></a>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function ImgCropTool() {
  const { src, name, picker } = useImageFile();
  const [x, setX] = useState("10");
  const [y, setY] = useState("10");
  const [w, setW] = useState("80");
  const [h, setH] = useState("80");
  const [out, setOut] = useState("");
  const run = () => {
    if (!src) return;
    const img = new Image();
    img.onload = () => {
      const sx = (Number(x) / 100) * img.width, sy = (Number(y) / 100) * img.height;
      const sw = (Number(w) / 100) * img.width, sh = (Number(h) / 100) * img.height;
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(sw)); c.height = Math.max(1, Math.round(sh));
      c.getContext("2d")?.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
      setOut(c.toDataURL("image/jpeg", 0.92));
    };
    img.src = src;
  };
  return (
    <div className="space-y-3 max-w-md">
      {picker}
      {src && (
        <>
          <img src={src} alt="মূল" className="rounded-lg border max-h-48 mx-auto" />
          <p className="text-[11px] text-muted-foreground">শতাংশে দিন — বাম থেকে X%, উপর থেকে Y%, প্রস্থ W%, উচ্চতা H%</p>
          <div className="grid grid-cols-4 gap-2">
            <div><Label>X%</Label><Input value={x} onChange={(e) => setX(e.target.value)} inputMode="numeric" /></div>
            <div><Label>Y%</Label><Input value={y} onChange={(e) => setY(e.target.value)} inputMode="numeric" /></div>
            <div><Label>W%</Label><Input value={w} onChange={(e) => setW(e.target.value)} inputMode="numeric" /></div>
            <div><Label>H%</Label><Input value={h} onChange={(e) => setH(e.target.value)} inputMode="numeric" /></div>
          </div>
          <Button onClick={run} className="gap-1"><Crop className="h-4 w-4" /> ক্রপ করুন</Button>
          {out && (
            <div className="space-y-2">
              <img src={out} alt="ক্রপড" className="rounded-lg border max-h-60 mx-auto" />
              <a href={out} download={`${name}-cropped.jpg`}><Button size="sm" variant="outline" className="gap-1"><Download className="h-4 w-4" /> ডাউনলোড</Button></a>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function ImgRotateTool() {
  const { src, name, picker } = useImageFile();
  const [rot, setRot] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [out, setOut] = useState("");
  const run = () => {
    if (!src) return;
    const img = new Image();
    img.onload = () => {
      const swap = rot % 180 !== 0;
      const c = document.createElement("canvas");
      c.width = swap ? img.height : img.width;
      c.height = swap ? img.width : img.height;
      const ctx = c.getContext("2d");
      if (!ctx) return;
      ctx.translate(c.width / 2, c.height / 2);
      ctx.rotate((rot * Math.PI) / 180);
      ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
      ctx.drawImage(img, -img.width / 2, -img.height / 2);
      setOut(c.toDataURL("image/jpeg", 0.92));
    };
    img.src = src;
  };
  return (
    <div className="space-y-3 max-w-md">
      {picker}
      {src && (
        <>
          <img src={src} alt="মূল" className="rounded-lg border max-h-48 mx-auto" />
          <div className="flex flex-wrap gap-2">
            {[90, 180, 270].map((r) => (
              <Button key={r} size="sm" variant={rot === r ? "default" : "outline"} onClick={() => setRot(r)}>{toBnDigits(r)}°</Button>
            ))}
            <Button size="sm" variant={flipH ? "default" : "outline"} onClick={() => setFlipH(!flipH)}>উল্টানো ↔</Button>
            <Button size="sm" variant={flipV ? "default" : "outline"} onClick={() => setFlipV(!flipV)}>উল্টানো ↕</Button>
          </div>
          <Button onClick={run} className="gap-1"><RotateCcw className="h-4 w-4" /> প্রয়োগ করুন</Button>
          {out && (
            <div className="space-y-2">
              <img src={out} alt="ঘোরানো" className="rounded-lg border max-h-60 mx-auto" />
              <a href={out} download={`${name}-rotated.jpg`}><Button size="sm" variant="outline" className="gap-1"><Download className="h-4 w-4" /> ডাউনলোড</Button></a>
            </div>
          )}
        </>
      )}
    </div>
  );
}
