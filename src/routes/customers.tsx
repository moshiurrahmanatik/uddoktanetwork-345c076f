import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { usePersistentState } from "@/hooks/use-persistent-state";
import {
  Search, Phone, User, Plus, Users, ChevronRight, UserPlus, Loader2, ScanLine,
  AlertTriangle, ArrowRight, Pencil, Printer, Power, PowerOff, IdCard, ExternalLink,
  Save, X, RotateCcw, MessageCircle, MessageSquare, Crown, Sparkles, TrendingUp,
  Wallet, CircleDollarSign, LayoutGrid, List as ListIcon, ArrowUpDown, Download,
  MapPin, Calendar,
} from "lucide-react";
import { NidScanner, type NidScanResult } from "@/components/nid/NidScanner";
import { supabase } from "@/integrations/supabase/client";
import { AccountGuard } from "@/components/AccountGuard";
import { useAuth } from "@/hooks/use-auth";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { toast } from "sonner";
import { bn, bnTk, type Application } from "@/lib/applications";
import { normalizeText } from "@/lib/fuzzy-match";
import { digitsOnly, shortNumId, toBnDigits, formatBnDate } from "@/lib/utils";
import { orgStore, NIKOSH_FONT_CSS, PRINT_FONT_FAMILY } from "@/lib/org-store";

export const Route = createFileRoute("/customers")({
  head: () => ({
    meta: [
      { title: "গ্রাহক CRM — উদ্যোক্তা নেটওয়ার্ক" },
      { name: "description", content: "নাম/মোবাইল দিয়ে দ্রুত গ্রাহক খুঁজে নিন এবং তাদের সেবা-হিস্ট্রি দেখুন।" },
      { property: "og:title", content: "গ্রাহক CRM — উদ্যোক্তা নেটওয়ার্ক" },
      { property: "og:description", content: "গ্রাহক খুঁজুন ও সেবা-হিস্ট্রি দেখুন।" },
      { property: "og:url", content: "https://uddoktanetwork.com/customers" },
    ],
    links: [{ rel: "canonical", href: "https://uddoktanetwork.com/customers" }],
  }),
  component: () => <AccountGuard allow="udyokta"><CustomersPage /></AccountGuard>,
});

type CustomerRow = {
  id: string;
  name: string;
  phone: string | null;
  nid: string | null;
  birth_reg: string | null;
  area: string | null;
  father_name: string | null;
  notes: string | null;
  active?: boolean;
  created_at?: string;
};

type Aggregate = {
  count: number;
  totalFee: number;
  totalDue: number;
  lastDate: string;
};

type Segment = "all" | "vip" | "new" | "due" | "inactive";
type SortMode = "recent" | "name" | "services" | "due";
type ViewMode = "grid" | "list";

const AVATAR_PALETTE = [
  "from-rose-500 to-pink-600",
  "from-amber-500 to-orange-600",
  "from-emerald-500 to-teal-600",
  "from-sky-500 to-blue-600",
  "from-violet-500 to-fuchsia-600",
  "from-lime-500 to-green-600",
  "from-cyan-500 to-blue-500",
  "from-indigo-500 to-purple-600",
];

function avatarGradient(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  return AVATAR_PALETTE[Math.abs(h) % AVATAR_PALETTE.length];
}

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0].slice(0, 1);
  return parts[0].slice(0, 1) + parts[parts.length - 1].slice(0, 1);
}

function daysSince(iso?: string) {
  if (!iso) return Infinity;
  return (Date.now() - new Date(iso).getTime()) / 86400000;
}

