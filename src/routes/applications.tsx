import { createFileRoute, useNavigate, useSearch } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { usePersistentState } from "@/hooks/use-persistent-state";
import {
  Plus, FileSearch, Filter, Loader2, Check, Trash2, Phone, ChevronRight, Search, ClipboardList, AlertTriangle, Clock, CalendarClock, Sparkles, X as XIcon, SlidersHorizontal,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AccountGuard } from "@/components/AccountGuard";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { digitsOnly } from "@/lib/utils";
import { confirm } from "@/components/ConfirmDialog";
import {
  APP_TYPES, APP_TYPE_LABEL, STATUS_FLOW, STATUS_LABEL, STATUS_TONE,
  bn, bnTk, deliveryAlert, ALERT_TONE, alertLabel,
  type AppStatus, type Application, type DeliveryAlert,
} from "@/lib/applications";

type AppsSearch = {
  new?: string;
  name?: string;
  phone?: string;
  nid?: string;
  alert?: "overdue" | "today" | "soon";
};

export const Route = createFileRoute("/applications")({
  validateSearch: (s: Record<string, unknown>): AppsSearch => ({
    new: typeof s.new === "string" ? s.new : undefined,
    name: typeof s.name === "string" ? s.name : undefined,
    phone: typeof s.phone === "string" ? s.phone : undefined,
    nid: typeof s.nid === "string" ? s.nid : undefined,
    alert: s.alert === "overdue" || s.alert === "today" || s.alert === "soon" ? s.alert : undefined,
  }),
  head: () => ({
    meta: [
      { title: "আবেদন ট্র্যাকিং — উদ্যোক্তা নেটওয়ার্ক" },
      { name: "description", content: "জন্মনিবন্ধন, NID, সনদ ইত্যাদি সব আবেদনের অবস্থা এক জায়গায় ট্র্যাক করুন।" },
      { property: "og:title", content: "আবেদন ট্র্যাকিং — উদ্যোক্তা নেটওয়ার্ক" },
      { property: "og:description", content: "সব আবেদনের অবস্থা এক জায়গায় ট্র্যাক করুন।" },
      { property: "og:url", content: "https://uddoktanetwork.com/applications" },
    ],
    links: [{ rel: "canonical", href: "https://uddoktanetwork.com/applications" }],
  }),
  component: () => <AccountGuard allow="udyokta"><AppsPage /></AccountGuard>,
});

