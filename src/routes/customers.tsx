import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { usePersistentState } from "@/hooks/use-persistent-state";
import { Search, Phone, User, Plus, Users, ChevronRight, UserPlus, Loader2, ScanLine, AlertTriangle, ArrowRight, Pencil, Printer, Power, PowerOff, IdCard, ExternalLink, Save, X, RotateCcw } from "lucide-react";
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
import { digitsOnly, shortNumId, toBnDigits } from "@/lib/utils";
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
};

type Aggregate = {
  count: number;
  totalFee: number;
  totalDue: number;
  lastDate: string;
};

export function CustomersPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [apps, setApps] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = usePersistentState<string>("customers.query", "");
  const [searchMode, setSearchMode] = usePersistentState<"all" | "name" | "phone" | "nid" | "birth">("customers.searchMode", "all");
  const [areaFilter, setAreaFilter] = usePersistentState<string>("customers.areaFilter", "all");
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

  // Aggregate apps per customer (by phone or NID match)
  const aggregates = useMemo(() => {
    const map = new Map<string, Aggregate>();
    for (const c of customers) {
      const ph = (c.phone || "").replace(/\D/g, "");
      const nd = (c.nid || "").replace(/\D/g, "");
      const matched = apps.filter((a) => {
        const aph = (a.applicant_phone || "").replace(/\D/g, "");
        const and = (a.applicant_nid || "").replace(/\D/g, "");
        if (ph && aph && aph === ph) return true;
        if (nd && and && and === nd) return true;
        if (!ph && !nd) return normalizeText(a.applicant_name) === normalizeText(c.name);
        return false;
      });
      let fee = 0, due = 0, last = c.id;
      for (const a of matched) {
        fee += Number(a.customer_fee || 0);
        if (!a.paid) due += Number(a.customer_fee || 0);
        if (a.created_at > last) last = a.created_at;
      }
      map.set(c.id, { count: matched.length, totalFee: fee, totalDue: due, lastDate: last });
    }
    return map;
  }, [customers, apps]);

  const areas = useMemo(() => {
    const set = new Set<string>();
    for (const c of customers) {
      const a = (c.area || "").trim();
      if (a) set.add(a);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "bn"));
  }, [customers]);

  const filtered = useMemo(() => {
    const q = normalizeText(query);
    const qDigits = digitsOnly(query);
    const areaPick = areaFilter;
    return customers.filter((c) => {
      if (areaPick !== "all") {
        const ca = (c.area || "").trim();
        if (areaPick === "__none__") {
          if (ca) return false;
        } else if (ca !== areaPick) return false;
      }
      if (!q && !qDigits) return true;
      const phone = digitsOnly(c.phone || "");
      const nid = digitsOnly(c.nid || "");
      const birth = digitsOnly(c.birth_reg || "");
      const name = normalizeText(c.name);
      switch (searchMode) {
        case "name":
          return q ? name.includes(q) : false;
        case "phone":
          return qDigits ? phone.includes(qDigits) : false;
        case "nid":
          return qDigits ? nid.includes(qDigits) : false;
        case "birth":
          return qDigits ? birth.includes(qDigits) : false;
        default:
          if (qDigits && (phone.includes(qDigits) || nid.includes(qDigits) || birth.includes(qDigits))) return true;
          if (q && name.includes(q)) return true;
          return false;
      }
    });
  }, [customers, query, searchMode, areaFilter]);

  const noMatch = !loading && (query.trim().length > 0 || areaFilter !== "all") && filtered.length === 0;

  return (
    <div className="container max-w-5xl py-6 space-y-6">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Users className="h-6 w-6 text-primary" /> গ্রাহক CRM
          </h1>
          <p className="text-sm text-muted-foreground">
            নাম বা মোবাইল দিয়ে দ্রুত খুঁজুন — পূর্বের সেবা-হিস্ট্রি দেখুন।
          </p>
        </div>
        <Button size="sm" onClick={() => setOpenNew(true)} className="gap-1">
          <UserPlus className="h-4 w-4" /> নতুন গ্রাহক
        </Button>
      </header>

      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                searchMode === "name" ? "নাম দিয়ে খুঁজুন…" :
                searchMode === "phone" ? "মোবাইল নম্বর দিয়ে খুঁজুন…" :
                searchMode === "nid" ? "NID নম্বর দিয়ে খুঁজুন…" :
                searchMode === "birth" ? "জন্ম নিবন্ধন নম্বর দিয়ে খুঁজুন…" :
                "নাম / মোবাইল / NID / জন্ম নিবন্ধন দিয়ে সার্চ…"
              }
              className="pl-9 h-11"
              inputMode={searchMode === "name" || searchMode === "all" ? "search" : "numeric"}
            />
          </div>
          {(query || searchMode !== "all" || areaFilter !== "all") && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setQuery("");
                setSearchMode("all");
                setAreaFilter("all");
                try {
                  localStorage.removeItem("lv_state:customers.query");
                  localStorage.removeItem("lv_state:customers.searchMode");
                  localStorage.removeItem("lv_state:customers.areaFilter");
                } catch { /* ignore */ }
                toast.success("ফিল্টার রিসেট হয়েছে");
              }}
              className="gap-1 h-11 shrink-0"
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
              className={`rounded-full border px-3 py-1 text-xs transition ${
                searchMode === m.id
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-muted/40 hover:border-primary/50 hover:bg-primary/5"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
        {(areas.length > 0 || areaFilter !== "all") && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-muted-foreground inline-flex items-center gap-1">
              <Users className="h-3 w-3" /> এলাকা:
            </span>
            <button
              type="button"
              onClick={() => setAreaFilter("all")}
              className={`rounded-full border px-3 py-1 text-xs transition ${
                areaFilter === "all"
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-muted/40 hover:border-primary/50 hover:bg-primary/5"
              }`}
            >
              সব
            </button>
            {areas.map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => setAreaFilter(a)}
                className={`rounded-full border px-3 py-1 text-xs transition ${
                  areaFilter === a
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-muted/40 hover:border-primary/50 hover:bg-primary/5"
                }`}
              >
                {a}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setAreaFilter("__none__")}
              className={`rounded-full border px-3 py-1 text-xs transition ${
                areaFilter === "__none__"
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-dashed border-border bg-muted/30 hover:border-primary/50"
              }`}
            >
              এলাকা নেই
            </button>
          </div>
        )}
      </div>

      <div className="grid gap-2 text-xs text-muted-foreground sm:grid-cols-3">
        <Tile label="মোট গ্রাহক" value={bn(customers.length)} />
        <Tile label="ফলাফল" value={bn(filtered.length)} />
        <Tile label="মোট সেবা" value={bn(apps.length)} />
      </div>

      {noMatch && (
        <div className="rounded-xl border-2 border-dashed border-primary/40 bg-primary/5 p-4 text-center space-y-2">
          <p className="text-sm">"{query}" নামে কোনো গ্রাহক নেই।</p>
          <Button size="sm" onClick={() => setOpenNew(true)} className="gap-1">
            <UserPlus className="h-4 w-4" /> "{query}" নামে নতুন গ্রাহক যোগ করুন
          </Button>
        </div>
      )}

      <div className="space-y-2">
        {loading ? (
          <p className="text-sm text-muted-foreground py-10 text-center">লোড হচ্ছে…</p>
        ) : filtered.length === 0 && !noMatch ? (
          <p className="text-sm text-muted-foreground py-10 text-center">
            এখনো কোনো গ্রাহক যোগ করা হয়নি। "নতুন গ্রাহক" বাটন থেকে শুরু করুন।
          </p>
        ) : (
          filtered.map((c) => {
            const agg = aggregates.get(c.id) ?? { count: 0, totalFee: 0, totalDue: 0, lastDate: "" };
            const inactive = c.active === false;
            return (
              <button
                key={c.id}
                onClick={() => setSelected(c)}
                className={`w-full text-left rounded-xl border bg-card p-3 hover:bg-accent/50 transition flex items-center gap-3 ${inactive ? "opacity-60" : ""}`}
              >
                <div className="h-10 w-10 rounded-full bg-primary/15 text-primary flex items-center justify-center shrink-0">
                  <User className="h-5 w-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-medium truncate flex items-center gap-1.5">
                    <span className="text-[10px] font-mono text-muted-foreground shrink-0">#{toBnDigits(shortNumId(c.id))}</span>
                    <span className="truncate">{c.name}</span>
                    {inactive && <Badge variant="secondary" className="h-4 px-1.5 text-[10px]">নিষ্ক্রিয়</Badge>}
                  </div>
                  {c.father_name && (
                    <div className="text-[11px] text-muted-foreground truncate">
                      পিতা: {c.father_name}
                    </div>
                  )}
                  <div className="text-xs text-muted-foreground flex items-center gap-2 truncate">
                    {c.phone && <span className="inline-flex items-center gap-1"><Phone className="h-3 w-3" />{c.phone}</span>}
                    {c.phone && <span>•</span>}
                    <span>{bn(agg.count)} টি সেবা</span>
                    {agg.totalDue > 0 && (
                      <Badge variant="destructive" className="ml-1 h-5 px-1.5 text-[10px]">
                        বকেয়া {bnTk(agg.totalDue)}
                      </Badge>
                    )}
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </button>
            );
          })
        )}
      </div>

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

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border bg-card px-3 py-2">
      <div className="text-[11px] uppercase tracking-wide">{label}</div>
      <div className="text-base font-semibold text-foreground">{value}</div>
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
