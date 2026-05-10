import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Search, Star, ExternalLink, Globe, IdCard, BabyIcon, Plane, Landmark,
  Receipt, ShieldCheck, GraduationCap, HeartPulse, Zap, Briefcase,
  Building2, Scale, Sprout, Truck, Phone, X, HandHeart, Loader2,
  Sparkles, LayoutGrid, ArrowUpRight,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/services")({
  head: () => ({
    meta: [
      { title: "সরকারি সেবা হাব — A থেকে Z | UDC Management" },
      { name: "description", content: "বাংলাদেশের সকল সরকারি সেবা — NID, জন্ম নিবন্ধন, পাসপোর্ট, ভূমি, কর, পুলিশ, শিক্ষা, স্বাস্থ্য, ইউটিলিটি বিল — গ্লাসি আধুনিক ইন্টারফেসে এক ক্লিকে অ্যাক্সেস।" },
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

  const searchHits = useMemo(() => {
    if (!q) return [];
    return services
      .filter((s) => [s.name, s.description || "", s.category_title, ...(s.tags || [])].join(" ").toLowerCase().includes(q))
      .slice(0, 12);
  }, [q, services]);

  const visible = useMemo(() => {
    let list = services;
    if (activeCat !== "all") list = list.filter((s) => s.category_id === activeCat);
    if (q) list = list.filter((s) =>
      [s.name, s.description || "", s.category_title, ...(s.tags || [])].join(" ").toLowerCase().includes(q),
    );
    return list;
  }, [services, activeCat, q]);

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
    <div className="relative space-y-6">
      {/* Ambient background blobs */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-40 -right-40 h-96 w-96 rounded-full bg-primary/20 blur-[120px]" />
        <div className="absolute top-1/3 -left-40 h-96 w-96 rounded-full bg-accent/20 blur-[120px]" />
        <div className="absolute bottom-0 right-1/4 h-80 w-80 rounded-full bg-secondary/30 blur-[120px]" />
      </div>

      {/* Glassy hero */}
      <div className="relative overflow-hidden rounded-3xl border border-white/20 bg-gradient-to-br from-primary/20 via-background/40 to-accent/20 p-6 shadow-xl backdrop-blur-2xl sm:p-8">
        <div className="pointer-events-none absolute -right-20 -top-20 h-60 w-60 rounded-full bg-primary/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 -left-20 h-60 w-60 rounded-full bg-accent/30 blur-3xl" />
        <div className="relative">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-white/10 px-3 py-1 text-xs font-semibold backdrop-blur-md">
            <Sparkles className="h-3.5 w-3.5 text-amber-400" /> বাংলাদেশ সরকারি সেবা হাব
          </div>
          <h1 className="mt-3 bg-gradient-to-br from-foreground to-foreground/60 bg-clip-text text-2xl font-bold tracking-tight text-transparent sm:text-4xl">
            সকল সরকারি সেবা — এক ক্লিকে
          </h1>
          <p className="mt-1.5 max-w-2xl text-xs text-muted-foreground sm:text-sm">
            NID, পাসপোর্ট, ভূমি, কর, পুলিশ, শিক্ষা ও স্বাস্থ্য — অফিসিয়াল লিংক দ্রুত খুঁজুন ও বুকমার্ক করুন।
          </p>

          {/* Stats pills */}
          <div className="mt-4 flex flex-wrap gap-2">
            <StatPill icon={<LayoutGrid className="h-3 w-3" />} label="ক্যাটাগরি" value={categories.length} />
            <StatPill icon={<Globe className="h-3 w-3" />} label="সেবা" value={services.length} />
            <StatPill icon={<Star className="h-3 w-3 fill-amber-400 text-amber-400" />} label="বুকমার্ক" value={favs.length} />
          </div>
        </div>
      </div>

      {/* Glassy search */}
      <div className="relative" ref={searchRef}>
        <div className="relative overflow-hidden rounded-2xl border border-white/20 bg-card/40 shadow-lg backdrop-blur-xl">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setShowDropdown(true); }}
            onFocus={() => setShowDropdown(true)}
            placeholder="খুঁজুন: NID, পাসপোর্ট, খতিয়ান, বিদ্যুৎ বিল…"
            className="h-12 w-full bg-transparent pl-11 pr-11 text-sm outline-none placeholder:text-muted-foreground/70"
          />
          {search && (
            <button onClick={() => { setSearch(""); setShowDropdown(false); }} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-muted-foreground hover:bg-muted">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        {showDropdown && q && (
          <div className="absolute left-0 right-0 top-full z-30 mt-2 max-h-96 animate-fade-in overflow-auto rounded-2xl border border-white/20 bg-popover/90 shadow-2xl backdrop-blur-2xl">
            {searchHits.length === 0 ? (
              <div className="p-6 text-center text-xs text-muted-foreground">কোনো ফলাফল নেই</div>
            ) : (
              searchHits.map((s) => (
                <a
                  key={s.id}
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-start gap-3 border-b border-border/30 p-3 last:border-0 hover:bg-muted/60"
                >
                  <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br ${s.category_color} text-white shadow`}>
                    {(() => { const I = ICON_MAP[s.category_icon] || Globe; return <I className="h-4 w-4" />; })()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="truncate text-sm font-semibold">{s.name}</div>
                    <div className="truncate text-[11px] text-muted-foreground">{s.description}</div>
                    <div className="mt-0.5 text-[10px] font-medium text-primary/80">{s.category_title}</div>
                  </div>
                  <ArrowUpRight className="mt-1 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                </a>
              ))
            )}
          </div>
        )}
      </div>

      {/* Glassy category chips — horizontal scroll on mobile */}
      {categories.length > 0 && (
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <ChipTab active={activeCat === "all"} onClick={() => setActiveCat("all")}>
            <LayoutGrid className="h-3.5 w-3.5" />
            <span>সব</span>
            <span className="rounded-md bg-foreground/10 px-1.5 py-0.5 text-[10px]">{services.length}</span>
          </ChipTab>
          {categories.map((c) => {
            const Icon = ICON_MAP[c.icon] || Globe;
            const active = activeCat === c.id;
            return (
              <ChipTab key={c.id} active={active} onClick={() => setActiveCat(c.id)} gradient={active ? c.color : undefined}>
                <Icon className="h-3.5 w-3.5" />
                <span>{c.title}</span>
                <span className="rounded-md bg-foreground/10 px-1.5 py-0.5 text-[10px]">{c.count}</span>
              </ChipTab>
            );
          })}
        </div>
      )}

      {loading && (
        <div className="flex items-center gap-2 rounded-2xl border border-white/20 bg-card/40 p-4 text-sm text-muted-foreground backdrop-blur-xl">
          <Loader2 className="h-4 w-4 animate-spin" /> লোড হচ্ছে…
        </div>
      )}

      {/* Favorites */}
      {favServices.length > 0 && !q && activeCat === "all" && (
        <section>
          <SectionHeader icon={<Star className="h-5 w-5 fill-amber-400 text-amber-400" />} title="আপনার বুকমার্ক" count={favServices.length} gradient="from-amber-400 to-orange-500" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {favServices.map((svc) => (
              <ServiceCard key={svc.id} svc={svc} isFav onToggleFav={() => toggleFav(svc.url)} showCategory />
            ))}
          </div>
        </section>
      )}

      {/* Grouped results */}
      {!loading && visibleGrouped.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-white/20 bg-card/30 p-12 text-center backdrop-blur-xl">
          <Search className="mx-auto mb-3 h-10 w-10 text-muted-foreground/40" />
          <p className="text-sm text-muted-foreground">কোনো সেবা পাওয়া যায়নি।</p>
        </div>
      ) : (
        visibleGrouped.map(({ cat, items }) => {
          const Icon = ICON_MAP[cat.icon] || Globe;
          return (
            <section key={cat.id} className="animate-fade-in">
              <SectionHeader icon={<Icon className="h-5 w-5" />} title={cat.title} count={items.length} gradient={cat.color} />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((svc) => (
                  <ServiceCard key={svc.id} svc={svc} isFav={favs.includes(svc.url)} onToggleFav={() => toggleFav(svc.url)} />
                ))}
              </div>
            </section>
          );
        })
      )}

      <div className="rounded-2xl border border-white/20 bg-card/40 p-4 text-xs text-muted-foreground backdrop-blur-xl">
        <strong className="text-foreground">নোট:</strong> সকল লিংক বাংলাদেশ সরকারের অফিসিয়াল ওয়েবসাইটে নিয়ে যাবে। সুপার এডমিন প্যানেল থেকে যেকোনো সেবা/লিংক যোগ বা সম্পাদনা করা যাবে।
      </div>
    </div>
  );
}

function StatPill({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <div className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium backdrop-blur-md">
      {icon}
      <span className="text-muted-foreground">{label}:</span>
      <span className="font-bold">{value}</span>
    </div>
  );
}

function ChipTab({ active, onClick, children, gradient }: { active: boolean; onClick: () => void; children: React.ReactNode; gradient?: string }) {
  return (
    <button
      onClick={onClick}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold backdrop-blur-md transition-all ${
        active
          ? gradient
            ? `border-white/30 bg-gradient-to-r ${gradient} text-white shadow-lg`
            : "border-primary/30 bg-primary text-primary-foreground shadow-lg"
          : "border-white/20 bg-card/40 text-foreground/70 hover:bg-card/70 hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}

function SectionHeader({ icon, title, count, gradient }: { icon: React.ReactNode; title: string; count: number; gradient: string }) {
  return (
    <div className="mb-3 flex items-center gap-3">
      <div className={`flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br ${gradient} text-white shadow-lg ring-1 ring-white/20`}>
        {icon}
      </div>
      <div className="flex-1">
        <h2 className="text-base font-bold tracking-tight sm:text-lg">{title}</h2>
      </div>
      <span className="rounded-full border border-white/20 bg-card/40 px-2.5 py-0.5 text-[11px] font-bold text-muted-foreground backdrop-blur-md">
        {count}
      </span>
    </div>
  );
}

function ServiceCard({ svc, isFav, onToggleFav, showCategory }: {
  svc: Service; isFav: boolean; onToggleFav: () => void; showCategory?: boolean;
}) {
  const Icon = ICON_MAP[svc.category_icon] || Globe;
  return (
    <div className="group relative overflow-hidden rounded-2xl border border-white/20 bg-card/50 p-3.5 shadow-md backdrop-blur-xl transition-all hover:-translate-y-1 hover:border-primary/40 hover:shadow-xl hover:shadow-primary/10">
      {/* Hover gradient sheen */}
      <div className={`pointer-events-none absolute inset-0 -z-0 bg-gradient-to-br ${svc.category_color} opacity-0 transition-opacity duration-300 group-hover:opacity-[0.08]`} />

      <div className="relative flex items-start gap-3">
        <a href={svc.url} target="_blank" rel="noopener noreferrer" className="flex flex-1 min-w-0 items-start gap-3">
          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${svc.category_color} text-white shadow-md ring-1 ring-white/20 transition-transform group-hover:scale-110`}>
            <Icon className="h-5 w-5" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <h3 className="truncate text-sm font-semibold leading-tight group-hover:text-primary">{svc.name}</h3>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" />
            </div>
            {svc.description && (
              <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">{svc.description}</p>
            )}
            {showCategory && (
              <p className="mt-1.5 inline-block rounded-md bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary/80">
                {svc.category_title}
              </p>
            )}
          </div>
        </a>
        <button
          onClick={onToggleFav}
          className={`shrink-0 rounded-lg p-1.5 transition-all ${
            isFav ? "bg-amber-400/15 text-amber-500" : "text-muted-foreground/50 hover:bg-muted hover:text-amber-500"
          }`}
          title={isFav ? "বুকমার্ক সরান" : "বুকমার্ক করুন"}
          aria-label={isFav ? "Remove bookmark" : "Add bookmark"}
        >
          <Star className={`h-4 w-4 ${isFav ? "fill-amber-400" : ""}`} />
        </button>
      </div>
    </div>
  );
}
