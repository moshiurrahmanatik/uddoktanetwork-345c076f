import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Save, Trash2, Plus, Phone, ClipboardList, Loader2, Pencil, Hash } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AccountGuard } from "@/components/AccountGuard";
import { useAuth } from "@/hooks/use-auth";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { confirm as confirmDlg } from "@/components/ConfirmDialog";
import { shortNumId, toBnDigits } from "@/lib/utils";
import {
  APP_TYPE_LABEL, APP_TYPES, STATUS_LABEL, STATUS_TONE, STATUS_FLOW, bn, bnTk,
  type Application, type AppStatus,
} from "@/lib/applications";

export const Route = createFileRoute("/customer/$customerId")({
  head: () => ({
    meta: [{ title: "গ্রাহক প্রোফাইল — উদ্যোক্তা নেটওয়ার্ক" }],
  }),
  component: () => <AccountGuard allow="udyokta"><CustomerEditPage /></AccountGuard>,
});

type Customer = {
  id: string;
  name: string;
  phone: string | null;
  nid: string | null;
  notes: string | null;
};

function CustomerEditPage() {
  const { customerId } = Route.useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [nid, setNid] = useState("");
  const [notes, setNotes] = useState("");
  const [apps, setApps] = useState<Application[]>([]);
  const [editingApp, setEditingApp] = useState<Application | null>(null);

  useEffect(() => {
    if (!user) return;
    (async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from("customers")
        .select("*")
        .eq("id", customerId)
        .maybeSingle();
      if (error) toast.error(error.message);
      if (data) {
        const c = data as Customer;
        setCustomer(c);
        setName(c.name);
        setPhone(c.phone ?? "");
        setNid(c.nid ?? "");
        setNotes(c.notes ?? "");

        // Load related applications by phone or NID match
        const filters: string[] = [];
        if (c.phone) filters.push(`applicant_phone.eq.${c.phone}`);
        if (c.nid) filters.push(`applicant_nid.eq.${c.nid}`);
        let q = supabase.from("applications").select("*")
          .eq("user_id", user.id).order("created_at", { ascending: false });
        if (filters.length > 0) {
          q = q.or(filters.join(","));
        } else {
          q = q.ilike("applicant_name", c.name);
        }
        const { data: appData } = await q;
        setApps((appData ?? []) as Application[]);
      }
      setLoading(false);
    })();
  }, [user, customerId]);

  const totals = useMemo(() => {
    let fee = 0, due = 0;
    for (const a of apps) {
      fee += Number(a.customer_fee || 0);
      if (!a.paid) due += Number(a.customer_fee || 0);
    }
    return { fee, due };
  }, [apps]);

  const save = async () => {
    if (!name.trim()) return toast.error("নাম দিন");
    setSaving(true);
    const { error } = await supabase
      .from("customers")
      .update({
        name: name.trim(),
        phone: phone.trim() || null,
        nid: nid.trim() || null,
        notes: notes.trim() || null,
      })
      .eq("id", customerId);
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("সংরক্ষণ হয়েছে");
  };

  const remove = async () => {
    if (!(await confirmDlg({ title: "গ্রাহক প্রোফাইল মুছে ফেলবেন? সেবা রেকর্ড অক্ষুণ্ণ থাকবে।", destructive: true, confirmText: "মুছুন" }))) return;
    const { error } = await supabase.from("customers").delete().eq("id", customerId);
    if (error) return toast.error(error.message);
    toast.success("মুছে ফেলা হয়েছে");
    navigate({ to: "/customers" });
  };

  if (loading) {
    return (
      <div className="container max-w-3xl py-10 flex justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (!customer) {
    return (
      <div className="container max-w-3xl py-10 text-center space-y-3">
        <p className="text-muted-foreground">গ্রাহক পাওয়া যায়নি।</p>
        <Button asChild variant="outline"><Link to="/customers">ফিরুন</Link></Button>
      </div>
    );
  }

  

  return (
    <div className="container max-w-3xl py-6 space-y-6">
      <div className="flex items-center justify-between gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link to="/customers"><ArrowLeft className="h-4 w-4 mr-1" /> তালিকা</Link>
        </Button>
        <Button asChild size="sm">
          <Link
            to="/applications"
            search={{
              new: "1",
              name: name || undefined,
              phone: phone || undefined,
              nid: nid || undefined,
            }}
          >
            <Plus className="h-4 w-4 mr-1" /> নতুন সেবা
          </Link>
        </Button>
      </div>

      <div className="rounded-xl border bg-card p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-lg font-bold">গ্রাহক প্রোফাইল এডিট</h1>
          <span className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-1 text-xs font-mono text-muted-foreground">
            <Hash className="h-3 w-3" />{toBnDigits(shortNumId(customer.id))}
          </span>
        </div>
        <div>
          <Label>নাম *</Label>
          <Input value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label>মোবাইল</Label>
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" />
          </div>
          <div>
            <Label>NID</Label>
            <Input value={nid} onChange={(e) => setNid(e.target.value)} inputMode="numeric" />
          </div>
        </div>
        <div>
          <Label>মন্তব্য</Label>
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
        </div>
        <div className="flex flex-wrap gap-2 justify-between pt-1">
          <Button onClick={save} disabled={saving} className="gap-1">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} সংরক্ষণ
          </Button>
          <Button variant="outline" onClick={remove} className="gap-1 text-destructive hover:text-destructive">
            <Trash2 className="h-4 w-4" /> মুছুন
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 text-xs text-muted-foreground">
        <Stat label="মোট সেবা" value={bn(apps.length)} />
        <Stat label="মোট ফি" value={bnTk(totals.fee)} />
        <Stat label="বকেয়া" value={bnTk(totals.due)} />
      </div>

      <div>
        <h2 className="text-sm font-semibold mb-2 flex items-center gap-1.5">
          <ClipboardList className="h-4 w-4" /> সেবা হিস্ট্রি
        </h2>
        {apps.length === 0 ? (
          <p className="text-sm text-muted-foreground py-6 text-center border rounded-lg">
            কোনো সেবা রেকর্ড নেই।
          </p>
        ) : (
          <div className="space-y-2">
            {apps.map((a) => (
              <div key={a.id} className="rounded-lg border bg-card p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-medium truncate flex items-center gap-1.5">
                      <span className="text-[11px] font-mono text-muted-foreground">#{toBnDigits(shortNumId(a.id))}</span>
                      <span>{a.custom_type || APP_TYPE_LABEL[a.app_type] || a.app_type}</span>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {new Date(a.created_at).toLocaleDateString("bn-BD")}
                      {a.applicant_phone ? ` • ` : ""}
                      {a.applicant_phone && <span className="inline-flex items-center gap-0.5"><Phone className="h-3 w-3" />{a.applicant_phone}</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className={`rounded px-2 py-0.5 text-[11px] ${STATUS_TONE[a.status]}`}>
                      {STATUS_LABEL[a.status]}
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 w-7 p-0"
                      onClick={() => setEditingApp(a)}
                      aria-label="সেবা সংশোধন"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
                <div className="flex items-center justify-between mt-2 text-xs text-muted-foreground">
                  <span>ফি {bnTk(a.customer_fee)} • সরকারি {bnTk(a.govt_fee)}</span>
                  {!a.paid && a.customer_fee > 0 && (
                    <Badge variant="destructive" className="h-5 px-1.5 text-[10px]">
                      বকেয়া {bnTk(a.customer_fee)}
                    </Badge>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <EditApplicationDialog
        app={editingApp}
        onClose={() => setEditingApp(null)}
        onSaved={(updated) => {
          setApps((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
          setEditingApp(null);
        }}
        onDeleted={(id) => {
          setApps((prev) => prev.filter((p) => p.id !== id));
          setEditingApp(null);
        }}
      />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border bg-card px-3 py-2">
      <div className="text-[11px] uppercase tracking-wide">{label}</div>
      <div className="text-base font-semibold text-foreground">{value}</div>
    </div>
  );
}

function EditApplicationDialog({
  app, onClose, onSaved, onDeleted,
}: {
  app: Application | null;
  onClose: () => void;
  onSaved: (a: Application) => void;
  onDeleted: (id: string) => void;
}) {
  const [appType, setAppType] = useState<string>("");
  const [customType, setCustomType] = useState("");
  const [status, setStatus] = useState<AppStatus>("new");
  const [customerFee, setCustomerFee] = useState("0");
  const [govtFee, setGovtFee] = useState("0");
  const [paid, setPaid] = useState(true);
  const [trackingNo, setTrackingNo] = useState("");
  const [appNotes, setAppNotes] = useState("");
  const [workDate, setWorkDate] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!app) return;
    setAppType(app.app_type);
    setCustomType(app.custom_type ?? "");
    setStatus(app.status);
    setCustomerFee(String(app.customer_fee ?? 0));
    setGovtFee(String(app.govt_fee ?? 0));
    setPaid(!!app.paid);
    setTrackingNo(app.tracking_no ?? "");
    setAppNotes(app.notes ?? "");
    setWorkDate(app.created_at ? app.created_at.slice(0, 10) : new Date().toISOString().slice(0, 10));
  }, [app]);

  if (!app) return null;

  const save = async () => {
    setSaving(true);
    const fee = Number(customerFee) || 0;
    const updates: any = {
      app_type: appType,
      custom_type: customType.trim() || null,
      status,
      customer_fee: fee,
      govt_fee: Number(govtFee) || 0,
      paid,
      tracking_no: trackingNo.trim() || null,
      notes: appNotes.trim() || null,
    };
    if (workDate) {
      const baseTime = app.created_at ? new Date(app.created_at) : new Date();
      const [yy, mm, dd] = workDate.split("-").map(Number);
      const dt = new Date(baseTime);
      dt.setFullYear(yy, (mm || 1) - 1, dd || 1);
      updates.created_at = dt.toISOString();
    }
    const { data, error } = await supabase
      .from("applications")
      .update(updates)
      .eq("id", app.id)
      .select("*")
      .single();
    setSaving(false);
    if (error) return toast.error(error.message);
    if (workDate) {
      await supabase.from("ledger_entries").update({ entry_date: workDate }).eq("application_id", app.id);
    }
    toast.success("সেবা সংশোধিত হয়েছে");
    onSaved(data as Application);
  };

  const removeApp = async () => {
    if (!(await confirmDlg({ title: "এই সেবা রেকর্ডটি মুছবেন?", destructive: true, confirmText: "মুছুন" }))) return;
    const { error } = await supabase.from("applications").delete().eq("id", app.id);
    if (error) return toast.error(error.message);
    toast.success("মুছে ফেলা হয়েছে");
    onDeleted(app.id);
  };

  return (
    <Dialog open={!!app} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Pencil className="h-4 w-4" /> সেবা সংশোধন
            <span className="ml-auto text-xs font-mono text-muted-foreground">#{toBnDigits(shortNumId(app.id))}</span>
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>সেবার ধরন</Label>
            <Select value={appType} onValueChange={setAppType}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {APP_TYPES.map((t) => (
                  <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {appType === "other" && (
            <div>
              <Label>কাস্টম সেবার নাম</Label>
              <Input value={customType} onChange={(e) => setCustomType(e.target.value)} />
            </div>
          )}
          <div>
            <Label>স্ট্যাটাস</Label>
            <Select value={status} onValueChange={(v) => setStatus(v as AppStatus)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {STATUS_FLOW.map((s) => (
                  <SelectItem key={s} value={s}>{STATUS_LABEL[s]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label>গ্রাহক ফি</Label>
              <Input value={customerFee} onChange={(e) => setCustomerFee(e.target.value)} inputMode="decimal" />
            </div>
            <div>
              <Label>সরকারি ফি</Label>
              <Input value={govtFee} onChange={(e) => setGovtFee(e.target.value)} inputMode="decimal" />
            </div>
          </div>
          <div className="flex items-center justify-between rounded-lg border px-3 py-2">
            <Label className="m-0">পরিশোধিত</Label>
            <Switch checked={paid} onCheckedChange={setPaid} />
          </div>
          <div>
            <Label>ট্র্যাকিং নম্বর</Label>
            <Input value={trackingNo} onChange={(e) => setTrackingNo(e.target.value)} />
          </div>
          <div>
            <Label>কাজের তারিখ</Label>
            <Input type="date" value={workDate} onChange={(e) => setWorkDate(e.target.value)} />
            <p className="mt-1 text-[11px] text-muted-foreground">পুরাতন কাজ ব্যাকডেটে এন্ট্রি দিতে পারেন।</p>
          </div>
          <div>
            <Label>মন্তব্য</Label>
            <Textarea value={appNotes} onChange={(e) => setAppNotes(e.target.value)} rows={2} />
          </div>
        </div>
        <DialogFooter className="flex flex-row justify-between gap-2 sm:justify-between">
          <Button variant="outline" onClick={removeApp} className="gap-1 text-destructive hover:text-destructive">
            <Trash2 className="h-4 w-4" /> মুছুন
          </Button>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={onClose}>বাতিল</Button>
            <Button onClick={save} disabled={saving} className="gap-1">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} সংরক্ষণ
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