export function CustomersPage({ embedded = false }: { embedded?: boolean } = {}) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [apps, setApps] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = usePersistentState<string>("customers.query", "");
  const [searchMode, setSearchMode] = usePersistentState<"all" | "name" | "phone" | "nid" | "birth">("customers.searchMode", "all");
  const [areaFilter, setAreaFilter] = usePersistentState<string>("customers.areaFilter", "all");
  const [segment, setSegment] = usePersistentState<Segment>("customers.segment", "all");
  const [sortMode, setSortMode] = usePersistentState<SortMode>("customers.sort", "recent");
  const [viewMode, setViewMode] = usePersistentState<ViewMode>("customers.view", "grid");
  const [openNew, setOpenNew] = useState(false);
  const [selected, setSelected] = useState<CustomerRow | null>(null);

  const load = async () => {
    if (!user) return;
    setLoading(true);
    const [{ data: cd, error: ce }, { data: ad }] = await Promise.all([
      supabase.from("customers").select("*").eq("user_id", user.id).order("created_at", { ascending: false }),
      supabase.from("applications").select("*").eq("user_id", user.id).order("created_at", { ascending: false }),
    ]);
    if (ce) toast.error(ce.message);
    setCustomers((cd ?? []) as CustomerRow[]);
    setApps((ad ?? []) as Application[]);
    setLoading(false);
  };

  useEffect(() => { load(); }, [user]);

  const aggregates = useMemo(() => {
    const map = new Map<string, Aggregate>();
    for (const c of customers) {
      const ph = (c.phone || "").replace(/\D/g, "");
      const nd = (c.nid || "").replace(/\D/g, "");
      const matched = apps.filter((a) => {
        if (a.customer_id) return a.customer_id === c.id;
        const aph = (a.applicant_phone || "").replace(/\D/g, "");
        const and = (a.applicant_nid || "").replace(/\D/g, "");
        if (ph && aph && aph === ph) return true;
        if (nd && and && and === nd) return true;
        if (!ph && !nd) return normalizeText(a.applicant_name) === normalizeText(c.name);
        return false;
      });
      let fee = 0, due = 0, last = "";
      for (const a of matched) {
        fee += Number(a.customer_fee || 0);
        if (!a.paid) due += Number(a.customer_fee || 0);
        if (!last || a.created_at > last) last = a.created_at;
      }
      map.set(c.id, { count: matched.length, totalFee: fee, totalDue: due, lastDate: last });
    }
    return map;
  }, [customers, apps]);

  const kpis = useMemo(() => {
    let totalDue = 0, totalRevenue = 0, active = 0;
    for (const c of customers) {
      const a = aggregates.get(c.id);
      if (a) { totalDue += a.totalDue; totalRevenue += a.totalFee; }
      if (c.active !== false) active++;
    }
    return { totalDue, totalRevenue, active, total: customers.length };
  }, [customers, aggregates]);

  const areas = useMemo(() => {
    const set = new Set<string>();
    for (const c of customers) {
      const a = (c.area || "").trim();
      if (a) set.add(a);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "bn"));
  }, [customers]);

  const segmentCounts = useMemo(() => {
    const c: Record<Segment, number> = { all: customers.length, vip: 0, new: 0, due: 0, inactive: 0 };
    for (const cust of customers) {
      const a = aggregates.get(cust.id);
      if ((a?.count ?? 0) >= 5) c.vip++;
      if (daysSince(cust.created_at) <= 7) c.new++;
      if ((a?.totalDue ?? 0) > 0) c.due++;
      if (cust.active === false) c.inactive++;
    }
    return c;
  }, [customers, aggregates]);

  const filtered = useMemo(() => {
    const q = normalizeText(query);
    const qDigits = digitsOnly(query);
    const list = customers.filter((c) => {
      const agg = aggregates.get(c.id);
      if (segment === "vip" && (agg?.count ?? 0) < 5) return false;
      if (segment === "new" && daysSince(c.created_at) > 7) return false;
      if (segment === "due" && (agg?.totalDue ?? 0) <= 0) return false;
      if (segment === "inactive" && c.active !== false) return false;

      if (areaFilter !== "all") {
        const ca = (c.area || "").trim();
        if (areaFilter === "__none__") { if (ca) return false; }
        else if (ca !== areaFilter) return false;
      }

      if (!q && !qDigits) return true;
      const phone = digitsOnly(c.phone || "");
      const nid = digitsOnly(c.nid || "");
      const birth = digitsOnly(c.birth_reg || "");
      const name = normalizeText(c.name);
      switch (searchMode) {
        case "name": return q ? name.includes(q) : false;
        case "phone": return qDigits ? phone.includes(qDigits) : false;
        case "nid": return qDigits ? nid.includes(qDigits) : false;
        case "birth": return qDigits ? birth.includes(qDigits) : false;
        default:
          if (qDigits && (phone.includes(qDigits) || nid.includes(qDigits) || birth.includes(qDigits))) return true;
          if (q && name.includes(q)) return true;
          return false;
      }
    });

    const sorted = [...list].sort((a, b) => {
      const aa = aggregates.get(a.id);
      const bb = aggregates.get(b.id);
      switch (sortMode) {
        case "name": return a.name.localeCompare(b.name, "bn");
        case "services": return (bb?.count ?? 0) - (aa?.count ?? 0);
        case "due": return (bb?.totalDue ?? 0) - (aa?.totalDue ?? 0);
        default: return (b.created_at || "").localeCompare(a.created_at || "");
      }
    });
    return sorted;
  }, [customers, aggregates, query, searchMode, areaFilter, segment, sortMode]);

  const noMatch = !loading && (query.trim().length > 0 || segment !== "all" || areaFilter !== "all") && filtered.length === 0;

  const exportCSV = () => {
    if (!filtered.length) return toast.error("এক্সপোর্ট করার মতো কিছু নেই");
    const header = ["নাম", "পিতা/স্বামী", "মোবাইল", "NID", "জন্ম নিবন্ধন", "এলাকা", "সেবা সংখ্যা", "মোট আয়", "বকেয়া"];
    const rows = filtered.map((c) => {
      const a = aggregates.get(c.id);
      return [c.name, c.father_name || "", c.phone || "", c.nid || "", c.birth_reg || "", c.area || "",
        a?.count ?? 0, a?.totalFee ?? 0, a?.totalDue ?? 0];
    });
    const csv = [header, ...rows].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `customers-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`${bn(filtered.length)} জন গ্রাহক এক্সপোর্ট হয়েছে`);
  };

  return (
    <div className={embedded ? "space-y-5" : "container max-w-6xl py-4 sm:py-6 space-y-5"}>
      {/* Hero */}
      <section className={embedded ? "space-y-4" : "relative overflow-hidden rounded-3xl border bg-gradient-to-br from-primary/15 via-fuchsia-500/10 to-sky-500/10 p-5 sm:p-6"}>
        {!embedded && <><div aria-hidden className="absolute -top-16 -right-16 h-56 w-56 rounded-full bg-primary/20 blur-3xl" />
        <div aria-hidden className="absolute -bottom-20 -left-10 h-56 w-56 rounded-full bg-fuchsia-500/15 blur-3xl" /></>}
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className={embedded ? "hidden" : ""}>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-background/60 px-3 py-1 text-[11px] font-medium text-primary backdrop-blur">
              <Sparkles className="h-3 w-3" /> গ্রাহক সম্পর্ক ব্যবস্থাপনা
            </div>
            <h1 className="mt-2 text-2xl font-bold sm:text-3xl">গ্রাহকদের সাথে দৃঢ় সম্পর্ক গড়ুন</h1>
            <p className="mt-1 text-sm text-muted-foreground">সার্চ, সেগমেন্ট, দ্রুত যোগাযোগ — সব এক জায়গায়।</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={exportCSV} className="gap-1.5">
              <Download className="h-4 w-4" /> এক্সপোর্ট
            </Button>
            <Button size="sm" onClick={() => setOpenNew(true)} className="gap-1.5 shadow-lg shadow-primary/25">
              <UserPlus className="h-4 w-4" /> নতুন গ্রাহক
            </Button>
          </div>
        </div>

        <div className="relative mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <Kpi icon={<Users className="h-4 w-4" />} tone="primary" label="মোট গ্রাহক" value={bn(kpis.total)} />
          <Kpi icon={<TrendingUp className="h-4 w-4" />} tone="emerald" label="সক্রিয়" value={bn(kpis.active)} />
          <Kpi icon={<CircleDollarSign className="h-4 w-4" />} tone="sky" label="মোট আয়" value={bnTk(kpis.totalRevenue)} />
          <Kpi icon={<Wallet className="h-4 w-4" />} tone="rose" label="বকেয়া" value={bnTk(kpis.totalDue)} highlight={kpis.totalDue > 0} />
        </div>
      </section>

      {/* Segments */}
      <div className="flex flex-wrap gap-2">
        {([
          { id: "all", label: "সব", icon: <Users className="h-3.5 w-3.5" /> },
          { id: "vip", label: "VIP", icon: <Crown className="h-3.5 w-3.5" /> },
          { id: "new", label: "নতুন", icon: <Sparkles className="h-3.5 w-3.5" /> },
          { id: "due", label: "বকেয়া", icon: <Wallet className="h-3.5 w-3.5" /> },
          { id: "inactive", label: "নিষ্ক্রিয়", icon: <PowerOff className="h-3.5 w-3.5" /> },
        ] as const).map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setSegment(s.id)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
              segment === s.id
                ? "border-primary bg-primary text-primary-foreground shadow-md shadow-primary/20"
                : "border-border bg-card hover:border-primary/40 hover:bg-primary/5"
            }`}
          >
            {s.icon} {s.label}
            <span className={`ml-1 rounded-full px-1.5 text-[10px] ${segment === s.id ? "bg-primary-foreground/20" : "bg-muted"}`}>
              {bn(segmentCounts[s.id])}
            </span>
          </button>
        ))}
      </div>

      {/* Toolbar */}
      <div className="space-y-2.5 rounded-2xl border bg-card/50 p-3 backdrop-blur">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                searchMode === "name" ? "নাম দিয়ে খুঁজুন…" :
                searchMode === "phone" ? "মোবাইল দিয়ে খুঁজুন…" :
                searchMode === "nid" ? "NID দিয়ে খুঁজুন…" :
                searchMode === "birth" ? "জন্ম নিবন্ধন দিয়ে খুঁজুন…" :
                "নাম / মোবাইল / NID / জন্ম নিবন্ধন…"
              }
              className="h-11 rounded-xl border-border/60 pl-10"
              inputMode={searchMode === "name" || searchMode === "all" ? "search" : "numeric"}
            />
          </div>
          <div className="relative">
            <ArrowUpDown className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <select
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              className="h-11 rounded-xl border border-border/60 bg-background pl-8 pr-3 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-primary/40"
            >
              <option value="recent">সাম্প্রতিক</option>
              <option value="name">নাম অনুসারে</option>
              <option value="services">সেবা বেশি</option>
              <option value="due">বকেয়া বেশি</option>
            </select>
          </div>
          <div className="inline-flex rounded-xl border border-border/60 bg-background p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={`inline-flex h-10 items-center gap-1 rounded-lg px-2.5 text-xs ${viewMode === "grid" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
              aria-label="গ্রিড ভিউ"
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`inline-flex h-10 items-center gap-1 rounded-lg px-2.5 text-xs ${viewMode === "list" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
              aria-label="লিস্ট ভিউ"
            >
              <ListIcon className="h-4 w-4" />
            </button>
          </div>
          {(query || searchMode !== "all" || areaFilter !== "all" || segment !== "all") && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setQuery(""); setSearchMode("all"); setAreaFilter("all"); setSegment("all");
                toast.success("ফিল্টার রিসেট");
              }}
              className="h-11 gap-1"
            >
              <RotateCcw className="h-4 w-4" /> রিসেট
            </Button>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {([
            { id: "all", label: "সব" },
            { id: "name", label: "নাম" },
            { id: "phone", label: "মোবাইল" },
            { id: "nid", label: "NID" },
            { id: "birth", label: "জন্ম নিবন্ধন" },
          ] as const).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setSearchMode(m.id)}
              className={`rounded-full border px-3 py-1 text-[11px] transition ${
                searchMode === m.id
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border bg-muted/40 hover:border-primary/40"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {(areas.length > 0 || areaFilter !== "all") && (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
              <MapPin className="h-3 w-3" /> এলাকা:
            </span>
            <button
              type="button"
              onClick={() => setAreaFilter("all")}
              className={`rounded-full border px-2.5 py-0.5 text-[11px] transition ${
                areaFilter === "all"
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border bg-muted/40 hover:border-primary/40"
              }`}
            >সব</button>
            {areas.map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => setAreaFilter(a)}
                className={`rounded-full border px-2.5 py-0.5 text-[11px] transition ${
                  areaFilter === a
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-muted/40 hover:border-primary/40"
                }`}
              >{a}</button>
            ))}
            <button
              type="button"
              onClick={() => setAreaFilter("__none__")}
              className={`rounded-full border px-2.5 py-0.5 text-[11px] transition ${
                areaFilter === "__none__"
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-dashed border-border bg-muted/30 hover:border-primary/40"
              }`}
            >এলাকা নেই</button>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span><b className="text-foreground">{bn(filtered.length)}</b> জন গ্রাহক দেখানো হচ্ছে</span>
        {loading && <span className="inline-flex items-center gap-1"><Loader2 className="h-3 w-3 animate-spin" /> লোড হচ্ছে…</span>}
      </div>

      {noMatch && (
        <div className="rounded-2xl border-2 border-dashed border-primary/40 bg-primary/5 p-5 text-center">
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
            <Search className="h-6 w-6 text-primary" />
          </div>
          <p className="text-sm">"{query}" বা এই ফিল্টারে কোনো গ্রাহক পাওয়া যায়নি।</p>
          <Button size="sm" onClick={() => setOpenNew(true)} className="mt-3 gap-1">
            <UserPlus className="h-4 w-4" /> {query ? `"${query}" নামে নতুন যোগ করুন` : "নতুন গ্রাহক যোগ করুন"}
          </Button>
        </div>
      )}

      {!loading && filtered.length === 0 && !noMatch ? (
        <div className="rounded-2xl border-2 border-dashed p-10 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-primary/10">
            <Users className="h-7 w-7 text-primary" />
          </div>
          <p className="text-sm text-muted-foreground">এখনো কোনো গ্রাহক যোগ করা হয়নি।</p>
          <Button size="sm" onClick={() => setOpenNew(true)} className="mt-3 gap-1">
            <UserPlus className="h-4 w-4" /> প্রথম গ্রাহক যোগ করুন
          </Button>
        </div>
      ) : (
        <div className={viewMode === "grid" ? "grid gap-3 sm:grid-cols-2 lg:grid-cols-3" : "space-y-2"}>
          {filtered.map((c) => {
            const agg = aggregates.get(c.id) ?? { count: 0, totalFee: 0, totalDue: 0, lastDate: "" };
            const isVip = agg.count >= 5;
            const isNew = daysSince(c.created_at) <= 7;
            const inactive = c.active === false;
            return (
              <CustomerCard
                key={c.id}
                customer={c}
                aggregate={agg}
                isVip={isVip}
                isNew={isNew}
                inactive={inactive}
                viewMode={viewMode}
                onOpen={() => setSelected(c)}
              />
            );
          })}
        </div>
      )}

      <NewCustomerDialog
        open={openNew}
        onOpenChange={setOpenNew}
        prefillName={noMatch ? query : ""}
        existing={customers}
        onCreated={(c) => {
          setOpenNew(false);
          load();
          navigate({ to: "/customer/$customerId", params: { customerId: c.id } });
        }}
        onPickExisting={(c) => {
          setOpenNew(false);
          navigate({ to: "/customer/$customerId", params: { customerId: c.id } });
        }}
      />

      <CustomerDetailModal
        customer={selected}
        servicesCount={selected ? (aggregates.get(selected.id)?.count ?? 0) : 0}
        totalDue={selected ? (aggregates.get(selected.id)?.totalDue ?? 0) : 0}
        onClose={() => setSelected(null)}
        onChanged={() => { load(); }}
        onOpenFull={(id) => { setSelected(null); navigate({ to: "/customer/$customerId", params: { customerId: id } }); }}
      />
    </div>
  );
}

