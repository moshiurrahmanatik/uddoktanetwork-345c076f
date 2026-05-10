import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Save, X, Search, ExternalLink, Loader2 } from "lucide-react";

type GovService = {
  id: string;
  category_id: string;
  category_title: string;
  category_icon: string;
  category_color: string;
  name: string;
  description: string | null;
  url: string;
  tags: string[];
  sort_order: number;
  active: boolean;
};

const ICON_OPTIONS = [
  "Globe","IdCard","BabyIcon","Plane","Landmark","Receipt","ShieldCheck",
  "GraduationCap","HeartPulse","Zap","Briefcase","Building2","Scale",
  "Sprout","Truck","Phone","HandHeart",
];

const COLOR_OPTIONS = [
  "from-blue-500 to-blue-600","from-pink-500 to-rose-600","from-indigo-500 to-purple-600",
  "from-amber-500 to-orange-600","from-emerald-500 to-teal-600","from-red-500 to-rose-600",
  "from-cyan-500 to-blue-600","from-rose-500 to-pink-600","from-yellow-500 to-amber-600",
  "from-violet-500 to-purple-600","from-slate-500 to-slate-700","from-stone-500 to-stone-700",
  "from-lime-500 to-green-600","from-orange-500 to-red-600","from-teal-500 to-emerald-600",
  "from-sky-500 to-cyan-600",
];

const EMPTY: Omit<GovService, "id"> = {
  category_id: "", category_title: "", category_icon: "Globe",
  category_color: "from-blue-500 to-blue-600",
  name: "", description: "", url: "", tags: [], sort_order: 100, active: true,
};

