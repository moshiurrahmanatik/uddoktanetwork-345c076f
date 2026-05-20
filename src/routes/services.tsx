import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { usePersistentState } from "@/hooks/use-persistent-state";
import {
  Search, Star, ExternalLink, Globe, IdCard, BabyIcon, Plane, Landmark,
  Receipt, ShieldCheck, GraduationCap, HeartPulse, Zap, Briefcase,
  Building2, Scale, Sprout, Truck, Phone, X, HandHeart, Loader2,
  Sparkles, LayoutGrid, ArrowUpRight, Command, Plus, Pencil, Trash2, Bookmark, Save,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export const Route = createFileRoute("/services")({
  head: () => ({
    meta: [
      { title: "সরকারি সেবা — দ্রুত এক্সেস | উদ্যোক্তা নেটওয়ার্ক" },
      { name: "description", content: "বাংলাদেশের সকল সরকারি সেবা — NID, জন্ম নিবন্ধন, পাসপোর্ট, ভূমি, কর, পুলিশ, শিক্ষা, স্বাস্থ্য, ইউটিলিটি বিল — এক ক্লিকে এক্সেস।" },
    ],
  }),
  component: ServicesPage,
});

const ICON_MAP: Record<string, any> = {
  Globe, IdCard, BabyIcon, Plane, Landmark, Receipt, ShieldCheck,
  GraduationCap, HeartPulse, Zap, Briefcase, Building2, Scale,
  Sprout, Truck, Phone, HandHeart, Bookmark,
};

type Service = {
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

const FAV_KEY = "gov-services-favorites-v1";
const CUSTOM_KEY = "gov-services-custom-v1";
const CATEGORY_PRIORITY = ["birth", "nid", "social", "custom"];
const catRank = (id: string) => {
  const i = CATEGORY_PRIORITY.indexOf(id);
  return i === -1 ? 100 + id.charCodeAt(0) : i;
};

type CustomLink = {
  id: string;
  name: string;
  url: string;
  description?: string;
};

function ServicesPage() {
  const [services, setServices] = useState<Service[]>([]);
  const [customs, setCustoms] = useState<CustomLink[]>([]);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<CustomLink | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = usePersistentState<string>("services.search", "");
  const [showDropdown, setShowDropdown] = useState(false);
  const [favs, setFavs] = useState<string[]>([]);
  const [activeCat, setActiveCat] = usePersistentState<string>("services.activeCat", "all");
  const searchRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try { setFavs(JSON.parse(localStorage.getItem(FAV_KEY) || "[]")); } catch {}
    try { setCustoms(JSON.parse(localStorage.getItem(CUSTOM_KEY) || "[]")); } catch {}
    (async () => {
      const { data, error } = await supabase
        .from("gov_services" as any)
        .select("*")
        .eq("active", true)
        .order("category_id", { ascending: true })
        .order("sort_order", { ascending: true });
      if (!error) setServices((data as any) || []);
      setLoading(false);
    })();
  }, []);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setShowDropdown(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        inputRef.current?.focus();
      }
      if (e.key === "Escape") setShowDropdown(false);
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const toggleFav = (url: string) => {
    setFavs((prev) => {
      const next = prev.includes(url) ? prev.filter((x) => x !== url) : [...prev, url];
      localStorage.setItem(FAV_KEY, JSON.stringify(next));
      return next;
    });
  };

  const saveCustom = (rec: CustomLink) => {
    if (!rec.name.trim() || !rec.url.trim()) {
      toast.error("নাম ও URL আবশ্যক");
      return;
    }
    let url = rec.url.trim();
    if (!/^https?:\/\//i.test(url)) url = "https://" + url;
    setCustoms((prev) => {
      const exists = prev.some((x) => x.id === rec.id);
      const next = exists
        ? prev.map((x) => (x.id === rec.id ? { ...rec, url } : x))
        : [...prev, { ...rec, url, id: rec.id || crypto.randomUUID() }];
      localStorage.setItem(CUSTOM_KEY, JSON.stringify(next));
      return next;
    });
    toast.success(rec.id ? "আপডেট হয়েছে" : "যোগ হয়েছে");
    setEditorOpen(false);
    setEditing(null);
  };

  const removeCustom = (id: string) => {
    if (!confirm("এই ওয়েবসাইটটি মুছে ফেলবেন?")) return;
    setCustoms((prev) => {
      const next = prev.filter((x) => x.id !== id);
      localStorage.setItem(CUSTOM_KEY, JSON.stringify(next));
      return next;
    });
  };

  // Merge custom links into the services list as a synthetic "custom" category
  const allServices = useMemo<Service[]>(() => {
    const mapped: Service[] = customs.map((c) => ({
      id: `custom:${c.id}`,
      category_id: "custom",
      category_title: "আমার ওয়েবসাইট",
      category_icon: "Bookmark",
      category_color: "from-fuchsia-500 to-pink-600",
      name: c.name,
      description: c.description || null,
      url: c.url,
      tags: ["custom"],
      sort_order: 0,
      active: true,
    }));
    return [...services, ...mapped];
  }, [services, customs]);

  const categories = useMemo(() => {
    const map = new Map<string, { id: string; title: string; icon: string; color: string; count: number }>();
    allServices.forEach((s) => {
      const cur = map.get(s.category_id);
      if (cur) cur.count++;
      else map.set(s.category_id, {
        id: s.category_id, title: s.category_title, icon: s.category_icon, color: s.category_color, count: 1,
      });
    });
    return Array.from(map.values()).sort((a, b) => catRank(a.id) - catRank(b.id));
  }, [allServices]);

  const q = search.trim().toLowerCase();

  const searchHits = useMemo(() => {
    if (!q) return [];
    return allServices
      .filter((s) => [s.name, s.description || "", s.category_title, ...(s.tags || [])].join(" ").toLowerCase().includes(q))
      .slice(0, 14);
  }, [q, allServices]);

  const visible = useMemo(() => {
    let list = allServices;
    if (activeCat !== "all") list = list.filter((s) => s.category_id === activeCat);
    if (q) list = list.filter((s) =>
      [s.name, s.description || "", s.category_title, ...(s.tags || [])].join(" ").toLowerCase().includes(q),
    );
    return list;
  }, [allServices, activeCat, q]);

  const visibleGrouped = useMemo(() => {
    const map = new Map<string, { cat: typeof categories[0]; items: Service[] }>();
    visible.forEach((s) => {
      if (!map.has(s.category_id)) {
        const cat = categories.find((c) => c.id === s.category_id)!;
        map.set(s.category_id, { cat, items: [] });
      }
      map.get(s.category_id)!.items.push(s);
    });
    return Array.from(map.values()).sort((a, b) => catRank(a.cat.id) - catRank(b.cat.id));
  }, [visible, categories]);

  const favServices = useMemo(() => {
    const map = new Map<string, Service>();
    allServices.forEach((s) => map.set(s.url, s));
    return favs.map((u) => map.get(u)).filter(Boolean) as Service[];
  }, [favs, allServices]);

  return (
    <div className="relative space-y-6 pb-10">
      {/* Ambient background */}
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-40 left-1/4 h-[420px] w-[420px] rounded-full bg-primary/20 blur-[120px]" />
        <div className="absolute top-1/3 -right-32 h-[380px] w-[380px] rounded-full bg-accent/20 blur-[120px]" />
        <div className="absolute bottom-0 left-1/3 h-[320px] w-[320px] rounded-full bg-primary/10 blur-[120px]" />
      </div>

      {/* Glassy Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-white/20 bg-gradient-to-br from-primary/25 via-primary/10 to-accent/15 px-5 py-7 shadow-elegant backdrop-blur-2xl sm:px-8 sm:py-10">
        <div aria-hidden className="pointer-events-none absolute -top-20 -right-10 h-56 w-56 rounded-full bg-primary/40 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-accent/40 blur-3xl" />

        <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-background/40 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider backdrop-blur-md">
              <Sparkles className="h-3 w-3 text-primary" /> বাংলাদেশ সরকারি সেবা হাব
            </div>
            <h1 className="mt-3 bg-gradient-to-br from-foreground via-foreground to-foreground/60 bg-clip-text text-2xl font-bold leading-tight tracking-tight text-transparent sm:text-4xl">
              সকল সরকারি সেবা <span className="text-primary">এক ক্লিকে</span>
            </h1>
            <p className="mt-1.5 max-w-xl text-xs text-muted-foreground sm:text-sm">
              NID • জন্ম নিবন্ধন • পাসপোর্ট • ভূমি • কর • পুলিশ • শিক্ষা • স্বাস্থ্য • ইউটিলিটি
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Stat icon={LayoutGrid} value={categories.length} label="ক্যাটাগরি" />
            <Stat icon={Globe} value={allServices.length} label="সেবা" />
            <Stat icon={Star} value={favServices.length} label="বুকমার্ক" />
            <button
              onClick={() => { setEditing({ id: "", name: "", url: "", description: "" }); setEditorOpen(true); }}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-primary/40 bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90"
            >
              <Plus className="h-3.5 w-3.5" /> নিজের ওয়েবসাইট যোগ
            </button>
          </div>
        </div>

        {/* Glass Search */}
        <div className="relative z-20 mt-5" ref={searchRef}>
          <div className="group relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              ref={inputRef}
              value={search}
              onChange={(e) => { setSearch(e.target.value); setShowDropdown(true); }}
              onFocus={() => setShowDropdown(true)}
              placeholder="খুঁজুন: NID, পাসপোর্ট, খতিয়ান, বিদ্যুৎ বিল…"
              className="h-12 w-full rounded-2xl border border-white/30 bg-background/60 pl-11 pr-24 text-sm shadow-sm outline-none ring-primary/30 backdrop-blur-xl transition focus:border-primary/50 focus:ring-2 sm:h-14 sm:text-base"
            />
            <div className="absolute right-3 top-1/2 flex -translate-y-1/2 items-center gap-1">
              {search && (
                <button onClick={() => { setSearch(""); setShowDropdown(false); }} className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted">
                  <X className="h-4 w-4" />
                </button>
              )}
              <kbd className="hidden items-center gap-0.5 rounded-md border border-border bg-background/80 px-1.5 py-0.5 text-[10px] font-mono text-muted-foreground sm:inline-flex">
                <Command className="h-2.5 w-2.5" />K
              </kbd>
            </div>
          </div>

          {showDropdown && q && (
            <div className="absolute left-0 right-0 top-full z-30 mt-2 max-h-[420px] overflow-auto rounded-2xl border border-white/20 bg-popover/95 shadow-2xl backdrop-blur-2xl">
              <div className="sticky top-0 border-b border-border/50 bg-background/80 px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground backdrop-blur">
                {searchHits.length} ফলাফল • সব ক্যাটাগরি থেকে
              </div>
              {searchHits.length === 0 ? (
                <div className="p-6 text-center text-xs text-muted-foreground">কোনো ফলাফল নেই</div>
              ) : (
                searchHits.map((s) => {
                  const Icon = ICON_MAP[s.category_icon] || Globe;
                  return (
                    <a
                      key={s.id}
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-start gap-2.5 border-b border-border/30 p-3 last:border-0 transition hover:bg-primary/5"
                    >
                      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br ${s.category_color} text-white shadow`}>
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <div className="truncate text-sm font-semibold">{s.name}</div>
                          <ArrowUpRight className="h-3 w-3 shrink-0 text-muted-foreground" />
                        </div>
                        <div className="truncate text-[11px] text-muted-foreground">{s.description}</div>
                        <div className="mt-0.5 text-[10px] font-medium text-primary/80">{s.category_title}</div>
                      </div>
                    </a>
                  );
                })
              )}
            </div>
          )}
        </div>
      </section>

      {/* Category pills — horizontal scroll on mobile */}
      {categories.length > 0 && (
        <div className="-mx-1 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <div className="flex min-w-max gap-2 px-1">
            <CatPill active={activeCat === "all"} onClick={() => setActiveCat("all")} icon={LayoutGrid} label="সব" count={services.length} color="from-primary to-primary/70" />
            {categories.map((c) => {
              const Icon = ICON_MAP[c.icon] || Globe;
              return (
                <CatPill
                  key={c.id}
                  active={activeCat === c.id}
                  onClick={() => setActiveCat(c.id)}
                  icon={Icon}
                  label={c.title}
                  count={c.count}
                  color={c.color}
                />
              );
            })}
          </div>
        </div>
      )}

      {loading && (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-border bg-card/50 py-12 text-sm text-muted-foreground backdrop-blur">
          <Loader2 className="h-4 w-4 animate-spin" /> লোড হচ্ছে…
        </div>
      )}

      {/* Bookmarks */}
      {favServices.length > 0 && !q && activeCat === "all" && (
        <section className="relative overflow-hidden rounded-3xl border border-amber-500/20 bg-gradient-to-br from-amber-500/10 via-background to-background p-4 backdrop-blur sm:p-5">
          <div className="mb-3 flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-md">
              <Star className="h-4 w-4 fill-current" />
            </div>
            <h2 className="text-sm font-bold sm:text-base">আপনার বুকমার্ক</h2>
            <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-400">{favServices.length}</span>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {favServices.map((svc) => (
              <ServiceCard key={svc.id} svc={svc} isFav onToggleFav={() => toggleFav(svc.url)} />
            ))}
          </div>
        </section>
      )}

      {/* Grouped */}
      {!loading && visibleGrouped.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border bg-card/40 p-12 text-center backdrop-blur">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-muted">
            <Search className="h-5 w-5 text-muted-foreground" />
          </div>
          <p className="text-sm font-semibold">কোনো সেবা পাওয়া যায়নি</p>
          <p className="mt-1 text-xs text-muted-foreground">অন্য কিছু লিখে চেষ্টা করুন বা ক্যাটাগরি পরিবর্তন করুন।</p>
        </div>
      ) : (
        <div className="space-y-6">
          {visibleGrouped.map(({ cat, items }) => {
            const Icon = ICON_MAP[cat.icon] || Globe;
            return (
              <section key={cat.id} className="relative overflow-hidden rounded-3xl border border-white/15 bg-card/50 p-4 shadow-sm backdrop-blur-xl sm:p-5">
                <div className="mb-3 flex items-center gap-2.5">
                  <div className={`flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br ${cat.color} text-white shadow-lg`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate text-base font-bold sm:text-lg">{cat.title}</h2>
                    <p className="text-[11px] text-muted-foreground">{items.length} সেবা</p>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {items.map((svc) => {
                    const custom = svc.category_id === "custom" ? customs.find((c) => `custom:${c.id}` === svc.id) : null;
                    return (
                      <ServiceCard
                        key={svc.id}
                        svc={svc}
                        isFav={favs.includes(svc.url)}
                        onToggleFav={() => toggleFav(svc.url)}
                        onEdit={custom ? () => { setEditing(custom); setEditorOpen(true); } : undefined}
                        onDelete={custom ? () => removeCustom(custom.id) : undefined}
                      />
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      <div className="rounded-2xl border border-white/15 bg-card/40 p-4 text-xs text-muted-foreground backdrop-blur">
        <strong className="text-foreground">নোট:</strong> সকল লিংক বাংলাদেশ সরকারের অফিসিয়াল ওয়েবসাইটে নিয়ে যাবে। আপনি চাইলে নিজের পছন্দের ওয়েবসাইটও যোগ করতে পারেন — সেগুলো শুধু আপনার ডিভাইসে সংরক্ষিত থাকবে।
      </div>

      {editorOpen && editing && (
        <CustomLinkEditor
          initial={editing}
          onSave={saveCustom}
          onCancel={() => { setEditorOpen(false); setEditing(null); }}
        />
      )}
    </div>
  );
}

function Stat({ icon: Icon, value, label }: { icon: any; value: number; label: string }) {
  return (
    <div className="flex items-center gap-2 rounded-2xl border border-white/30 bg-background/50 px-3 py-1.5 backdrop-blur-md">
      <Icon className="h-3.5 w-3.5 text-primary" />
      <span className="font-mono text-sm font-bold">{value}</span>
      <span className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</span>
    </div>
  );
}

function CatPill({ active, onClick, icon: Icon, label, count, color }: {
  active: boolean; onClick: () => void; icon: any; label: string; count: number; color: string;
}) {
  return (
    <button
      onClick={onClick}
      className={`group inline-flex items-center gap-1.5 rounded-2xl border px-3 py-2 text-xs font-semibold backdrop-blur-md transition-all ${
        active
          ? `border-transparent bg-gradient-to-br ${color} text-white shadow-lg shadow-primary/20`
          : "border-white/20 bg-card/60 text-foreground hover:border-primary/40 hover:bg-card/90"
      }`}
    >
      <Icon className="h-3.5 w-3.5" />
      <span className="whitespace-nowrap">{label}</span>
      <span className={`rounded-full px-1.5 py-px text-[10px] ${active ? "bg-white/25" : "bg-muted text-muted-foreground"}`}>{count}</span>
    </button>
  );
}

function ServiceCard({ svc, isFav, onToggleFav, onEdit, onDelete }: {
  svc: Service; isFav: boolean; onToggleFav: () => void;
  onEdit?: () => void; onDelete?: () => void;
}) {
  const isCustom = svc.category_id === "custom";
  return (
    <div className="group relative overflow-hidden rounded-2xl border border-white/15 bg-background/60 p-3 shadow-sm backdrop-blur-md transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg hover:shadow-primary/10">
      <div aria-hidden className={`pointer-events-none absolute -right-8 -top-8 h-20 w-20 rounded-full bg-gradient-to-br ${svc.category_color} opacity-0 blur-2xl transition-opacity group-hover:opacity-30`} />
      <div className="relative flex items-start gap-2">
        <a href={svc.url} target="_blank" rel="noopener noreferrer" className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <h3 className="truncate text-sm font-semibold leading-tight group-hover:text-primary">{svc.name}</h3>
            <ArrowUpRight className="h-3 w-3 shrink-0 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" />
          </div>
          {svc.description && (
            <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">{svc.description}</p>
          )}
          <div className="mt-0.5 truncate text-[10px] text-muted-foreground/70">{svc.url.replace(/^https?:\/\//, "")}</div>
        </a>
        <div className="flex shrink-0 flex-col items-center gap-1">
          <button
            onClick={onToggleFav}
            className={`rounded-lg p-1.5 transition ${isFav ? "text-amber-500" : "text-muted-foreground opacity-0 hover:bg-muted group-hover:opacity-100"}`}
            title={isFav ? "বুকমার্ক সরান" : "বুকমার্ক করুন"}
            aria-label={isFav ? "Remove bookmark" : "Add bookmark"}
          >
            <Star className={`h-4 w-4 ${isFav ? "fill-current" : ""}`} />
          </button>
          {isCustom && onEdit && (
            <button onClick={onEdit} className="rounded-lg p-1.5 text-muted-foreground opacity-0 transition hover:bg-muted hover:text-primary group-hover:opacity-100" title="সম্পাদনা">
              <Pencil className="h-3.5 w-3.5" />
            </button>
          )}
          {isCustom && onDelete && (
            <button onClick={onDelete} className="rounded-lg p-1.5 text-muted-foreground opacity-0 transition hover:bg-muted hover:text-red-500 group-hover:opacity-100" title="মুছুন">
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function CustomLinkEditor({ initial, onSave, onCancel }: {
  initial: CustomLink; onSave: (v: CustomLink) => void; onCancel: () => void;
}) {
  const [val, setVal] = useState<CustomLink>(initial);
  return (
    <div className="vv-fixed vv-overlay-center vv-modal-pad z-50 bg-black/60" onClick={onCancel}>
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-2xl border border-border bg-card p-5 shadow-xl">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-base font-bold text-foreground">{initial.id ? "ওয়েবসাইট সম্পাদনা" : "নতুন ওয়েবসাইট যোগ"}</h3>
          <button onClick={onCancel} className="rounded p-1 text-muted-foreground hover:bg-muted"><X className="h-4 w-4" /></button>
        </div>
        <div className="space-y-3">
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">নাম</span>
            <input autoFocus value={val.name} onChange={(e) => setVal({ ...val, name: e.target.value })} placeholder="যেমন: bdnews24" className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">URL</span>
            <input value={val.url} onChange={(e) => setVal({ ...val, url: e.target.value })} placeholder="https://example.com" className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">সংক্ষিপ্ত বিবরণ (ঐচ্ছিক)</span>
            <input value={val.description || ""} onChange={(e) => setVal({ ...val, description: e.target.value })} className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground" />
          </label>
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <button onClick={onCancel} className="rounded-lg border border-border px-3 py-2 text-sm text-foreground hover:bg-muted">বাতিল</button>
          <button onClick={() => onSave(val)} className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
            <Save className="h-4 w-4" /> সংরক্ষণ
          </button>
        </div>
      </div>
    </div>
  );
}
