import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Search, Download, Printer, Heart, Upload, Trash2, X, LayoutTemplate, Loader2, ImageIcon, ArrowUpDown, Pencil } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useProfile } from "@/hooks/use-profile";
import { toBnDigits } from "@/lib/utils";

export const Route = createFileRoute("/print-media")({
  head: () => ({
    meta: [
      { title: "প্রিন্ট মিডিয়া — রেডি টেমপ্লেট ডাউনলোড | উদ্যোক্তা নেটওয়ার্ক" },
      { name: "description", content: "ভিজিটিং কার্ড, সিভি, সনদ, লেটারহেড, ক্যাশ মেমো, ক্যালেন্ডার সহ শত শত প্রিন্ট-রেডি টেমপ্লেট — খুঁজে ডাউনলোড ও প্রিন্ট করুন।" },
      { property: "og:title", content: "প্রিন্ট মিডিয়া টেমপ্লেট — উদ্যোক্তা নেটওয়ার্ক" },
      { property: "og:description", content: "রেডি প্রিন্ট টেমপ্লেট খুঁজুন, ডাউনলোড ও প্রিন্ট করুন।" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PrintMediaPage,
});

type Tpl = {
  id: string;
  title: string;
  category: string;
  image_url: string;
  storage_path: string | null;
  price: number;
  downloads: number;
  created_at: string;
};

const BUCKET = "print-templates";
const FAV_KEY = "print_media_favs";

const readFavs = (): string[] => {
  try { return JSON.parse(localStorage.getItem(FAV_KEY) || "[]"); } catch { return []; }
};

function PrintMediaPage() {
  const { isAdmin } = useProfile();
  const [rows, setRows] = useState<Tpl[]>([]);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("সব");
  const [sort, setSort] = useState<"new" | "popular">("new");
  const [favs, setFavs] = useState<string[]>(readFavs);
  const [onlyFav, setOnlyFav] = useState(false);
  const [preview, setPreview] = useState<Tpl | null>(null);
  const [upOpen, setUpOpen] = useState(false);
  const [upTitle, setUpTitle] = useState("");
  const [upCat, setUpCat] = useState("");
  const [upPrice, setUpPrice] = useState("0");
  const [upFile, setUpFile] = useState<File | null>(null);
  const [upBusy, setUpBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const signUrls = useCallback(async (list: Tpl[]) => {
    const map: Record<string, string> = {};
    await Promise.all(list.map(async (t) => {
      const path = t.storage_path || t.image_url;
      const { data } = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600);
      if (data?.signedUrl) map[t.id] = data.signedUrl;
    }));
    setUrls((m) => ({ ...m, ...map }));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.from("print_templates").select("*").order("created_at", { ascending: false });
    if (error) { toast.error("টেমপ্লেট লোড হয়নি"); setLoading(false); return; }
    const list = (data || []) as Tpl[];
    setRows(list);
    setLoading(false);
    signUrls(list);
  }, [signUrls]);

  useEffect(() => { load(); }, [load]);

  const cats = useMemo(() => ["সব", ...Array.from(new Set(rows.map((r) => r.category)))], [rows]);

  const filtered = useMemo(() => {
    let list = rows;
    if (cat !== "সব") list = list.filter((r) => r.category === cat);
    if (onlyFav) list = list.filter((r) => favs.includes(r.id));
    const s = q.trim().toLowerCase();
    if (s) list = list.filter((r) => r.title.toLowerCase().includes(s) || r.category.toLowerCase().includes(s));
    return [...list].sort((a, b) => sort === "popular" ? b.downloads - a.downloads : +new Date(b.created_at) - +new Date(a.created_at));
  }, [rows, cat, q, sort, favs, onlyFav]);

  const toggleFav = (id: string) => {
    const next = favs.includes(id) ? favs.filter((f) => f !== id) : [...favs, id];
    setFavs(next);
    localStorage.setItem(FAV_KEY, JSON.stringify(next));
  };

  const bumpDownload = async (t: Tpl) => {
    await supabase.from("print_templates").update({ downloads: t.downloads + 1 }).eq("id", t.id);
    setRows((rs) => rs.map((r) => r.id === t.id ? { ...r, downloads: r.downloads + 1 } : r));
  };

  const download = async (t: Tpl) => {
    const url = urls[t.id];
    if (!url) return;
    try {
      const blob = await (await fetch(url)).blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${t.title}.jpg`;
      a.click();
      URL.revokeObjectURL(a.href);
      bumpDownload(t);
      toast.success("ডাউনলোড শুরু হয়েছে");
    } catch { toast.error("ডাউনলোড ব্যর্থ"); }
  };

  const print = (t: Tpl) => {
    const url = urls[t.id];
    if (!url) return;
    const w = window.open("", "_blank");
    if (!w) { toast.error("পপআপ ব্লক হয়েছে"); return; }
    w.document.write(`<html><head><title>${t.title}</title><style>@page{size:A4;margin:8mm}body{margin:0;display:flex;justify-content:center}img{max-width:100%;max-height:280mm}</style></head><body><img src="${url}" onload="setTimeout(()=>{window.print();window.close()},300)"/></body></html>`);
    w.document.close();
    bumpDownload(t);
  };

  const upload = async () => {
    if (!upFile || !upTitle.trim()) { toast.error("ছবি ও নাম দিন"); return; }
    setUpBusy(true);
    const path = `admin/${Date.now()}-${upFile.name.replace(/[^a-zA-Z0-9.]/g, "_")}`;
    const { error: upErr } = await supabase.storage.from(BUCKET).upload(path, upFile, { contentType: upFile.type });
    if (upErr) { toast.error("আপলোড ব্যর্থ: " + upErr.message); setUpBusy(false); return; }
    const { error: insErr } = await supabase.from("print_templates").insert({
      title: upTitle.trim(),
      category: upCat.trim() || "অন্যান্য",
      image_url: path,
      storage_path: path,
      price: Math.max(0, parseInt(upPrice) || 0),
    });
    setUpBusy(false);
    if (insErr) { toast.error("সংরক্ষণ ব্যর্থ"); return; }
    toast.success("টেমপ্লেট যোগ হয়েছে");
    setUpOpen(false); setUpTitle(""); setUpCat(""); setUpPrice("0"); setUpFile(null);
    load();
  };

  const remove = async (t: Tpl) => {
    if (!confirm(`"${t.title}" মুছে ফেলবেন?`)) return;
    await supabase.from("print_templates").delete().eq("id", t.id);
    if (t.storage_path) await supabase.storage.from(BUCKET).remove([t.storage_path]);
    toast.success("মুছে ফেলা হয়েছে");
    setPreview(null);
    load();
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4">
      {/* হিরো */}
      <div className="rounded-2xl bg-gradient-to-br from-fuchsia-600 via-purple-600 to-indigo-700 p-6 text-white shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-bold"><LayoutTemplate className="h-7 w-7" /> প্রিন্ট মিডিয়া</h1>
            <p className="mt-1 text-sm text-white/85">রেডি টেমপ্লেট খুঁজুন, ডাউনলোড করুন, প্রিন্ট করুন — {toBnDigits(rows.length)}টি টেমপ্লেট</p>
          </div>
          {isAdmin && (
            <Button onClick={() => setUpOpen(true)} className="bg-white text-purple-700 hover:bg-white/90">
              <Upload className="mr-1 h-4 w-4" /> টেমপ্লেট আপলোড
            </Button>
          )}
        </div>
        <div className="relative mt-4">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="টেমপ্লেট খুঁজুন… (যেমন: সিভি, ক্যাশ মেমো)" className="bg-white pl-9 text-foreground" />
        </div>
      </div>

      {/* ক্যাটাগরি + সর্ট */}
      <div className="flex flex-wrap items-center gap-2">
        {cats.map((c) => (
          <button key={c} onClick={() => setCat(c)}
            className={`rounded-full border px-3 py-1.5 text-sm transition ${cat === c ? "border-purple-600 bg-purple-600 text-white" : "bg-card hover:bg-accent"}`}>
            {c}
          </button>
        ))}
        <div className="ml-auto flex items-center gap-2">
          <button onClick={() => setOnlyFav(!onlyFav)}
            className={`flex items-center gap-1 rounded-full border px-3 py-1.5 text-sm transition ${onlyFav ? "border-rose-500 bg-rose-500 text-white" : "bg-card hover:bg-accent"}`}>
            <Heart className={`h-3.5 w-3.5 ${onlyFav ? "fill-current" : ""}`} /> পছন্দ
          </button>
          <button onClick={() => setSort(sort === "new" ? "popular" : "new")}
            className="flex items-center gap-1 rounded-full border bg-card px-3 py-1.5 text-sm hover:bg-accent">
            <ArrowUpDown className="h-3.5 w-3.5" /> {sort === "new" ? "নতুন আগে" : "জনপ্রিয় আগে"}
          </button>
        </div>
      </div>

      {/* গ্রিড */}
      {loading ? (
        <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-purple-600" /></div>
      ) : filtered.length === 0 ? (
        <Card className="flex flex-col items-center gap-2 py-16 text-muted-foreground">
          <ImageIcon className="h-10 w-10" />
          <p>কোনো টেমপ্লেট পাওয়া যায়নি</p>
        </Card>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {filtered.map((t) => (
            <Card key={t.id} className="group overflow-hidden">
              <button onClick={() => setPreview(t)} className="relative block w-full">
                <div className="aspect-[3/4] w-full bg-muted">
                  {urls[t.id] ? (
                    <img src={urls[t.id]} alt={t.title} loading="lazy" className="h-full w-full object-cover transition group-hover:scale-105" />
                  ) : (
                    <div className="flex h-full items-center justify-center"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
                  )}
                </div>
                <span className={`absolute left-2 top-2 rounded-full px-2 py-0.5 text-[11px] font-semibold text-white ${t.price > 0 ? "bg-amber-500" : "bg-emerald-500"}`}>
                  {t.price > 0 ? `৳${toBnDigits(t.price)}` : "ফ্রি"}
                </span>
                <button onClick={(e) => { e.stopPropagation(); toggleFav(t.id); }}
                  className="absolute right-2 top-2 rounded-full bg-black/40 p-1.5 text-white backdrop-blur transition hover:bg-black/60"
                  aria-label="পছন্দ">
                  <Heart className={`h-4 w-4 ${favs.includes(t.id) ? "fill-rose-500 text-rose-500" : ""}`} />
                </button>
              </button>
              <div className="space-y-1 p-3">
                <p className="truncate text-sm font-semibold">{t.title}</p>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>{t.category}</span>
                  <span className="flex items-center gap-1"><Download className="h-3 w-3" />{toBnDigits(t.downloads)}</span>
                </div>
                <div className="flex gap-1.5 pt-1">
                  <Link to="/print-media/edit/$id" params={{ id: t.id }} className="flex-1">
                    <Button size="sm" className="h-7 w-full bg-purple-600 text-xs text-white hover:bg-purple-700"><Pencil className="mr-1 h-3 w-3" />এডিট</Button>
                  </Link>
                  <Button size="sm" variant="outline" className="h-7 flex-1 text-xs" onClick={() => download(t)}><Download className="mr-1 h-3 w-3" />ডাউনলোড</Button>
                  <Button size="sm" variant="outline" className="h-7 flex-1 text-xs" onClick={() => print(t)}><Printer className="mr-1 h-3 w-3" />প্রিন্ট</Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* প্রিভিউ ডায়ালগ */}
      <Dialog open={!!preview} onOpenChange={(o) => !o && setPreview(null)}>
        <DialogContent className="max-w-2xl">
          {preview && (
            <>
              <DialogHeader><DialogTitle>{preview.title}</DialogTitle></DialogHeader>
              <div className="max-h-[60vh] overflow-auto rounded-lg bg-muted">
                {urls[preview.id] && <img src={urls[preview.id]} alt={preview.title} className="mx-auto max-h-[60vh] object-contain" />}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-accent px-3 py-1 text-xs">{preview.category}</span>
                <span className="rounded-full bg-accent px-3 py-1 text-xs">{preview.price > 0 ? `৳${toBnDigits(preview.price)}` : "ফ্রি"}</span>
                <span className="rounded-full bg-accent px-3 py-1 text-xs">ডাউনলোড {toBnDigits(preview.downloads)}</span>
                <div className="ml-auto flex gap-2">
                  {isAdmin && <Button size="sm" variant="destructive" onClick={() => remove(preview)}><Trash2 className="mr-1 h-4 w-4" />মুছুন</Button>}
                  <Link to="/print-media/edit/$id" params={{ id: preview.id }}>
                    <Button size="sm" className="bg-purple-600 text-white hover:bg-purple-700"><Pencil className="mr-1 h-4 w-4" />এডিট করুন</Button>
                  </Link>
                  <Button size="sm" variant="outline" onClick={() => print(preview)}><Printer className="mr-1 h-4 w-4" />প্রিন্ট</Button>
                  <Button size="sm" onClick={() => download(preview)}><Download className="mr-1 h-4 w-4" />ডাউনলোড</Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* অ্যাডমিন আপলোড ডায়ালগ */}
      <Dialog open={upOpen} onOpenChange={setUpOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>নতুন টেমপ্লেট আপলোড</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>টেমপ্লেটের নাম</Label>
              <Input value={upTitle} onChange={(e) => setUpTitle(e.target.value)} placeholder="যেমন: ভিজিটিং কার্ড (লাল)" />
            </div>
            <div>
              <Label>ক্যাটাগরি</Label>
              <Input value={upCat} onChange={(e) => setUpCat(e.target.value)} placeholder="যেমন: পোস্টার, সিভি, ক্যাশ মেমো" />
            </div>
            <div>
              <Label>দাম (০ = ফ্রি)</Label>
              <Input type="number" min={0} value={upPrice} onChange={(e) => setUpPrice(e.target.value)} />
            </div>
            <div>
              <Label>ছবি (JPG/PNG)</Label>
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => setUpFile(e.target.files?.[0] || null)} />
              <Button variant="outline" className="w-full" onClick={() => fileRef.current?.click()}>
                <Upload className="mr-1 h-4 w-4" /> {upFile ? upFile.name : "ছবি বাছাই করুন"}
              </Button>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setUpOpen(false)}><X className="mr-1 h-4 w-4" />বাতিল</Button>
              <Button onClick={upload} disabled={upBusy}>{upBusy && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}আপলোড</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