export function GovServicesAdmin() {
  const [rows, setRows] = useState<GovService[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<GovService | null>(null);
  const [creating, setCreating] = useState<typeof EMPTY | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("gov_services" as any)
      .select("*")
      .order("category_id", { ascending: true })
      .order("sort_order", { ascending: true });
    if (error) toast.error(error.message);
    setRows((data as any) || []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const grouped = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filt = q
      ? rows.filter((r) => [r.name, r.description, r.url, r.category_title, ...(r.tags || [])].join(" ").toLowerCase().includes(q))
      : rows;
    const map = new Map<string, GovService[]>();
    filt.forEach((r) => {
      if (!map.has(r.category_id)) map.set(r.category_id, []);
      map.get(r.category_id)!.push(r);
    });
    return Array.from(map.entries());
  }, [rows, search]);

  const categories = useMemo(() => {
    const map = new Map<string, { id: string; title: string; icon: string; color: string }>();
    rows.forEach((r) => {
      if (!map.has(r.category_id)) {
        map.set(r.category_id, { id: r.category_id, title: r.category_title, icon: r.category_icon, color: r.category_color });
      }
    });
    return Array.from(map.values());
  }, [rows]);

  const save = async (rec: GovService | typeof EMPTY, id?: string) => {
    setSaving(true);
    const payload = {
      category_id: rec.category_id.trim(),
      category_title: rec.category_title.trim(),
      category_icon: rec.category_icon,
      category_color: rec.category_color,
      name: rec.name.trim(),
      description: rec.description?.trim() || null,
      url: rec.url.trim(),
      tags: rec.tags || [],
      sort_order: rec.sort_order || 100,
      active: rec.active,
    };
    if (!payload.name || !payload.url || !payload.category_id || !payload.category_title) {
      toast.error("ক্যাটাগরি, নাম এবং URL আবশ্যক");
      setSaving(false); return;
    }
    const { error } = id
      ? await supabase.from("gov_services" as any).update(payload).eq("id", id)
      : await supabase.from("gov_services" as any).insert(payload);
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success(id ? "আপডেট হয়েছে" : "যোগ হয়েছে");
    setEditing(null); setCreating(null);
    load();
  };

  const remove = async (id: string) => {
    if (!confirm("এই সেবাটি মুছে ফেলবেন?")) return;
    const { error } = await supabase.from("gov_services" as any).delete().eq("id", id);
    if (error) toast.error(error.message); else { toast.success("মুছে ফেলা হয়েছে"); load(); }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="সেবা/ক্যাটাগরি খুঁজুন…"
            className="h-9 w-full rounded-lg border border-border bg-background pl-9 pr-3 text-sm text-foreground"
          />
        </div>
        <button
          onClick={() => setCreating({ ...EMPTY })}
          className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-semibold text-slate-900 hover:bg-amber-400"
        >
          <Plus className="h-4 w-4" /> নতুন সেবা
        </button>
      </div>

      {loading && <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> লোড হচ্ছে…</div>}

      {grouped.map(([catId, items]) => (
        <div key={catId} className="rounded-xl border border-border bg-muted/30 p-3">
          <div className="mb-2 flex items-center justify-between">
            <div className="text-sm font-bold text-foreground">{items[0].category_title} <span className="text-xs font-normal text-muted-foreground">({catId} · {items.length})</span></div>
          </div>
          <div className="space-y-1.5">
            {items.map((r) => (
              <div key={r.id} className="flex items-center gap-2 rounded-lg border border-border bg-card p-2">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-medium text-foreground">{r.name}</span>
                    {!r.active && <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-foreground">নিষ্ক্রিয়</span>}
                    <a href={r.url} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-amber-400"><ExternalLink className="h-3 w-3" /></a>
                  </div>
                  <div className="truncate text-[11px] text-muted-foreground">{r.url}</div>
                </div>
                <button onClick={() => setEditing(r)} className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-amber-400"><Pencil className="h-4 w-4" /></button>
                <button onClick={() => remove(r.id)} className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-red-400"><Trash2 className="h-4 w-4" /></button>
              </div>
            ))}
          </div>
        </div>
      ))}

      {(editing || creating) && (
        <ServiceForm
          initial={editing || creating!}
          categories={categories}
          saving={saving}
          onCancel={() => { setEditing(null); setCreating(null); }}
          onSave={(val) => save(val, editing?.id)}
        />
      )}
    </div>
  );
}

function ServiceForm({
  initial, categories, saving, onCancel, onSave,
}: {
  initial: any;
  categories: { id: string; title: string; icon: string; color: string }[];
  saving: boolean;
  onCancel: () => void;
  onSave: (val: any) => void;
}) {
  const [val, setVal] = useState<any>({
    ...initial,
    tags: Array.isArray(initial.tags) ? initial.tags.join(", ") : "",
  });

  const pickCat = (id: string) => {
    const c = categories.find((x) => x.id === id);
    if (c) setVal({ ...val, category_id: c.id, category_title: c.title, category_icon: c.icon, category_color: c.color });
    else setVal({ ...val, category_id: id });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-2xl rounded-2xl border border-border bg-card p-5 shadow-xl">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-base font-bold text-foreground">{initial.id ? "সেবা সম্পাদনা" : "নতুন সেবা যোগ"}</h3>
          <button onClick={onCancel} className="rounded p-1 text-muted-foreground hover:bg-muted"><X className="h-4 w-4" /></button>
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <Field label="ক্যাটাগরি আইডি (যেমন: nid, land)">
            <input list="cat-ids" value={val.category_id} onChange={(e) => pickCat(e.target.value)} className={inputCls} />
            <datalist id="cat-ids">{categories.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</datalist>
          </Field>
          <Field label="ক্যাটাগরি শিরোনাম">
            <input value={val.category_title} onChange={(e) => setVal({ ...val, category_title: e.target.value })} className={inputCls} />
          </Field>
          <Field label="আইকন">
            <select value={val.category_icon} onChange={(e) => setVal({ ...val, category_icon: e.target.value })} className={inputCls}>
              {ICON_OPTIONS.map((i) => <option key={i} value={i}>{i}</option>)}
            </select>
          </Field>
          <Field label="রঙ (গ্রেডিয়েন্ট)">
            <select value={val.category_color} onChange={(e) => setVal({ ...val, category_color: e.target.value })} className={inputCls}>
              {COLOR_OPTIONS.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="সেবার নাম" full>
            <input value={val.name} onChange={(e) => setVal({ ...val, name: e.target.value })} className={inputCls} />
          </Field>
          <Field label="সংক্ষিপ্ত বিবরণ" full>
            <input value={val.description || ""} onChange={(e) => setVal({ ...val, description: e.target.value })} className={inputCls} />
          </Field>
          <Field label="URL" full>
            <input value={val.url} onChange={(e) => setVal({ ...val, url: e.target.value })} placeholder="https://..." className={inputCls} />
          </Field>
          <Field label="ট্যাগ (কমা-আলাদা)">
            <input value={val.tags} onChange={(e) => setVal({ ...val, tags: e.target.value })} className={inputCls} />
          </Field>
          <Field label="ক্রম (sort)">
            <input type="number" value={val.sort_order} onChange={(e) => setVal({ ...val, sort_order: Number(e.target.value) })} className={inputCls} />
          </Field>
          <label className="flex items-center gap-2 text-sm text-foreground sm:col-span-2">
            <input type="checkbox" checked={val.active} onChange={(e) => setVal({ ...val, active: e.target.checked })} />
            সক্রিয় (পাবলিক পেজে দেখাবে)
          </label>
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <button onClick={onCancel} className="rounded-lg border border-border px-3 py-2 text-sm text-foreground hover:bg-muted">বাতিল</button>
          <button
            disabled={saving}
            onClick={() => onSave({ ...val, tags: typeof val.tags === "string" ? val.tags.split(",").map((s: string) => s.trim()).filter(Boolean) : val.tags })}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-amber-400 disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            সংরক্ষণ
          </button>
        </div>
      </div>
    </div>
  );
}

const inputCls = "h-9 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground";

function Field({ label, children, full }: { label: string; children: React.ReactNode; full?: boolean }) {
  return (
    <label className={`flex flex-col gap-1 ${full ? "sm:col-span-2" : ""}`}>
      <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}
