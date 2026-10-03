import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Search, Star, Eye, Pencil, Printer, Download, FolderOpen, Loader2, Trash2, X } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { toBnDigits, formatBnDate } from "@/lib/utils";

export const Route = createFileRoute("/manual-documents")({
  head: () => ({
    meta: [
      { title: "ম্যানুয়াল ডকুমেন্ট — রেডিমেড টেমপ্লেট | উদ্যোক্তা নেটওয়ার্ক" },
      { name: "description", content: "দলিল, আবেদনপত্র, কাবিননামা, চুকিপত্রসহ রেডিমেড ডকুমেন্ট টেমপ্লেট — তথ্য পূরণ করে সাথে সাথে প্রিন্ট বা ডাউনলোড করুন।" },
      { property: "og:title", content: "ম্যানুয়াল ডকুমেন্ট — উদ্যোক্তা নেটওয়ার্ক" },
      { property: "og:description", content: "রেডিমেড ডকুমেন্ট টেমপ্লেট পূরণ করে প্রিন্ট করুন।" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ManualDocumentsPage,
});

type Field = { key: string; label: string };
type Template = {
  id: string; name: string; description: string | null; category: string;
  language: string; tags: string[]; fields: Field[]; content: string; is_free: boolean;
};
type Filled = { id: string; title: string; values: Record<string, string>; created_at: string; template_id: string | null };

function renderContent(tpl: Template, values: Record<string, string>) {
  let out = tpl.content;
  for (const f of tpl.fields) out = out.split(`{{${f.key}}}`).join(values[f.key]?.trim() || "………………");
  return out;
}

function ManualDocumentsPage() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [favs, setFavs] = useState<Set<string>>(new Set());
  const [filled, setFilled] = useState<Filled[]>([]);
  const [filledCounts, setFilledCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [tag, setTag] = useState("all");
  const [cat, setCat] = useState("all");
  const [lang, setLang] = useState("all");
  const [editTpl, setEditTpl] = useState<Template | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [previewTpl, setPreviewTpl] = useState<Template | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [showMine, setShowMine] = useState(false);
  const [saving, setSaving] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const docRef = useRef<HTMLDivElement>(null);

  async function load() {
    setLoading(true);
    const [{ data: t }, { data: f }, { data: mine }] = await Promise.all([
      supabase.from("doc_templates").select("*").order("created_at"),
      supabase.from("doc_favorites").select("template_id"),
      supabase.from("doc_filled").select("*").order("created_at", { ascending: false }),
    ]);
    setTemplates((t as unknown as Template[]) ?? []);
    setFavs(new Set((f ?? []).map((r: any) => r.template_id)));
    setFilled((mine as Filled[]) ?? []);
    const counts: Record<string, number> = {};
    for (const r of mine ?? []) if (r.template_id) counts[r.template_id] = (counts[r.template_id] ?? 0) + 1;
    setFilledCounts(counts);
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); searchRef.current?.focus(); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  const allTags = useMemo(() => [...new Set(templates.flatMap((t) => t.tags))], [templates]);
  const allCats = useMemo(() => [...new Set(templates.map((t) => t.category))], [templates]);
  const allLangs = useMemo(() => [...new Set(templates.map((t) => t.language))], [templates]);

  const filtered = useMemo(() => templates.filter((t) => {
    if (tag !== "all" && !t.tags.includes(tag)) return false;
    if (cat !== "all" && t.category !== cat) return false;
    if (lang !== "all" && t.language !== lang) return false;
    if (q.trim()) {
      const s = q.trim().toLowerCase();
      return t.name.toLowerCase().includes(s) || (t.description ?? "").toLowerCase().includes(s) || t.tags.some((x) => x.toLowerCase().includes(s));
    }
    return true;
  }), [templates, tag, cat, lang, q]);

  async function toggleFav(id: string) {
    if (favs.has(id)) {
      await supabase.from("doc_favorites").delete().eq("template_id", id);
      setFavs((p) => { const n = new Set(p); n.delete(id); return n; });
    } else {
      const { error } = await supabase.from("doc_favorites").insert({ template_id: id } as any);
      if (error) return toast.error("পছন্দে যোগ করা যায়নি");
      setFavs((p) => new Set(p).add(id));
    }
  }

  function openCreate(tpl: Template, vals?: Record<string, string>) {
    setEditTpl(tpl);
    setValues(vals ?? {});
    setShowPreview(false);
  }

  async function saveFilled() {
    if (!editTpl) return;
    setSaving(true);
    const { error } = await supabase.from("doc_filled").insert({ template_id: editTpl.id, title: editTpl.name, values } as any);
    setSaving(false);
    if (error) return toast.error("সংরক্ষণ করা যায়নি");
    toast.success("আমার ডকুমেন্টে সংরক্ষিত হয়েছে");
    load();
  }

  async function deleteFilled(id: string) {
    await supabase.from("doc_filled").delete().eq("id", id);
    setFilled((p) => p.filter((r) => r.id !== id));
    toast.success("মুছে ফেলা হয়েছে");
  }

  function printDoc() {
    const w = window.open("", "_blank");
    if (!w) return toast.error("পপআপ ব্লক — অনুমতি দিন");
    w.document.write(`<html><head><meta charset="utf-8"><title>${editTpl?.name ?? "Document"}</title><link href="https://fonts.googleapis.com/css2?family=Noto+Serif+Bengali:wght@400;700&display=swap" rel="stylesheet"><style>@page{size:A4;margin:20mm}body{font-family:'Noto Serif Bengali',serif;font-size:14px;line-height:1.9;color:#000;white-space:pre-wrap}</style></head><body>${docRef.current?.innerText ?? ""}<script>setTimeout(()=>window.print(),600)</script></body></html>`);
    w.document.close();
  }

  function downloadTxt() {
    if (!editTpl) return;
    const blob = new Blob([renderContent(editTpl, values)], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `${editTpl.name}.txt`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  return (
    <div className="mx-auto max-w-6xl px-3 py-6 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">ম্যানুয়াল ডকুমেন্ট</h1>
        <Button variant="outline" className="border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100" onClick={() => setShowMine(true)}>
          <FolderOpen className="mr-1.5 h-4 w-4" /> আমার ডকুমেন্ট ({toBnDigits(filled.length)})
        </Button>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="নাম, বর্ণনা বা কীওয়ার্ড দিয়ে টেমপ্লেট সেট খুঁজুন..." className="pl-9 pr-16 h-11" />
        <span className="absolute right-3 top-1/2 -translate-y-1/2 rounded border bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">Ctrl + K</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <p className="mb-1 text-xs font-medium text-muted-foreground">ট্যাগ দিয়ে ফিল্টার</p>
          <Select value={tag} onValueChange={setTag}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">সব ট্যাগ</SelectItem>
              {allTags.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div>
          <p className="mb-1 text-xs font-medium text-muted-foreground">ক্যাটাগরি দিয়ে ফিল্টার</p>
          <Select value={cat} onValueChange={setCat}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">সকল ক্যাটাগরি</SelectItem>
              {allCats.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div>
          <p className="mb-1 text-xs font-medium text-muted-foreground">ভাষা দিয়ে ফিল্টার</p>
          <Select value={lang} onValueChange={setLang}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">সকল ভাষা</SelectItem>
              {allLangs.map((l) => <SelectItem key={l} value={l}>{l}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/50 text-left text-xs text-muted-foreground">
                <th className="px-3 py-2.5 w-10">#</th>
                <th className="px-3 py-2.5">নাম</th>
                <th className="px-3 py-2.5">ক্যাটাগরি</th>
                <th className="px-3 py-2.5">ভাষা</th>
                <th className="px-3 py-2.5">ফিল্ড</th>
                <th className="px-3 py-2.5">ডকুমেন্ট</th>
                <th className="px-3 py-2.5">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} className="px-3 py-10 text-center text-muted-foreground"><Loader2 className="mx-auto h-5 w-5 animate-spin" /></td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={7} className="px-3 py-10 text-center text-muted-foreground">কোনো টেমপ্লেট পাওয়া যায়নি</td></tr>
              ) : filtered.map((t, i) => (
                <tr key={t.id} className="border-b last:border-0 hover:bg-muted/30">
                  <td className="px-3 py-3 text-muted-foreground">{toBnDigits(i + 1)}</td>
                  <td className="px-3 py-3 max-w-md">
                    <div className="flex items-start gap-2">
                      <button onClick={() => toggleFav(t.id)} className="mt-0.5 shrink-0" title="পছন্দ">
                        <Star className={`h-4 w-4 ${favs.has(t.id) ? "fill-amber-400 text-amber-400" : "text-muted-foreground"}`} />
                      </button>
                      <div>
                        <p className="font-semibold leading-snug">
                          {t.name}
                          {t.is_free && <span className="ml-1.5 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700">ফ্রি</span>}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground line-clamp-2">{t.description}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3"><span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">{t.category}</span></td>
                  <td className="px-3 py-3"><span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800">{t.language}</span></td>
                  <td className="px-3 py-3">{toBnDigits(t.fields.length)}</td>
                  <td className="px-3 py-3">{toBnDigits(filledCounts[t.id] ?? 0)}</td>
                  <td className="px-3 py-3">
                    <div className="flex gap-2">
                      <Button size="sm" className="bg-amber-500 hover:bg-amber-600 text-white" onClick={() => openCreate(t)}>
                        <Pencil className="mr-1 h-3.5 w-3.5" /> তৈরি করুন
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setPreviewTpl(t)}>
                        <Eye className="mr-1 h-3.5 w-3.5" /> প্রিভিউ দেখুন
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* তৈরি করুন ডায়ালগ */}
      <Dialog open={!!editTpl} onOpenChange={(o) => !o && setEditTpl(null)}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editTpl?.name}</DialogTitle>
          </DialogHeader>
          {editTpl && !showPreview && (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">নিচের ঘরগুলো পূরণ করুন — খালি রাখলে ডকুমেন্টে ফাঁকা জায়গা থাকবে।</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {editTpl.fields.map((f) => (
                  <div key={f.key}>
                    <label className="mb-1 block text-xs font-medium">{f.label}</label>
                    <Input value={values[f.key] ?? ""} onChange={(e) => setValues((p) => ({ ...p, [f.key]: e.target.value }))} placeholder={f.label} />
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap gap-2 pt-2">
                <Button className="bg-amber-500 hover:bg-amber-600 text-white" onClick={() => setShowPreview(true)}>
                  <Eye className="mr-1.5 h-4 w-4" /> প্রিভিউ দেখুন
                </Button>
                <Button variant="outline" onClick={saveFilled} disabled={saving}>
                  {saving ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Download className="mr-1.5 h-4 w-4" />} সংরক্ষণ করুন
                </Button>
              </div>
            </div>
          )}
          {editTpl && showPreview && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Button variant="ghost" size="sm" onClick={() => setShowPreview(false)}><X className="mr-1 h-4 w-4" /> তথ্যে ফিরুন</Button>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={downloadTxt}><Download className="mr-1 h-3.5 w-3.5" /> ডাউনলোড</Button>
                  <Button size="sm" className="bg-amber-500 hover:bg-amber-600 text-white" onClick={printDoc}><Printer className="mr-1 h-3.5 w-3.5" /> প্রিন্ট / PDF</Button>
                </div>
              </div>
              <div ref={docRef} className="rounded-lg border bg-white p-8 shadow-sm whitespace-pre-wrap text-[15px] leading-8 text-black" style={{ fontFamily: "'Noto Serif Bengali', serif" }}>
                {renderContent(editTpl, values)}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* টেমপ্লেট প্রিভিউ ডায়ালগ */}
      <Dialog open={!!previewTpl} onOpenChange={(o) => !o && setPreviewTpl(null)}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{previewTpl?.name}</DialogTitle></DialogHeader>
          {previewTpl && (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">{previewTpl.description}</p>
              <div className="rounded-lg border bg-white p-8 shadow-sm whitespace-pre-wrap text-[15px] leading-8 text-black" style={{ fontFamily: "'Noto Serif Bengali', serif" }}>
                {previewTpl.content}
              </div>
              <Button className="bg-amber-500 hover:bg-amber-600 text-white" onClick={() => { openCreate(previewTpl); setPreviewTpl(null); }}>
                <Pencil className="mr-1.5 h-4 w-4" /> এই টেমপ্লেট দিয়ে তৈরি করুন
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* আমার ডকুমেন্ট ডায়ালগ */}
      <Dialog open={showMine} onOpenChange={setShowMine}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>আমার ডকুমেন্ট</DialogTitle></DialogHeader>
          {filled.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">এখনো কোনো ডকুমেন্ট সংরক্ষণ করেননি</p>
          ) : (
            <div className="space-y-2">
              {filled.map((r) => {
                const tpl = templates.find((t) => t.id === r.template_id);
                return (
                  <div key={r.id} className="flex items-center justify-between gap-2 rounded-lg border p-3">
                    <div>
                      <p className="text-sm font-semibold">{r.title}</p>
                      <p className="text-xs text-muted-foreground">{formatBnDate(r.created_at)}</p>
                    </div>
                    <div className="flex gap-1.5">
                      {tpl && (
                        <Button size="sm" variant="outline" onClick={() => { setShowMine(false); openCreate(tpl, r.values); }}>
                          <Pencil className="mr-1 h-3.5 w-3.5" /> খুলুন
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" onClick={() => deleteFilled(r.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
