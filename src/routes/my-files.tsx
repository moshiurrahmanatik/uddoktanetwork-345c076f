import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Download, Trash2, Pencil, FileText, FolderOpen, Printer } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { MY_FILE_CATS, REEDIT_KEY, type MyFileCat } from "@/lib/my-files";
import { toBnDigits } from "@/lib/utils";

export const Route = createFileRoute("/my-files")({
  head: () => ({
    meta: [
      { title: "আমার ফাইল — উদ্যোক্তা নেটওয়ার্ক" },
      { name: "description", content: "আপনার এডিট করা ছবি, প্রিন্ট মিডিয়া, ডকুমেন্ট ও প্রশ্নপত্র এক জায়গায়।" },
      { property: "og:title", content: "আমার ফাইল — উদ্যোক্তা নেটওয়ার্ক" },
      { property: "og:description", content: "সব এডিট করা ছবি ও ডকুমেন্ট এক জায়গায়।" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MyFilesPage,
});

type Item = { id: string; category: MyFileCat | "old_photo"; title: string; url: string | null; html: string | null; bucket: string; path: string | null; created_at: string; src: "my" | "photo" | "doc" };

const PHOTO_CATS = new Set(["ai_photo", "manual_photo", "old_photo", "bulk_photo"]);

function MyFilesPage() {
  const nav = useNavigate();
  const [items, setItems] = useState<Item[]>([]);
  const [cat, setCat] = useState<string>("all");
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const [{ data: mine }, { data: photos }, { data: docs }] = await Promise.all([
      supabase.from("my_files" as any).select("*").order("created_at", { ascending: false }).limit(300),
      supabase.from("photo_edits" as any).select("id, storage_path, label, created_at").order("created_at", { ascending: false }).limit(200),
      supabase.from("doc_filled" as any).select("id, title, created_at").order("created_at", { ascending: false }).limit(200),
    ]);
    const m = (mine as any[]) || [], p = (photos as any[]) || [];
    const mPaths = m.filter((r) => r.storage_path).map((r) => r.storage_path);
    const [s1, s2] = await Promise.all([
      mPaths.length ? supabase.storage.from("my-files").createSignedUrls(mPaths, 3600) : Promise.resolve({ data: [] as any[] }),
      p.length ? supabase.storage.from("photo-edits").createSignedUrls(p.map((r) => r.storage_path), 3600) : Promise.resolve({ data: [] as any[] }),
    ]);
    const u1 = new Map(((s1.data as any[]) || []).map((s) => [s.path, s.signedUrl]));
    const u2 = new Map(((s2.data as any[]) || []).map((s) => [s.path, s.signedUrl]));
    const all: Item[] = [
      ...m.map((r) => ({ id: r.id, category: r.category, title: r.title, url: r.storage_path ? u1.get(r.storage_path) ?? null : null, html: r.html, bucket: "my-files", path: r.storage_path, created_at: r.created_at, src: "my" as const })),
      ...p.map((r) => ({ id: r.id, category: "ai_photo" as const, title: r.label || "AI ফটো এডিট", url: u2.get(r.storage_path) ?? null, html: null, bucket: "photo-edits", path: r.storage_path, created_at: r.created_at, src: "photo" as const })),
      ...((docs as any[]) || []).map((r) => ({ id: r.id, category: "document" as const, title: r.title, url: null, html: null, bucket: "", path: null, created_at: r.created_at, src: "doc" as const })),
    ].sort((a, b) => b.created_at.localeCompare(a.created_at));
    setItems(all);
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    items.forEach((i) => { c[i.category] = (c[i.category] || 0) + 1; });
    return c;
  }, [items]);
  const shown = cat === "all" ? items : items.filter((i) => i.category === cat);

  async function remove(i: Item) {
    if (!confirm("ফাইলটি মুছে ফেলবেন?")) return;
    const table = i.src === "my" ? "my_files" : i.src === "photo" ? "photo_edits" : "doc_filled";
    const { error } = await supabase.from(table as any).delete().eq("id", i.id);
    if (error) return toast.error("মুছা যায়নি");
    if (i.path && i.bucket) supabase.storage.from(i.bucket).remove([i.path]);
    setItems((o) => o.filter((x) => x.id !== i.id));
    toast.success("মুছে ফেলা হয়েছে");
  }

  async function download(i: Item) {
    if (i.url) {
      const blob = await (await fetch(i.url)).blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = `${i.title}.jpg`; a.click();
    } else if (i.html) printHtml(i.html);
  }
  function printHtml(html: string) {
    const w = window.open("", "_blank"); if (!w) return toast.error("পপআপ ব্লক — অনুমতি দিন");
    w.document.write(`<html><head><meta charset="utf-8"><style>@page{size:A4;margin:18mm}body{font-family:serif;line-height:1.7}table{border-collapse:collapse;width:100%}td,th{border:1px solid #000;padding:4px}</style></head><body>${html}<script>setTimeout(()=>print(),500)</script></body></html>`);
    w.document.close();
  }
  function reEdit(i: Item) {
    if (!i.url) return;
    sessionStorage.setItem(REEDIT_KEY, i.url);
    nav({ to: "/photo-editor" });
  }

  const chip = (id: string, label: string, n: number) => (
    <button key={id} onClick={() => setCat(id)} className={`shrink-0 rounded-full border px-3 py-1 text-xs ${cat === id ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted"}`}>
      {label} <span className="opacity-70">({toBnDigits(n)})</span>
    </button>
  );

  return (
    <div className="space-y-4 p-3 md:p-6">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold"><FolderOpen className="h-5 w-5 text-primary" />আমার ফাইল</h1>
        <p className="text-xs text-muted-foreground">আপনার এডিট করা ছবি, প্রিন্ট মিডিয়া, ডকুমেন্ট ও প্রশ্নপত্র — সব এক জায়গায়।</p>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {chip("all", "সব", items.length)}
        {MY_FILE_CATS.map((c) => chip(c.id, c.label, counts[c.id] || 0))}
      </div>
      {loading ? (
        <p className="text-sm text-muted-foreground">লোড হচ্ছে…</p>
      ) : shown.length === 0 ? (
        <Card className="p-8 text-center text-sm text-muted-foreground">এই বিভাগে এখনো কোনো ফাইল নেই।</Card>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {shown.map((i) => (
            <Card key={`${i.src}-${i.id}`} className="overflow-hidden">
              <div className="flex aspect-[4/5] items-center justify-center bg-muted">
                {i.url ? <img src={i.url} alt={i.title} className="h-full w-full object-contain" loading="lazy" /> : <FileText className="h-10 w-10 text-muted-foreground" />}
              </div>
              <div className="space-y-2 p-2">
                <div className="line-clamp-2 text-xs font-medium" title={i.title}>{i.title}</div>
                <div className="text-[10px] text-muted-foreground">{MY_FILE_CATS.find((c) => c.id === i.category)?.label} · {toBnDigits(new Date(i.created_at).toLocaleDateString("en-GB"))}</div>
                <div className="flex gap-1">
                  {PHOTO_CATS.has(i.category) && i.url && <Button size="icon" variant="outline" className="h-7 w-7" title="আবার এডিট" onClick={() => reEdit(i)}><Pencil className="h-3.5 w-3.5" /></Button>}
                  {(i.url || i.html) && <Button size="icon" variant="outline" className="h-7 w-7" title="ডাউনলোড/প্রিন্ট" onClick={() => download(i)}>{i.url ? <Download className="h-3.5 w-3.5" /> : <Printer className="h-3.5 w-3.5" />}</Button>}
                  {i.src === "doc" && <Button size="sm" variant="outline" className="h-7 text-[10px]" onClick={() => nav({ to: "/manual-documents" })}>খুলুন</Button>}
                  <Button size="icon" variant="ghost" className="ml-auto h-7 w-7 text-destructive" title="মুছুন" onClick={() => remove(i)}><Trash2 className="h-3.5 w-3.5" /></Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