function Kpi({ icon, label, value, tone, highlight }: {
  icon: React.ReactNode; label: string; value: string;
  tone: "primary" | "emerald" | "sky" | "rose"; highlight?: boolean;
}) {
  const tones: Record<string, string> = {
    primary: "from-primary/20 to-primary/5 text-primary",
    emerald: "from-emerald-500/20 to-emerald-500/5 text-emerald-600 dark:text-emerald-400",
    sky: "from-sky-500/20 to-sky-500/5 text-sky-600 dark:text-sky-400",
    rose: "from-rose-500/20 to-rose-500/5 text-rose-600 dark:text-rose-400",
  };
  return (
    <div className={`rounded-2xl border bg-gradient-to-br ${tones[tone]} p-3 backdrop-blur ${highlight ? "ring-2 ring-rose-500/30" : ""}`}>
      <div className="flex items-center gap-1.5 text-[10.5px] font-medium uppercase tracking-wide opacity-80">
        {icon} {label}
      </div>
      <div className="mt-1 text-lg font-bold text-foreground sm:text-xl">{value}</div>
    </div>
  );
}

function CustomerCard({ customer, aggregate, isVip, isNew, inactive, viewMode, onOpen }: {
  customer: CustomerRow;
  aggregate: Aggregate;
  isVip: boolean;
  isNew: boolean;
  inactive: boolean;
  viewMode: ViewMode;
  onOpen: () => void;
}) {
  const phone = customer.phone ? digitsOnly(customer.phone) : "";
  const waPhone = phone ? (phone.startsWith("880") ? phone : phone.startsWith("0") ? `88${phone}` : phone) : "";
  const gradient = avatarGradient(customer.id);
  const initials = getInitials(customer.name);
  const shortId = toBnDigits(shortNumId(customer.id));
  const stop = (e: React.MouseEvent) => e.stopPropagation();
  const compact = viewMode === "list";

  return (
    <div
      onClick={onOpen}
      className={`group relative cursor-pointer overflow-hidden rounded-2xl border bg-card p-3.5 transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg hover:shadow-primary/10 ${inactive ? "opacity-60" : ""}`}
    >
      <div className="absolute right-3 top-3 flex flex-wrap gap-1">
        {isVip && (
          <span className="inline-flex items-center gap-0.5 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white shadow">
            <Crown className="h-2.5 w-2.5" /> VIP
          </span>
        )}
        {isNew && !isVip && (
          <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
            <Sparkles className="h-2.5 w-2.5" /> নতুন
          </span>
        )}
      </div>

      <div className={compact ? "flex items-center gap-3" : "flex items-start gap-3"}>
        <div className={`shrink-0 rounded-2xl bg-gradient-to-br ${gradient} flex items-center justify-center font-bold text-white shadow-md ${compact ? "h-11 w-11 text-sm" : "h-14 w-14 text-lg"}`}>
          {initials.toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="text-[9px] font-mono text-muted-foreground">#{shortId}</span>
            {inactive && <Badge variant="secondary" className="h-4 px-1.5 text-[9px]">নিষ্ক্রিয়</Badge>}
          </div>
          <h3 className="truncate text-sm font-semibold sm:text-[15px]">{customer.name}</h3>
          {customer.father_name && !compact && (
            <p className="truncate text-[11px] text-muted-foreground">পিতা: {customer.father_name}</p>
          )}
          {customer.area && (
            <p className="mt-0.5 inline-flex items-center gap-1 text-[10.5px] text-muted-foreground">
              <MapPin className="h-3 w-3" /> {customer.area}
            </p>
          )}
        </div>
      </div>

      {!compact && (
        <>
          <div className="mt-3 grid grid-cols-3 gap-1.5 text-center">
            <div className="rounded-lg bg-muted/50 py-1.5">
              <div className="text-[9.5px] uppercase text-muted-foreground">সেবা</div>
              <div className="text-sm font-bold">{bn(aggregate.count)}</div>
            </div>
            <div className="rounded-lg bg-emerald-500/10 py-1.5 text-emerald-700 dark:text-emerald-400">
              <div className="text-[9.5px] uppercase opacity-80">আয়</div>
              <div className="text-[13px] font-bold">{bnTk(aggregate.totalFee)}</div>
            </div>
            <div className={`rounded-lg py-1.5 ${aggregate.totalDue > 0 ? "bg-rose-500/10 text-rose-700 dark:text-rose-400" : "bg-muted/50 text-muted-foreground"}`}>
              <div className="text-[9.5px] uppercase opacity-80">বকেয়া</div>
              <div className="text-[13px] font-bold">{aggregate.totalDue > 0 ? bnTk(aggregate.totalDue) : "—"}</div>
            </div>
          </div>
          {aggregate.lastDate && (
            <p className="mt-2 inline-flex items-center gap-1 text-[10.5px] text-muted-foreground">
              <Calendar className="h-3 w-3" /> শেষ সেবা: {formatBnDate(aggregate.lastDate)}
            </p>
          )}
        </>
      )}

      <div className="mt-3 flex items-center gap-1.5" onClick={stop}>
        {phone ? (
          <>
            <a href={`tel:${phone}`} className="inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-lg bg-primary/10 text-xs font-medium text-primary transition hover:bg-primary hover:text-primary-foreground">
              <Phone className="h-3.5 w-3.5" /> কল
            </a>
            <a href={`https://wa.me/${waPhone}`} target="_blank" rel="noreferrer" className="inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-lg bg-emerald-500/10 text-xs font-medium text-emerald-600 transition hover:bg-emerald-500 hover:text-white dark:text-emerald-400">
              <MessageCircle className="h-3.5 w-3.5" /> WA
            </a>
            <a href={`sms:${phone}`} className="inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-lg bg-sky-500/10 text-xs font-medium text-sky-600 transition hover:bg-sky-500 hover:text-white dark:text-sky-400">
              <MessageSquare className="h-3.5 w-3.5" /> SMS
            </a>
          </>
        ) : (
          <span className="flex-1 text-center text-[11px] text-muted-foreground">ফোন নম্বর নেই</span>
        )}
        <button type="button" onClick={(e) => { e.stopPropagation(); onOpen(); }} className="inline-flex h-8 items-center justify-center gap-0.5 rounded-lg border px-2 text-xs font-medium hover:border-primary hover:text-primary">
          বিস্তারিত <ChevronRight className="h-3 w-3" />
        </button>
      </div>
    </div>
  );
}

function NewCustomerDialog({
  open, onOpenChange, prefillName, existing, onCreated, onPickExisting,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  prefillName: string;
  existing: CustomerRow[];
  onCreated: (c: CustomerRow) => void;
  onPickExisting: (c: CustomerRow) => void;
}) {
  const { user } = useAuth();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [nid, setNidRaw] = useState("");
  const [birthReg, setBirthRegRaw] = useState("");
  const [area, setArea] = useState("");
  const [fatherName, setFatherName] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const [duplicate, setDuplicate] = useState<CustomerRow | null>(null);
  const setNid = (v: string) => setNidRaw(digitsOnly(v).slice(0, 17));
  const setBirthReg = (v: string) => setBirthRegRaw(digitsOnly(v).slice(0, 17));
  const setPhoneClean = (v: string) => setPhone(digitsOnly(v).slice(0, 14));

  useEffect(() => {
    if (open) {
      setName(prefillName);
      setPhone("");
      setNidRaw("");
      setBirthRegRaw("");
      setArea("");
      setFatherName("");
      setNotes("");
      setScanOpen(false);
      setDuplicate(null);
    }
  }, [open, prefillName]);

  // Live duplicate detection on NID / phone
  const liveDuplicate = useMemo(() => {
    const nd = nid.replace(/\D/g, "");
    const ph = phone.replace(/\D/g, "");
    if (!nd && !ph) return null;
    return existing.find((c) => {
      const cnd = (c.nid || "").replace(/\D/g, "");
      const cph = (c.phone || "").replace(/\D/g, "");
      if (nd && cnd && cnd === nd) return true;
      if (ph && cph && cph === ph) return true;
      return false;
    }) || null;
  }, [nid, phone, existing]);

  const findDuplicate = (data: { nid?: string; phone?: string }): CustomerRow | null => {
    const nd = (data.nid || "").replace(/\D/g, "");
    const ph = (data.phone || "").replace(/\D/g, "");
    if (!nd && !ph) return null;
    return existing.find((c) => {
      const cnd = (c.nid || "").replace(/\D/g, "");
      const cph = (c.phone || "").replace(/\D/g, "");
      if (nd && cnd && cnd === nd) return true;
      if (ph && cph && cph === ph) return true;
      return false;
    }) || null;
  };

  const applyScan = (r: NidScanResult) => {
    if (r.name) setName(r.name);
    if (r.nid) setNid(r.nid);
    if (r.parent_name) setFatherName(r.parent_name);
    const extra = [r.date_of_birth && `জন্ম: ${r.date_of_birth}`, r.address && `ঠিকানা: ${r.address}`]
      .filter(Boolean).join(" • ");
    if (extra) setNotes((prev) => prev ? `${prev}\n${extra}` : extra);
    setScanOpen(false);

    const dup = findDuplicate({ nid: r.nid });
    if (dup) {
      setDuplicate(dup);
      toast.warning("ডুপ্লিকেট পাওয়া গেছে — নিচে যাচাই করুন");
    } else {
      toast.success("তথ্য পূরণ হয়েছে — যাচাই করে সংরক্ষণ করুন");
    }
  };

  const save = async (force = false) => {
    if (!user) return;
    if (!name.trim()) return toast.error("নাম দিন");

    if (!force) {
      const dup = findDuplicate({ nid, phone });
      if (dup) {
        setDuplicate(dup);
        return;
      }
    }

    setSaving(true);
    const { data, error } = await supabase
      .from("customers")
      .insert({
        user_id: user.id,
        name: name.trim(),
        phone: phone.trim() || null,
        nid: nid.trim() || null,
        birth_reg: birthReg.trim() || null,
        area: area.trim() || null,
        father_name: fatherName.trim() || null,
        notes: notes.trim() || null,
      })
      .select()
      .single();
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("গ্রাহক যোগ হয়েছে");
    onCreated(data as CustomerRow);
  };

  const dupShow = duplicate || liveDuplicate;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>নতুন গ্রাহক</DialogTitle>
        </DialogHeader>

        {scanOpen ? (
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">
              NID কার্ড অথবা জন্মনিবন্ধন সনদের ছবি যোগ করুন — তথ্য স্বয়ংক্রিয়ভাবে পূরণ হবে।
            </p>
            <NidScanner
              onResult={applyScan}
              saveToDb={false}
              source="customer-new"
              requireReview={true}
            />
            <div className="flex justify-end">
              <Button variant="ghost" size="sm" onClick={() => setScanOpen(false)}>
                ম্যানুয়াল ফর্মে ফিরে যান
              </Button>
            </div>
          </div>
        ) : (
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => setScanOpen(true)}
              className="w-full gap-2 border-dashed"
            >
              <ScanLine className="h-4 w-4 text-success" />
              NID / জন্মনিবন্ধন স্ক্যান করে দ্রুত পূরণ
            </Button>

            {dupShow && (
              <div className="rounded-xl border-2 border-warning/60 bg-warning/10 p-3 space-y-2">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="h-5 w-5 text-warning shrink-0 mt-0.5" />
                  <div className="flex-1 min-w-0 text-sm">
                    <div className="font-semibold text-warning-foreground">
                      ডুপ্লিকেট সম্ভাবনা — একই {duplicate?.nid && nid && (duplicate.nid.replace(/\D/g,"") === nid.replace(/\D/g,"")) ? "NID/জন্ম নিবন্ধন" : "তথ্য"} আগে থেকেই আছে
                    </div>
                    <div className="mt-1.5 rounded-lg bg-background border p-2">
                      <div className="font-medium truncate">{dupShow.name}</div>
                      <div className="text-xs text-muted-foreground truncate">
                        {dupShow.phone && <>📞 {dupShow.phone}</>}
                        {dupShow.phone && dupShow.nid && " • "}
                        {dupShow.nid && <>🆔 {dupShow.nid}</>}
                      </div>
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <Button size="sm" onClick={() => onPickExisting(dupShow)} className="gap-1">
                    <ArrowRight className="h-3.5 w-3.5" /> এই গ্রাহক ব্যবহার করুন
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => { setDuplicate(null); save(true); }} disabled={saving}>
                    {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null} তবুও নতুন তৈরি করুন
                  </Button>
                </div>
              </div>
            )}

            <div className="space-y-3">
              <div>
                <Label>নাম *</Label>
                <Input value={name} onChange={(e) => setName(e.target.value)} autoFocus />
              </div>
              <div>
                <Label>পিতা/স্বামীর নাম</Label>
                <Input value={fatherName} onChange={(e) => setFatherName(e.target.value)} placeholder="ঐচ্ছিক" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label>মোবাইল</Label>
                  <Input value={phone} onChange={(e) => setPhoneClean(e.target.value)} inputMode="tel" maxLength={14} placeholder="01XXXXXXXXX" />
                </div>
                <div>
                  <Label>NID</Label>
                  <Input value={nid} onChange={(e) => setNid(e.target.value)} inputMode="numeric" pattern="[0-9]*" maxLength={17} placeholder="১০/১৭ ডিজিট" />
                </div>
              </div>
              <div>
                <Label>জন্ম নিবন্ধন নম্বর</Label>
                <Input value={birthReg} onChange={(e) => setBirthReg(e.target.value)} inputMode="numeric" pattern="[0-9]*" maxLength={17} placeholder="১৭ ডিজিট" />
              </div>
              <div>
                <Label>এলাকা</Label>
                <Input
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  placeholder="ওয়ার্ড / গ্রাম / মহল্লা"
                  list="customer-area-suggestions"
                />
                <datalist id="customer-area-suggestions">
                  {existing.map((c) => c.area).filter((a, i, arr) => a && arr.indexOf(a) === i).map((a) => (
                    <option key={a as string} value={a as string} />
                  ))}
                </datalist>
              </div>
              <div>
                <Label>মন্তব্য</Label>
                <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="ঐচ্ছিক" />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => onOpenChange(false)}>বাতিল</Button>
              <Button onClick={() => save(false)} disabled={saving || !!liveDuplicate} className="gap-1">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} যোগ করুন
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function CustomerDetailModal({
  customer, servicesCount, totalDue, onClose, onChanged, onOpenFull,
}: {
  customer: CustomerRow | null;
  servicesCount: number;
  totalDue: number;
  onClose: () => void;
  onChanged: () => void;
  onOpenFull: (id: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhoneRaw] = useState("");
  const [nid, setNidRaw] = useState("");
  const [birthReg, setBirthRegRaw] = useState("");
  const [area, setArea] = useState("");
  const [fatherName, setFatherName] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [toggling, setToggling] = useState(false);
  const setPhone = (v: string) => setPhoneRaw(digitsOnly(v).slice(0, 14));
  const setNid = (v: string) => setNidRaw(digitsOnly(v).slice(0, 17));
  const setBirthReg = (v: string) => setBirthRegRaw(digitsOnly(v).slice(0, 17));

  useEffect(() => {
    if (customer) {
      setName(customer.name || "");
      setPhoneRaw(digitsOnly(customer.phone || ""));
      setNidRaw(digitsOnly(customer.nid || ""));
      setBirthRegRaw(digitsOnly(customer.birth_reg || ""));
      setArea(customer.area || "");
      setFatherName(customer.father_name || "");
      setNotes(customer.notes || "");
      setEditing(false);
    }
  }, [customer?.id]);

  if (!customer) return null;
  const inactive = customer.active === false;

  const saveEdit = async () => {
    if (!name.trim()) return toast.error("নাম দিন");
    setSaving(true);
    const { error } = await supabase
      .from("customers")
      .update({
        name: name.trim(),
        phone: phone.trim() || null,
        nid: nid.trim() || null,
        birth_reg: birthReg.trim() || null,
        area: area.trim() || null,
        father_name: fatherName.trim() || null,
        notes: notes.trim() || null,
      })
      .eq("id", customer.id);
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("আপডেট হয়েছে");
    setEditing(false);
    onChanged();
  };

  const toggleActive = async () => {
    setToggling(true);
    const next = !(customer.active !== false); // currently active -> false; inactive -> true
    const { error } = await supabase.from("customers").update({ active: next }).eq("id", customer.id);
    setToggling(false);
    if (error) return toast.error(error.message);
    toast.success(next ? "সক্রিয় করা হয়েছে" : "নিষ্ক্রিয় করা হয়েছে");
    onChanged();
  };

  const printCard = () => {
    const org = orgStore.get();
    const esc = (s: string) => (s ?? "").toString().replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" }[c] as string));
    const safeName = esc(name || customer.name || "");
    const orgLine = [org.union && `${org.union} ইউনিয়ন`, org.upazila, org.district].filter(Boolean).join(", ");
    const initials = (name || customer.name || "?").trim().slice(0, 1);
    const html = `
<!doctype html><html lang="bn"><head><meta charset="utf-8"/>
<title>গ্রাহক কার্ড — ${safeName}</title>
<style>
  ${NIKOSH_FONT_CSS}
  *{box-sizing:border-box}
  body{font-family:${PRINT_FONT_FAMILY};margin:0;padding:28px 16px;background:linear-gradient(135deg,#fef3c7 0%,#dbeafe 50%,#fce7f3 100%);min-height:100vh}
  .bar{text-align:center;margin-bottom:18px}
  .bar button{padding:10px 22px;margin:0 4px;border:0;border-radius:10px;font-family:inherit;font-weight:600;font-size:13px;cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,.12)}
  .p{background:linear-gradient(135deg,#16a34a,#0d7a4d);color:#fff}
  .c{background:#fff;color:#374151;border:1px solid #d1d5db !important}
  .card{width:360px;margin:auto;border-radius:20px;background:#fff;box-shadow:0 20px 50px -10px rgba(0,0,0,.25),0 0 0 4px rgba(255,255,255,.6);overflow:hidden;position:relative}
  .card::before{content:"";position:absolute;inset:0;border-radius:20px;padding:3px;background:linear-gradient(135deg,#16a34a,#2563eb,#db2777);-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;pointer-events:none}
  .head{background:linear-gradient(135deg,#16a34a 0%,#0d9488 50%,#2563eb 100%);color:#fff;padding:18px 18px 22px;text-align:center;position:relative;overflow:hidden}
  .head::after{content:"";position:absolute;inset:0;background:radial-gradient(circle at 70% 30%,rgba(255,255,255,.25),transparent 60%);pointer-events:none}
  .org{font-size:13px;font-weight:700;letter-spacing:.3px;position:relative}
  .org-sub{font-size:10.5px;opacity:.9;margin-top:2px;position:relative}
  .badge{display:inline-block;margin-top:8px;padding:4px 12px;background:rgba(255,255,255,.22);backdrop-filter:blur(4px);border-radius:999px;font-size:11px;letter-spacing:1px;font-weight:700;position:relative}
  .body{padding:18px 18px 16px;position:relative}
  .avatar{width:64px;height:64px;border-radius:50%;background:linear-gradient(135deg,#fbbf24,#f97316);color:#fff;display:flex;align-items:center;justify-content:center;font-size:30px;font-weight:700;margin:-50px auto 8px;border:4px solid #fff;box-shadow:0 6px 16px rgba(249,115,22,.4);position:relative;z-index:2}
  .name{font-size:21px;font-weight:700;text-align:center;margin:6px 0 2px;color:#0f172a}
  .father{text-align:center;font-size:11.5px;color:#64748b;margin-bottom:10px}
  .rows{background:linear-gradient(135deg,#f0fdf4,#eff6ff);border-radius:12px;padding:10px 12px;margin:8px 0}
  .row{display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-bottom:1px dashed #cbd5e1;font-size:12.5px;gap:8px}
  .row:last-child{border-bottom:none}
  .row b{color:#1e293b;font-weight:600;display:inline-flex;align-items:center;gap:4px}
  .row span{color:#0f172a;font-weight:500;text-align:right;word-break:break-all}
  .mono{font-family:'JetBrains Mono',monospace;font-size:11.5px}
  .stats{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:10px 0}
  .stat{padding:8px;border-radius:10px;text-align:center}
  .s1{background:linear-gradient(135deg,#dbeafe,#bfdbfe);color:#1e40af}
  .s2{background:linear-gradient(135deg,#fce7f3,#fbcfe8);color:#9d174d}
  .stat .v{font-size:18px;font-weight:700;font-family:'JetBrains Mono',monospace}
  .stat .l{font-size:10px;opacity:.8}
  .qr-wrap{display:flex;gap:10px;align-items:center;justify-content:center;background:#fff;border:1px dashed #94a3b8;border-radius:12px;padding:10px;margin-top:6px}
  .qr-wrap img{width:84px;height:84px}
  .qr-note{font-size:10px;color:#475569;text-align:left;max-width:140px;line-height:1.4}
  .foot{margin-top:10px;text-align:center;font-size:10.5px;color:#64748b;padding-top:8px;border-top:1px solid #e2e8f0}
  .foot b{color:#16a34a}
  @media print { body{background:#fff;padding:0} .no-print{display:none} .card{box-shadow:none;margin:0 auto} }
</style></head>
<body>
<div class="bar no-print">
  <button class="p" onclick="window.print()">🖨️ প্রিন্ট করুন</button>
  <button class="c" onclick="window.close()">✕ বন্ধ</button>
</div>
<div class="card">
  <div class="head">
    <div class="org">${esc(org.name || "ডিজিটাল সেবা কেন্দ্র")}</div>
    ${orgLine ? `<div class="org-sub">${esc(orgLine)}</div>` : ""}
    <div class="badge">গ্রাহক পরিচিতি কার্ড</div>
  </div>
  <div class="body">
    <div class="avatar">${esc(initials)}</div>
    <div class="name">${safeName}</div>
    ${customer.father_name ? `<div class="father">পিতা/স্বামী: ${esc(customer.father_name)}</div>` : ""}

    <div class="rows">
      <div class="row"><b>📱 মোবাইল</b><span class="mono">${esc(phone || customer.phone || "—")}</span></div>
      <div class="row"><b>🆔 NID</b><span class="mono">${esc(nid || customer.nid || "—")}</span></div>
      <div class="row"><b>📜 জন্ম নিবন্ধন</b><span class="mono">${esc(birthReg || customer.birth_reg || "—")}</span></div>
      ${(area || customer.area) ? `<div class="row"><b>📍 এলাকা</b><span>${esc(area || customer.area || "")}</span></div>` : ""}
      <div class="row"><b>🔖 কার্ড নং</b><span class="mono">${customer.id.slice(0, 8).toUpperCase()}</span></div>
    </div>

    <div class="stats">
      <div class="stat s1"><div class="v">${toBnDigits(servicesCount.toString())}</div><div class="l">মোট সেবা</div></div>
      <div class="stat s2"><div class="v">${totalDue > 0 ? bnTk(totalDue) : "✓"}</div><div class="l">${totalDue > 0 ? "বকেয়া" : "পরিশোধিত"}</div></div>
    </div>

    <div class="qr-wrap">
      <img alt="QR" src="https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=${encodeURIComponent("CUST:" + customer.id)}"/>
      <div class="qr-note">এই QR স্ক্যান করে গ্রাহকের প্রোফাইল ও সেবা-হিস্ট্রি দেখুন।</div>
    </div>

    <div class="foot">
      ${org.phone ? `📞 ${esc(org.phone)} &nbsp; ` : ""}${org.website ? `🌐 ${esc(org.website)}` : ""}
      <div style="margin-top:4px">যেকোনো প্রয়োজনে এই কার্ডটি <b>সংরক্ষণে রাখুন</b></div>
    </div>
  </div>
</div>
<script>window.onload=()=>{};</script>
</body></html>`;
    const w = window.open("", "_blank", "width=560,height=820");
    if (!w) return toast.error("পপ-আপ অনুমতি দিন");
    w.document.open();
    w.document.write(html);
    w.document.close();
  };

  return (
    <Dialog open={!!customer} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <User className="h-5 w-5 text-primary" />
            গ্রাহক বিস্তারিত
            {inactive && <Badge variant="secondary" className="ml-1">নিষ্ক্রিয়</Badge>}
          </DialogTitle>
        </DialogHeader>

        {/* Summary */}
        <div className="grid grid-cols-2 gap-2 text-center text-xs">
          <div className="rounded-lg border bg-card p-2">
            <div className="text-muted-foreground">মোট সেবা</div>
            <div className="font-mono text-base font-bold">{bn(servicesCount)}</div>
          </div>
          <div className="rounded-lg border bg-card p-2">
            <div className="text-muted-foreground">বকেয়া</div>
            <div className={`font-mono text-base font-bold ${totalDue > 0 ? "text-destructive" : "text-success"}`}>{bnTk(totalDue)}</div>
          </div>
        </div>

        {/* Details / Edit */}
        {editing ? (
          <div className="space-y-3">
            <div>
              <Label>নাম *</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} autoFocus />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>মোবাইল</Label>
                <Input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" maxLength={14} />
              </div>
              <div>
                <Label>NID</Label>
                <Input value={nid} onChange={(e) => setNid(e.target.value)} inputMode="numeric" pattern="[0-9]*" maxLength={17} placeholder="১০/১৭ ডিজিট" />
              </div>
            </div>
            <div>
              <Label>জন্ম নিবন্ধন নম্বর</Label>
              <Input value={birthReg} onChange={(e) => setBirthReg(e.target.value)} inputMode="numeric" pattern="[0-9]*" maxLength={17} placeholder="১৭ ডিজিট" />
            </div>
            <div>
              <Label>পিতা/স্বামীর নাম</Label>
              <Input value={fatherName} onChange={(e) => setFatherName(e.target.value)} />
            </div>
            <div>
              <Label>এলাকা</Label>
              <Input value={area} onChange={(e) => setArea(e.target.value)} placeholder="ওয়ার্ড / গ্রাম / মহল্লা" />
            </div>
            <div>
              <Label>মন্তব্য</Label>
              <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
          </div>
        ) : (
          <div className="space-y-1.5 rounded-xl border bg-muted/30 p-3 text-sm">
            <Row label="নাম" value={customer.name} />
            {customer.father_name && <Row label="পিতা/স্বামী" value={customer.father_name} />}
            <Row label="মোবাইল" value={customer.phone || "—"} icon={<Phone className="h-3.5 w-3.5" />} />
            <Row label="NID" value={customer.nid || "—"} icon={<IdCard className="h-3.5 w-3.5" />} mono />
            <Row label="জন্ম নিবন্ধন" value={customer.birth_reg || "—"} icon={<IdCard className="h-3.5 w-3.5" />} mono />
            {customer.area && <Row label="এলাকা" value={customer.area} />}
            {customer.notes && <Row label="মন্তব্য" value={customer.notes} />}
          </div>
        )}

        {/* Actions */}
        <DialogFooter className="flex-col gap-2 sm:flex-row sm:flex-wrap">
          {editing ? (
            <>
              <Button variant="outline" onClick={() => setEditing(false)} className="gap-1">
                <X className="h-4 w-4" /> বাতিল
              </Button>
              <Button onClick={saveEdit} disabled={saving} className="gap-1">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} সংরক্ষণ
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" size="sm" onClick={() => setEditing(true)} className="gap-1">
                <Pencil className="h-4 w-4" /> এডিট
              </Button>
              <Button variant="outline" size="sm" onClick={printCard} className="gap-1">
                <Printer className="h-4 w-4" /> কার্ড প্রিন্ট
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={toggleActive}
                disabled={toggling}
                className={`gap-1 ${inactive ? "border-success/50 text-success hover:bg-success/10" : "border-warning/50 text-warning hover:bg-warning/10"}`}
              >
                {toggling ? <Loader2 className="h-4 w-4 animate-spin" /> : inactive ? <Power className="h-4 w-4" /> : <PowerOff className="h-4 w-4" />}
                {inactive ? "সক্রিয় করুন" : "নিষ্ক্রিয় করুন"}
              </Button>
              <Button size="sm" onClick={() => onOpenFull(customer.id)} className="gap-1">
                <ExternalLink className="h-4 w-4" /> বিস্তারিত প্রোফাইল
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Row({ label, value, icon, mono }: { label: string; value: string; icon?: React.ReactNode; mono?: boolean }) {
  return (
    <div className="flex items-baseline gap-2 text-sm">
      <span className="w-32 shrink-0 text-xs text-muted-foreground inline-flex items-center gap-1">{icon}{label}</span>
      <span className={`flex-1 min-w-0 break-words ${mono ? "font-mono" : ""}`}>{value}</span>
    </div>
  );
}