export function AppsPage({ embedded = false, onChanged }: { embedded?: boolean; onChanged?: () => void } = {}) {
  const { user } = useAuth();
  const search = useSearch({ strict: false }) as AppsSearch;
  const navigate = useNavigate();
  const [apps, setApps] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Application | null>(null);
  const [prefill, setPrefill] = useState<{ name?: string; phone?: string; nid?: string } | null>(null);
  const [filter, setFilter] = usePersistentState<"all" | AppStatus>("apps.filter", "all");
  const [alertFilter, setAlertFilter] = usePersistentState<"all" | "overdue" | "today" | "soon">("apps.alertFilter", search.alert ?? "all");
  const [query, setQuery] = usePersistentState<string>("apps.query", "");
  const [typeFilter, setTypeFilter] = usePersistentState<string>("apps.type", "all");
  const [trackingQuery, setTrackingQuery] = usePersistentState<string>("apps.tracking", "");
  const [dateFrom, setDateFrom] = usePersistentState<string>("apps.dateFrom", "");
  const [dateTo, setDateTo] = usePersistentState<string>("apps.dateTo", "");
  const [dateField, setDateField] = usePersistentState<"created_at" | "expected_date">("apps.dateField", "created_at");
  const [showAdvanced, setShowAdvanced] = useState(false);

  // Auto-open dialog with prefill from search params
  useEffect(() => {
    if (search.new === "1") {
      setEditing(null);
      setPrefill({ name: search.name, phone: search.phone, nid: search.nid });
      setOpen(true);
      // clear search params after consuming
      navigate({ to: ".", search: () => ({}), replace: true });
    }
    if (search.alert) {
      setAlertFilter(search.alert);
    }
  }, [search.new, search.alert]);


  const load = async () => {
    if (!user) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("applications")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    if (error) toast.error(error.message);
    setApps((data ?? []) as Application[]);
    setLoading(false);
  };

  useEffect(() => { load(); }, [user]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: apps.length };
    for (const s of STATUS_FLOW) c[s] = 0;
    for (const a of apps) c[a.status] = (c[a.status] ?? 0) + 1;
    return c;
  }, [apps]);

  const alertCounts = useMemo(() => {
    const c = { overdue: 0, today: 0, soon: 0 };
    for (const a of apps) {
      const lvl = deliveryAlert(a.expected_date, a.status);
      if (lvl === "overdue") c.overdue++;
      else if (lvl === "today") c.today++;
      else if (lvl === "soon") c.soon++;
    }
    return c;
  }, [apps]);

  const filtered = useMemo(() => {
    return apps.filter((a) => {
      if (filter !== "all" && a.status !== filter) return false;
      if (alertFilter !== "all") {
        const lvl = deliveryAlert(a.expected_date, a.status);
        if (lvl !== alertFilter) return false;
      }
      if (typeFilter !== "all" && a.app_type !== typeFilter) return false;
      if (trackingQuery.trim()) {
        const t = trackingQuery.trim().toLowerCase();
        if (!(a.tracking_no ?? "").toLowerCase().includes(t)) return false;
      }
      if (dateFrom || dateTo) {
        const v = dateField === "expected_date" ? a.expected_date : a.created_at?.slice(0, 10);
        if (!v) return false;
        if (dateFrom && v < dateFrom) return false;
        if (dateTo && v > dateTo) return false;
      }
      if (query) {
        const q = query.toLowerCase();
        const hay = [a.applicant_name, a.applicant_phone, a.applicant_nid, a.tracking_no, a.custom_type, a.notes].filter(Boolean).join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [apps, filter, alertFilter, query, typeFilter, trackingQuery, dateFrom, dateTo, dateField]);

  const activeAdvancedCount = (typeFilter !== "all" ? 1 : 0) + (trackingQuery.trim() ? 1 : 0) + (dateFrom || dateTo ? 1 : 0);
  const clearAdvanced = () => { setTypeFilter("all"); setTrackingQuery(""); setDateFrom(""); setDateTo(""); };

  const advanceStatus = async (a: Application) => {
    const idx = STATUS_FLOW.indexOf(a.status);
    if (idx < 0 || idx >= STATUS_FLOW.length - 1) return;
    const next = STATUS_FLOW[idx + 1];
    const { error } = await supabase.from("applications").update({ status: next }).eq("id", a.id);
    if (error) return toast.error(error.message);
    setApps((p) => p.map((x) => x.id === a.id ? { ...x, status: next } : x));
    onChanged?.();
    toast.success(`${STATUS_LABEL[next]} করা হয়েছে`);
  };

  const remove = async (a: Application) => {
    if (!(await confirm({ title: "আবেদনটি মুছবেন?", description: "সংশ্লিষ্ট হিসাব এন্ট্রিও মুছে যাবে।", destructive: true, confirmText: "মুছুন" }))) return;
    const { error: e1 } = await supabase.from("ledger_entries").delete().eq("application_id", a.id);
    if (e1) return toast.error(e1.message);
    const { error } = await supabase.from("applications").delete().eq("id", a.id);
    if (error) return toast.error(error.message);
    setApps((p) => p.filter((x) => x.id !== a.id));
    onChanged?.();
    toast.success("মুছে ফেলা হয়েছে");
  };

  return (
    <div className="space-y-6">
      <section className={embedded ? "flex justify-end" : "hero-mesh relative rounded-3xl px-5 py-7 shadow-glow sm:px-8 sm:py-10"}>
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className={embedded ? "hidden" : "flex items-center gap-3"}>
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-foreground/15 backdrop-blur">
              <ClipboardList className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold sm:text-3xl">আবেদন ট্র্যাকিং</h1>
              <p className="mt-0.5 text-sm opacity-90">সব ধরনের আবেদনের অবস্থা এক জায়গায়</p>
            </div>
          </div>
          <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) { setEditing(null); setPrefill(null); } }}>
            <DialogTrigger asChild>
              <Button variant={embedded ? "default" : "secondary"} className="gap-1">
                <Plus className="h-4 w-4" /> নতুন আবেদন
              </Button>
            </DialogTrigger>
            {open && (
              <AppDialog
                key={editing?.id ?? `new:${prefill?.name ?? ""}:${prefill?.phone ?? ""}:${prefill?.nid ?? ""}`}
                editing={editing}
                prefill={prefill}
                onClose={() => { setOpen(false); setEditing(null); setPrefill(null); }}
                onSaved={() => { void load(); onChanged?.(); }}
              />
            )}
          </Dialog>
        </div>
      </section>

      {/* Alert tiles */}
      {(alertCounts.overdue + alertCounts.today + alertCounts.soon) > 0 && (
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          <AlertTile
            label="বিলম্বিত" count={alertCounts.overdue}
            icon={<AlertTriangle className="h-4 w-4" />} tone="rose"
            active={alertFilter === "overdue"}
            onClick={() => setAlertFilter(alertFilter === "overdue" ? "all" : "overdue")}
          />
          <AlertTile
            label="আজ ডেলিভারি" count={alertCounts.today}
            icon={<Clock className="h-4 w-4" />} tone="amber"
            active={alertFilter === "today"}
            onClick={() => setAlertFilter(alertFilter === "today" ? "all" : "today")}
          />
          <AlertTile
            label="শীঘ্রই (৩ দিন)" count={alertCounts.soon}
            icon={<CalendarClock className="h-4 w-4" />} tone="blue"
            active={alertFilter === "soon"}
            onClick={() => setAlertFilter(alertFilter === "soon" ? "all" : "soon")}
          />
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <FilterChip label={`সব (${bn(counts.all)})`} active={filter === "all"} onClick={() => setFilter("all")} />
        {STATUS_FLOW.map((s) => (
          <FilterChip key={s} label={`${STATUS_LABEL[s]} (${bn(counts[s] ?? 0)})`} active={filter === s} onClick={() => setFilter(s)} tone={STATUS_TONE[s]} />
        ))}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="নাম, মোবাইল, NID, ট্র্যাকিং নং, মন্তব্য..." className="pl-9" />
        </div>
        <Button
          type="button"
          variant={showAdvanced || activeAdvancedCount > 0 ? "default" : "outline"}
          size="sm"
          onClick={() => setShowAdvanced((v) => !v)}
          className="gap-1.5"
        >
          <SlidersHorizontal className="h-4 w-4" />
          উন্নত ফিল্টার
          {activeAdvancedCount > 0 && (
            <span className="ml-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary-foreground/20 px-1.5 text-[10px] font-bold">
              {bn(activeAdvancedCount)}
            </span>
          )}
        </Button>
      </div>

      {showAdvanced && (
        <div className="rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/5 via-card to-card p-4 shadow-card">
          <div className="mb-3 flex items-center justify-between">
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-primary">
              <Filter className="h-4 w-4" /> উন্নত ফিল্টার
            </div>
            {activeAdvancedCount > 0 && (
              <button onClick={clearAdvanced} className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-destructive">
                <XIcon className="h-3.5 w-3.5" /> সব সাফ করুন
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Label className="mb-1 block text-xs">আবেদনের ধরন</Label>
              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent className="max-h-72">
                  <SelectItem value="all">সব ধরন</SelectItem>
                  {APP_TYPES.map((t) => (
                    <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="mb-1 block text-xs">ট্র্যাকিং নম্বর</Label>
              <Input value={trackingQuery} onChange={(e) => setTrackingQuery(e.target.value)} placeholder="ট্র্যাকিং নং দিয়ে খুঁজুন" />
            </div>
            <div>
              <Label className="mb-1 block text-xs">তারিখের ভিত্তি</Label>
              <Select value={dateField} onValueChange={(v) => setDateField(v as any)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="created_at">তৈরির তারিখ</SelectItem>
                  <SelectItem value="expected_date">ডেলিভারি তারিখ</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="mb-1 block text-xs">শুরু</Label>
                <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
              </div>
              <div>
                <Label className="mb-1 block text-xs">শেষ</Label>
                <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
              </div>
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
            <span>মোট মিল: <b className="text-foreground">{bn(filtered.length)}</b> / {bn(apps.length)}</span>
            <div className="flex flex-wrap gap-1">
              {(["আজ", "৭ দিন", "৩০ দিন"] as const).map((label, i) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => {
                    const days = [0, 7, 30][i];
                    const to = new Date().toISOString().slice(0, 10);
                    const from = new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
                    setDateFrom(from); setDateTo(to);
                  }}
                  className="rounded-full border border-border bg-background px-2.5 py-1 text-[11px] hover:bg-muted"
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}


      {loading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border/70 p-10 text-center">
          <FileSearch className="mx-auto h-10 w-10 text-muted-foreground" />
          <p className="mt-3 text-sm text-muted-foreground">
            {apps.length === 0 ? "এখনো কোনো আবেদন যোগ করা হয়নি" : "এই ফিল্টারে কোনো আবেদন নেই"}
          </p>
        </div>
      ) : (
        embedded ? <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-muted/50 text-xs text-muted-foreground"><tr>{["গ্রাহক ও কাজ", "অগ্রগতি", "ডেলিভারি", "ফি / বকেয়া", ""].map((label) => <th key={label} className="px-4 py-3 font-medium">{label}</th>)}</tr></thead>
            <tbody className="divide-y divide-border">{filtered.map((a) => <tr key={a.id} className="bg-card hover:bg-muted/30">
              <td className="px-4 py-3"><div className="font-semibold">{a.applicant_name}</div><div className="mt-1 text-xs text-muted-foreground">{a.custom_type || APP_TYPE_LABEL[a.app_type]}{a.applicant_phone && ` · ${a.applicant_phone}`}</div>{a.tracking_no && <div className="text-xs text-muted-foreground">ট্র্যাকিং: {a.tracking_no}</div>}</td>
              <td className="px-4 py-3"><span className="rounded-md bg-primary/10 px-2 py-1 text-xs text-primary">{STATUS_LABEL[a.status]}</span></td>
              <td className="px-4 py-3 text-xs">{a.expected_date || "—"}{deliveryAlert(a.expected_date, a.status) === "overdue" && <div className="text-destructive">বিলম্বিত</div>}</td>
              <td className="px-4 py-3 font-semibold">{bnTk(Number(a.customer_fee))}<div className={`mt-1 text-xs font-normal ${a.paid ? "text-success" : "text-destructive"}`}>{a.paid ? "পরিশোধিত" : "বকেয়া"}</div></td>
              <td className="px-3 py-3"><div className="flex items-center gap-1">{a.status !== "delivered" && <Button size="icon" variant="ghost" title="পরের ধাপ" aria-label="পরের ধাপ" onClick={() => advanceStatus(a)}><ChevronRight className="h-4 w-4" /></Button>}<Button variant="outline" size="sm" onClick={() => { setEditing(a); setOpen(true); }}>এডিট</Button><Button size="icon" variant="ghost" title="মুছুন" aria-label="মুছুন" onClick={() => remove(a)}><Trash2 className="h-4 w-4 text-destructive" /></Button></div></td>
            </tr>)}</tbody>
          </table>
        </div> : <div className="space-y-3">
          {filtered.map((a) => (
            <AppCard key={a.id} app={a}
              onAdvance={() => advanceStatus(a)}
              onEdit={() => { setEditing(a); setOpen(true); }}
              onDelete={() => remove(a)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function FilterChip({ label, active, onClick, tone }: { label: string; active: boolean; onClick: () => void; tone?: string }) {
  return (
    <button onClick={onClick}
      className={`rounded-full px-3 py-1.5 text-xs font-medium transition-all ${
        active ? (tone || "bg-primary text-primary-foreground") + " shadow-card" : "border border-border bg-muted/40 hover:bg-muted"
      }`}>
      {label}
    </button>
  );
}

function AlertTile({ label, count, icon, tone, active, onClick }: {
  label: string; count: number; icon: React.ReactNode;
  tone: "rose" | "amber" | "blue"; active: boolean; onClick: () => void;
}) {
  const map: Record<string, string> = {
    rose: "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30 hover:bg-rose-500/15",
    amber: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30 hover:bg-amber-500/15",
    blue: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/30 hover:bg-blue-500/15",
  };
  const dim = count === 0 ? "opacity-50" : "";
  const ring = active ? "ring-2 ring-offset-2 ring-offset-background" : "";
  return (
    <button onClick={onClick} disabled={count === 0}
      className={`relative flex flex-col items-start gap-1 rounded-2xl border p-3 text-left transition-all ${map[tone]} ${dim} ${ring} disabled:cursor-not-allowed`}>
      <div className="flex items-center gap-1.5 text-[11px] font-semibold">{icon}{label}</div>
      <div className="font-mono text-2xl font-bold">{bn(count)}</div>
    </button>
  );
}

function AppCard({ app, onAdvance, onEdit, onDelete }: {
  app: Application; onAdvance: () => void; onEdit: () => void; onDelete: () => void;
}) {
  const idx = STATUS_FLOW.indexOf(app.status);
  const progress = ((idx + 1) / STATUS_FLOW.length) * 100;
  const isLast = idx === STATUS_FLOW.length - 1;
  const typeLabel = app.app_type === "other" ? (app.custom_type || "অন্যান্য") : APP_TYPE_LABEL[app.app_type] ?? app.app_type;
  const alert = deliveryAlert(app.expected_date, app.status);
  const alertBorder = alert === "overdue" ? "ring-1 ring-rose-500/40"
    : alert === "today" ? "ring-1 ring-amber-500/40"
    : alert === "soon" ? "ring-1 ring-blue-500/40" : "";

  return (
    <div className={`card-premium p-4 sm:p-5 animate-fade-in ${alertBorder}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_TONE[app.status]}`}>
              {STATUS_LABEL[app.status]}
            </span>
            <span className="text-xs text-muted-foreground">{typeLabel}</span>
            {alert && alert !== "later" && (
              <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${ALERT_TONE[alert]}`}>
                {alert === "overdue" ? <AlertTriangle className="h-3 w-3" /> : alert === "today" ? <Clock className="h-3 w-3" /> : <CalendarClock className="h-3 w-3" />}
                {alertLabel(alert, app.expected_date!)}
              </span>
            )}
            {!app.paid && (
              <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold text-rose-600 dark:text-rose-400">
                বকেয়া {bnTk(Number(app.customer_fee))}
              </span>
            )}
          </div>
          <div className="mt-1.5 truncate text-base font-bold sm:text-lg">{app.applicant_name}</div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
            {app.applicant_phone && <span className="inline-flex items-center gap-1"><Phone className="h-3 w-3" />{app.applicant_phone}</span>}
            {app.applicant_nid && <span>NID: {app.applicant_nid}</span>}
            {app.tracking_no && <span>ট্র্যাকিং: {app.tracking_no}</span>}
            {app.expected_date && <span>প্রত্যাশিত: {app.expected_date}</span>}
          </div>
        </div>
        <div className="text-right">
          <div className="text-sm font-bold">{bnTk(Number(app.customer_fee))}</div>
          {Number(app.govt_fee) > 0 && <div className="text-[10px] text-muted-foreground">সরকারি {bnTk(Number(app.govt_fee))}</div>}
        </div>
      </div>

      {/* Progress */}
      <div className="mt-4">
        <div className="flex items-center justify-between text-[10px] text-muted-foreground">
          <span>ধাপ {bn(idx + 1)} / {bn(STATUS_FLOW.length)}</span>
          <span>{bn(Math.round(progress))}%</span>
        </div>
        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-gradient-to-r from-primary to-primary/70 transition-all" style={{ width: `${progress}%` }} />
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {!isLast && (
          <Button size="sm" onClick={onAdvance} className="h-8 gap-1">
            <ChevronRight className="h-3.5 w-3.5" /> পরের ধাপ: {STATUS_LABEL[STATUS_FLOW[idx + 1]]}
          </Button>
        )}
        <Button size="sm" variant="outline" onClick={onEdit} className="h-8">এডিট</Button>
        <Button size="sm" variant="outline" onClick={onDelete} className="h-8 gap-1 text-destructive hover:text-destructive">
          <Trash2 className="h-3.5 w-3.5" /> মুছুন
        </Button>
      </div>
    </div>
  );
}

export function AppDialog({ editing, prefill, onClose, onSaved }: {
  editing: Application | null;
  prefill?: { name?: string; phone?: string; nid?: string } | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { user } = useAuth();
  const [appType, setAppType] = useState(editing?.app_type ?? "birth_new");
  const [customType, setCustomType] = useState(editing?.custom_type ?? "");
  const [name, setName] = useState(editing?.applicant_name ?? prefill?.name ?? "");
  const [phone, setPhone] = useState(editing?.applicant_phone ?? prefill?.phone ?? "");
  const [nid, setNid] = useState(editing?.applicant_nid ?? prefill?.nid ?? "");
  const [status, setStatus] = useState<AppStatus>(editing?.status ?? "new");
  const [customer, setCustomer] = useState(Number(editing?.customer_fee ?? 0));
  const [govt, setGovt] = useState(Number(editing?.govt_fee ?? 0));
  const [paid, setPaid] = useState(editing?.paid ?? true);
  const [tracking, setTracking] = useState(editing?.tracking_no ?? "");
  const [expected, setExpected] = useState(editing?.expected_date ?? "");
  const [notes, setNotes] = useState(editing?.notes ?? "");
  const initDt = editing?.created_at ? new Date(editing.created_at) : new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const [workDate, setWorkDate] = useState(
    `${initDt.getFullYear()}-${pad(initDt.getMonth() + 1)}-${pad(initDt.getDate())}`
  );
  const [workTime, setWorkTime] = useState(`${pad(initDt.getHours())}:${pad(initDt.getMinutes())}`);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!user) return;
    if (!name.trim()) return toast.error("আবেদনকারীর নাম দিন");
    if (appType === "other" && !customType.trim()) return toast.error("কাস্টম ধরন লিখুন");
    setSaving(true);
    // Combine workDate (YYYY-MM-DD) with workTime (HH:mm) so order is preserved
    let createdAtIso: string | undefined;
    if (workDate) {
      const [yy, mm, dd] = workDate.split("-").map(Number);
      const [hh, mi] = (workTime || "00:00").split(":").map(Number);
      const dt = new Date(yy, (mm || 1) - 1, dd || 1, hh || 0, mi || 0, 0, 0);
      createdAtIso = dt.toISOString();
    }
    const payload: Record<string, unknown> = {
      user_id: user.id,
      app_type: appType,
      custom_type: appType === "other" ? customType.trim() : null,
      applicant_name: name.trim(),
      applicant_phone: phone.trim() || null,
      applicant_nid: nid.trim() || null,
      status,
      customer_fee: customer,
      govt_fee: govt,
      paid,
      tracking_no: tracking.trim() || null,
      expected_date: expected || null,
      notes: notes.trim() || null,
    };
    const finalPayload: any = createdAtIso ? { ...payload, created_at: createdAtIso } : payload;
    const { error } = editing
      ? await supabase.from("applications").update(finalPayload).eq("id", editing.id)
      : await supabase.from("applications").insert(finalPayload);
    setSaving(false);
    if (error) return toast.error(error.message);
    // Sync entry_date on the linked ledger entry so reports/daily totals follow the work date
    if (editing && workDate) {
      await supabase.from("ledger_entries").update({ entry_date: workDate }).eq("application_id", editing.id);
    }
    toast.success(editing ? "আপডেট হয়েছে" : "আবেদন যোগ হয়েছে");
    onSaved(); onClose();
  };

  const isPrefilled = !editing && !!prefill;
  const missing = isPrefilled
    ? [
        !prefill?.name?.trim() && "নাম",
        !prefill?.phone?.trim() && "মোবাইল",
        !prefill?.nid?.trim() && "NID",
      ].filter(Boolean) as string[]
    : [];

  const fieldStatus = (val: string, pre?: string) => {
    if (!isPrefilled) return "neutral";
    if (pre && pre.trim()) return "prefilled";
    if (val.trim()) return "filled";
    return "missing";
  };
  const inputCls = (s: string) =>
    s === "missing"
      ? "border-warning/60 bg-warning/5"
      : s === "prefilled"
        ? "border-emerald-500/40 bg-emerald-500/5"
        : "";
  const StatusBadge = ({ s }: { s: string }) =>
    s === "prefilled" ? (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-1.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
        <Sparkles className="h-2.5 w-2.5" /> প্রি-ফিল
      </span>
    ) : s === "missing" ? (
      <span className="inline-flex items-center gap-1 rounded-full bg-warning/15 px-1.5 text-[10px] font-medium text-warning">
        <AlertTriangle className="h-2.5 w-2.5" /> পূরণ করুন
      </span>
    ) : null;

  const nameStatus = fieldStatus(name, prefill?.name);
  const phoneStatus = fieldStatus(phone, prefill?.phone);
  const nidStatus = fieldStatus(nid, prefill?.nid);

  return (
    <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
      <DialogHeader>
        <DialogTitle>{editing ? "আবেদন এডিট" : "নতুন আবেদন"}</DialogTitle>
      </DialogHeader>
      <div className="space-y-3">
        {isPrefilled && (
          <div className="rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-xs">
            <div className="flex items-center gap-1.5 font-medium text-primary">
              <Sparkles className="h-3.5 w-3.5" /> গ্রাহক প্রোফাইল থেকে প্রি-ফিল
            </div>
            {missing.length > 0 ? (
              <div className="mt-1 text-warning">
                ⚠️ ফাঁকা ফিল্ড: {missing.join(", ")} — হাইলাইট করা ফিল্ডে পূরণ করুন।
              </div>
            ) : (
              <div className="mt-1 text-muted-foreground">সব তথ্য আনা হয়েছে — প্রয়োজনে এডিট করতে পারেন।</div>
            )}
          </div>
        )}
        <div>
          <Label>ধরন *</Label>
          <Select value={appType} onValueChange={setAppType}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {APP_TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        {appType === "other" && (
          <div>
            <Label>কাস্টম ধরন *</Label>
            <Input value={customType} onChange={(e) => setCustomType(e.target.value)} placeholder="যেমন: ভূমি আবেদন" />
          </div>
        )}
        <div>
          <div className="flex items-center justify-between">
            <Label>আবেদনকারীর নাম *</Label>
            <StatusBadge s={nameStatus} />
          </div>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={inputCls(nameStatus)}
            placeholder={nameStatus === "missing" ? "গ্রাহক প্রোফাইলে নাম নেই — পূরণ করুন" : ""}
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <div className="flex items-center justify-between">
              <Label>মোবাইল</Label>
              <StatusBadge s={phoneStatus} />
            </div>
            <Input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              inputMode="tel"
              maxLength={20}
              className={inputCls(phoneStatus)}
              placeholder={phoneStatus === "missing" ? "প্রোফাইলে নেই" : ""}
            />
          </div>
          <div>
            <div className="flex items-center justify-between">
              <Label>NID</Label>
              <StatusBadge s={nidStatus} />
            </div>
            <Input
              value={nid}
              onChange={(e) => setNid(e.target.value)}
              inputMode="numeric"
              maxLength={20}
              className={inputCls(nidStatus)}
              placeholder={nidStatus === "missing" ? "প্রোফাইলে নেই" : ""}
            />
          </div>
        </div>
        <div>
          <Label>স্ট্যাটাস</Label>
          <Select value={status} onValueChange={(v) => setStatus(v as AppStatus)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {STATUS_FLOW.map((s) => <SelectItem key={s} value={s}>{STATUS_LABEL[s]}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label>গ্রাহক ফি</Label>
            <Input type="number" min={0} value={customer} onChange={(e) => setCustomer(Number(e.target.value) || 0)} />
          </div>
          <div>
            <Label>সরকারি ফি</Label>
            <Input type="number" min={0} value={govt} onChange={(e) => setGovt(Number(e.target.value) || 0)} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label>ট্র্যাকিং নং</Label>
            <Input inputMode="numeric" pattern="[0-9]*" value={tracking} onChange={(e) => setTracking(digitsOnly(e.target.value))} placeholder="শুধু সংখ্যা (ঐচ্ছিক)" />
          </div>
          <div>
            <Label>প্রত্যাশিত তারিখ</Label>
            <Input type="date" value={expected} onChange={(e) => setExpected(e.target.value)} />
          </div>
        </div>
        <div>
          <Label>কাজের তারিখ ও সময় (ব্যাকডেটেড এন্ট্রি দিতে পারেন)</Label>
          <div className="grid grid-cols-2 gap-2">
            <Input type="date" value={workDate} onChange={(e) => setWorkDate(e.target.value)} />
            <Input type="time" value={workTime} onChange={(e) => setWorkTime(e.target.value)} />
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">আজকের কাজ পরে যোগ করলে এখানে আসল তারিখ ও সময় দিন।</p>
        </div>
        <div>
          <Label>মন্তব্য</Label>
          <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="ঐচ্ছিক" />
        </div>
        <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 p-3">
          <div>
            <div className="text-sm font-semibold">পরিশোধিত</div>
            <div className="text-[11px] text-muted-foreground">ফি অটো হিসাবে যোগ হবে</div>
          </div>
          <Switch checked={paid} onCheckedChange={setPaid} />
        </div>
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>বাতিল</Button>
        <Button onClick={save} disabled={saving} className="gap-1">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} সংরক্ষণ
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}
