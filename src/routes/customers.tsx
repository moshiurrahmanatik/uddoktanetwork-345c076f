import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Search, Phone, User, Plus, Users, ChevronRight, UserPlus, Loader2, ScanLine, AlertTriangle, ArrowRight, Pencil, Printer, Power, PowerOff, IdCard, ExternalLink, Save, X } from "lucide-react";
import { NidScanner, type NidScanResult } from "@/components/nid/NidScanner";
import { supabase } from "@/integrations/supabase/client";
import { RequireAuth } from "@/components/RequireAuth";
import { useAuth } from "@/hooks/use-auth";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { toast } from "sonner";
import { bn, bnTk, type Application } from "@/lib/applications";
import { normalizeText } from "@/lib/fuzzy-match";

export const Route = createFileRoute("/customers")({
  head: () => ({
    meta: [
      { title: "গ্রাহক CRM — UDC Management" },
      { name: "description", content: "নাম/মোবাইল দিয়ে দ্রুত গ্রাহক খুঁজে নিন এবং তাদের সেবা-হিস্ট্রি দেখুন।" },
    ],
  }),
  component: () => <RequireAuth><CustomersPage /></RequireAuth>,
});

type CustomerRow = {
  id: string;
  name: string;
  phone: string | null;
  nid: string | null;
  notes: string | null;
  active?: boolean;
};

type Aggregate = {
  count: number;
  totalFee: number;
  totalDue: number;
  lastDate: string;
};

function CustomersPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [apps, setApps] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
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

  const filtered = useMemo(() => {
    const q = normalizeText(query);
    const qDigits = query.replace(/\D/g, "");
    if (!q && !qDigits) return customers;
    return customers.filter((c) => {
      if (qDigits) {
        if ((c.phone || "").replace(/\D/g, "").includes(qDigits)) return true;
        if ((c.nid || "").replace(/\D/g, "").includes(qDigits)) return true;
      }
      if (q && normalizeText(c.name).includes(q)) return true;
      return false;
    });
  }, [customers, query]);

  const noMatch = !loading && query.trim().length > 0 && filtered.length === 0;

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

      <div className="relative">
        <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="নাম / মোবাইল / NID দিয়ে সার্চ করুন…"
          className="pl-9 h-11"
          inputMode="search"
        />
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
                    {c.name}
                    {inactive && <Badge variant="secondary" className="h-4 px-1.5 text-[10px]">নিষ্ক্রিয়</Badge>}
                  </div>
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
  const [nid, setNid] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const [duplicate, setDuplicate] = useState<CustomerRow | null>(null);

  useEffect(() => {
    if (open) {
      setName(prefillName);
      setPhone("");
      setNid("");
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
    const extra = [r.parent_name && `পিতা/স্বামী: ${r.parent_name}`, r.date_of_birth && `জন্ম: ${r.date_of_birth}`, r.address && `ঠিকানা: ${r.address}`]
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
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label>মোবাইল</Label>
                  <Input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" />
                </div>
                <div>
                  <Label>NID / জন্ম নিবন্ধন</Label>
                  <Input value={nid} onChange={(e) => setNid(e.target.value)} inputMode="numeric" />
                </div>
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
