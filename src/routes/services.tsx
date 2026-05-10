import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Search, Star, ExternalLink, Globe, IdCard, BabyIcon, Plane, Landmark,
  Receipt, ShieldCheck, GraduationCap, HeartPulse, Zap, Briefcase,
  Building2, Scale, Sprout, Truck, Phone, X, HandHeart, Loader2,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/services")({
  head: () => ({
    meta: [
      { title: "সরকারি সেবা — দ্রুত এক্সেস | UDC Management" },
      { name: "description", content: "বাংলাদেশের সকল সরকারি সেবা — NID, জন্ম নিবন্ধন, পাসপোর্ট, ভূমি, কর, পুলিশ, শিক্ষা, স্বাস্থ্য, ইউটিলিটি বিল — এক ক্লিকে এক্সেস।" },
    ],
  }),
  component: ServicesPage,
});

const ICON_MAP: Record<string, any> = {
  Globe, IdCard, BabyIcon, Plane, Landmark, Receipt, ShieldCheck,
  GraduationCap, HeartPulse, Zap, Briefcase, Building2, Scale,
  Sprout, Truck, Phone, HandHeart,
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

function ServicesPage() {
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showDropdown, setShowDropdown] = useState(false);
  const [favs, setFavs] = useState<string[]>([]);
  const [activeCat, setActiveCat] = useState<string>("all");
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try { setFavs(JSON.parse(localStorage.getItem(FAV_KEY) || "[]")); } catch {}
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

  // Close search dropdown on outside click
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setShowDropdown(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const toggleFav = (url: string) => {
    setFavs((prev) => {
      const next = prev.includes(url) ? prev.filter((x) => x !== url) : [...prev, url];
      localStorage.setItem(FAV_KEY, JSON.stringify(next));
      return next;
    });
  };

  // Build categories from data
  const categories = useMemo(() => {
    const map = new Map<string, { id: string; title: string; icon: string; color: string; count: number }>();
    services.forEach((s) => {
      const cur = map.get(s.category_id);
      if (cur) cur.count++;
      else map.set(s.category_id, {
        id: s.category_id, title: s.category_title, icon: s.category_icon, color: s.category_color, count: 1,
      });
    });
    return Array.from(map.values());
  }, [services]);

  const q = search.trim().toLowerCase();

  // Cross-category search results for dropdown
  const searchHits = useMemo(() => {
    if (!q) return [];
    return services
      .filter((s) => [s.name, s.description || "", s.category_title, ...(s.tags || [])].join(" ").toLowerCase().includes(q))
      .slice(0, 12);
  }, [q, services]);

  // Filter by active category
  const visible = useMemo(() => {
    let list = services;
    if (activeCat !== "all") list = list.filter((s) => s.category_id === activeCat);
    if (q) list = list.filter((s) =>
      [s.name, s.description || "", s.category_title, ...(s.tags || [])].join(" ").toLowerCase().includes(q),
    );
    return list;
  }, [services, activeCat, q]);

  // Group visible by category
  const visibleGrouped = useMemo(() => {
    const map = new Map<string, { cat: typeof categories[0]; items: Service[] }>();
    visible.forEach((s) => {
      if (!map.has(s.category_id)) {
        const cat = categories.find((c) => c.id === s.category_id)!;
        map.set(s.category_id, { cat, items: [] });
      }
      map.get(s.category_id)!.items.push(s);
    });
    return Array.from(map.values());
  }, [visible, categories]);

  const favServices = useMemo(() => {
    const map = new Map<string, Service>();
    services.forEach((s) => map.set(s.url, s));
    return favs.map((u) => map.get(u)).filter(Boolean) as Service[];
  }, [favs, services]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="hero-mesh relative overflow-hidden rounded-3xl px-6 py-8 shadow-glow">
        <div className="relative z-10">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-primary-foreground/20 bg-primary-foreground/10 px-3 py-1 text-xs font-medium backdrop-blur">
            <Globe className="h-3.5 w-3.5" /> বাংলাদেশ সরকারি সেবা
          </div>
          <h1 className="mt-3 text-2xl font-bold sm:text-3xl">সকল সরকারি সেবা — এক ক্লিকে</h1>
          <p className="mt-1 max-w-2xl text-sm opacity-90">
            NID, জন্ম নিবন্ধন, পাসপোর্ট, ভূমি, কর, পুলিশ, শিক্ষা, স্বাস্থ্য — দ্রুত খুঁজুন ও বুকমার্ক করুন।
            <span className="ml-1 opacity-75">({services.length}+ সেবা)</span>
          </p>
        </div>
      </div>

      {/* Search with dropdown */}
      <div className="relative" ref={searchRef}>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          value={search}
          onChange={(e) => { setSearch(e.target.value); setShowDropdown(true); }}
          onFocus={() => setShowDropdown(true)}
          placeholder="সব ক্যাটাগরি থেকে খুঁজুন: NID, পাসপোর্ট, খতিয়ান, বিদ্যুৎ বিল…"
          className="h-11 w-full rounded-xl border border-border bg-background pl-10 pr-10 text-sm"
        />
        {search && (
          <button onClick={() => { setSearch(""); setShowDropdown(false); }} className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:bg-muted">
            <X className="h-4 w-4" />
          </button>
        )}
        {showDropdown && q && (
          <div className="absolute left-0 right-0 top-full z-30 mt-1 max-h-96 overflow-auto rounded-xl border border-border bg-popover shadow-lg">
            {searchHits.length === 0 ? (
              <div className="p-4 text-center text-xs text-muted-foreground">কোনো ফলাফল নেই</div>
            ) : (
              searchHits.map((s) => (
                <a
                  key={s.id}
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-start gap-2 border-b border-border/50 p-2.5 last:border-0 hover:bg-muted"
                >
                  <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  <div className="flex-1 min-w-0">
                    <div className="truncate text-sm font-medium">{s.name}</div>
                    <div className="truncate text-[11px] text-muted-foreground">{s.description}</div>
                    <div className="mt-0.5 text-[10px] font-medium text-primary/70">{s.category_title}</div>
                  </div>
                </a>
              ))
            )}
          </div>
        )}
      </div>

      {/* Category tabs */}
      {categories.length > 0 && (
        <div className="flex flex-wrap gap-1.5 rounded-2xl border border-border bg-muted/40 p-1.5">
          <CatTab active={activeCat === "all"} onClick={() => setActiveCat("all")} label={`সব (${services.length})`} />
          {categories.map((c) => {
            const Icon = ICON_MAP[c.icon] || Globe;
            return (
              <button
                key={c.id}
                onClick={() => setActiveCat(c.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeCat === c.id ? "bg-primary text-primary-foreground shadow" : "text-muted-foreground hover:bg-background hover:text-foreground"
                }`}
              >
                <Icon className="h-3.5 w-3.5" /> {c.title} <span className="opacity-70">({c.count})</span>
              </button>
            );
          })}
        </div>
      )}

      {loading && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> লোড হচ্ছে…</div>
      )}

      {/* Favorites */}
      {favServices.length > 0 && !q && activeCat === "all" && (
        <section>
          <h2 className="mb-2 flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-muted-foreground">
            <Star className="h-4 w-4 fill-amber-400 text-amber-400" /> আপনার বুকমার্ক
          </h2>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {favServices.map((svc) => (
              <ServiceCard key={svc.id} svc={svc} category={svc.category_title} isFav onToggleFav={() => toggleFav(svc.url)} />
            ))}
          </div>
        </section>
      )}

      {/* Grouped results */}
      {!loading && visibleGrouped.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-muted/20 p-10 text-center">
          <p className="text-sm text-muted-foreground">কোনো সেবা পাওয়া যায়নি।</p>
        </div>
      ) : (
        visibleGrouped.map(({ cat, items }) => {
          const Icon = ICON_MAP[cat.icon] || Globe;
          return (
            <section key={cat.id}>
              <div className="mb-3 flex items-center gap-2.5">
                <div className={`flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br ${cat.color} text-white shadow-md`}>
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="text-base font-bold sm:text-lg">{cat.title}</h2>
                <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">{items.length}</span>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((svc) => (
                  <ServiceCard key={svc.id} svc={svc} isFav={favs.includes(svc.url)} onToggleFav={() => toggleFav(svc.url)} />
                ))}
              </div>
            </section>
          );
        })
      )}

      <div className="rounded-xl border border-border bg-muted/30 p-4 text-xs text-muted-foreground">
        <strong>নোট:</strong> সকল লিংক বাংলাদেশ সরকারের অফিসিয়াল ওয়েবসাইটে নিয়ে যাবে। সুপার এডমিন প্যানেল থেকে যেকোনো সেবা/লিংক যোগ বা সম্পাদনা করা যাবে।
      </div>
    </div>
  );
}

function CatTab({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
        active ? "bg-primary text-primary-foreground shadow" : "text-muted-foreground hover:bg-background hover:text-foreground"
      }`}
    >
      {label}
    </button>
  );
}

function ServiceCard({ svc, category, isFav, onToggleFav }: {
  svc: Service; category?: string; isFav: boolean; onToggleFav: () => void;
}) {
  return (
    <div className="group relative flex items-start gap-2 rounded-xl border border-border bg-card p-3 shadow-sm transition hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md">
      <a href={svc.url} target="_blank" rel="noopener noreferrer" className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <h3 className="truncate text-sm font-semibold leading-tight group-hover:text-primary">{svc.name}</h3>
          <ExternalLink className="h-3 w-3 shrink-0 text-muted-foreground" />
        </div>
        <p className="mt-0.5 line-clamp-2 text-[11px] text-muted-foreground">{svc.description}</p>
        {category && <p className="mt-1 text-[10px] font-medium text-primary/70">{category}</p>}
      </a>
      <button
        onClick={onToggleFav}
        className="shrink-0 rounded-md p-1.5 text-muted-foreground hover:bg-muted"
        title={isFav ? "বুকমার্ক সরান" : "বুকমার্ক করুন"}
        aria-label={isFav ? "Remove bookmark" : "Add bookmark"}
      >
        <Star className={`h-4 w-4 ${isFav ? "fill-amber-400 text-amber-400" : ""}`} />
      </button>
    </div>
  );
}
