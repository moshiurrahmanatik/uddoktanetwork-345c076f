import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Search, Phone, User, ClipboardList, Plus, Users, ChevronRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { RequireAuth } from "@/components/RequireAuth";
import { useAuth } from "@/hooks/use-auth";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  APP_TYPE_LABEL, STATUS_LABEL, STATUS_TONE, bn, bnTk,
  type Application,
} from "@/lib/applications";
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

type Customer = {
  key: string;
  name: string;
  phone: string | null;
  nid: string | null;
  count: number;
  totalFee: number;
  totalDue: number;
  lastDate: string;
  apps: Application[];
};

function CustomersPage() {
  const { user } = useAuth();
  const [apps, setApps] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    (async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from("applications")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });
      if (error) toast.error(error.message);
      setApps((data ?? []) as Application[]);
      setLoading(false);
    })();
  }, [user]);

  const customers: Customer[] = useMemo(() => {
    const map = new Map<string, Customer>();
    for (const a of apps) {
      const phoneKey = (a.applicant_phone || "").replace(/\D/g, "");
      const key = phoneKey || `name:${normalizeText(a.applicant_name)}`;
      if (!key) continue;
      const due = a.paid ? 0 : Number(a.customer_fee || 0);
      const c = map.get(key);
      if (c) {
        c.count++;
        c.totalFee += Number(a.customer_fee || 0);
        c.totalDue += due;
        c.apps.push(a);
        if (a.created_at > c.lastDate) c.lastDate = a.created_at;
        if (!c.nid && a.applicant_nid) c.nid = a.applicant_nid;
        if (!c.phone && a.applicant_phone) c.phone = a.applicant_phone;
      } else {
        map.set(key, {
          key,
          name: a.applicant_name,
          phone: a.applicant_phone,
          nid: a.applicant_nid,
          count: 1,
          totalFee: Number(a.customer_fee || 0),
          totalDue: due,
          lastDate: a.created_at,
          apps: [a],
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.lastDate.localeCompare(a.lastDate));
  }, [apps]);

  const filtered = useMemo(() => {
    const q = normalizeText(query);
    if (!q) return customers;
    const qDigits = query.replace(/\D/g, "");
    return customers.filter((c) => {
      if (qDigits && (c.phone || "").replace(/\D/g, "").includes(qDigits)) return true;
      if (qDigits && (c.nid || "").replace(/\D/g, "").includes(qDigits)) return true;
      return normalizeText(c.name).includes(q);
    });
  }, [customers, query]);

  const active = useMemo(
    () => customers.find((c) => c.key === selected) || null,
    [customers, selected],
  );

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
        <Button asChild size="sm">
          <Link to="/applications">
            <Plus className="h-4 w-4 mr-1" /> নতুন সেবা
          </Link>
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

      {active ? (
        <CustomerDetail customer={active} onBack={() => setSelected(null)} />
      ) : (
        <div className="space-y-2">
          {loading ? (
            <p className="text-sm text-muted-foreground py-10 text-center">লোড হচ্ছে…</p>
          ) : filtered.length === 0 ? (
            <p className="text-sm text-muted-foreground py-10 text-center">
              কোনো গ্রাহক পাওয়া যায়নি।
            </p>
          ) : (
            filtered.map((c) => (
              <button
                key={c.key}
                onClick={() => setSelected(c.key)}
                className="w-full text-left rounded-xl border bg-card p-3 hover:bg-accent/50 transition flex items-center gap-3"
              >
                <div className="h-10 w-10 rounded-full bg-primary/15 text-primary flex items-center justify-center shrink-0">
                  <User className="h-5 w-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-medium truncate">{c.name}</div>
                  <div className="text-xs text-muted-foreground flex items-center gap-2 truncate">
                    {c.phone && <span className="inline-flex items-center gap-1"><Phone className="h-3 w-3" />{c.phone}</span>}
                    <span>•</span>
                    <span>{bn(c.count)} টি সেবা</span>
                    {c.totalDue > 0 && (
                      <Badge variant="destructive" className="ml-1 h-5 px-1.5 text-[10px]">
                        বকেয়া {bnTk(c.totalDue)}
                      </Badge>
                    )}
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </button>
            ))
          )}
        </div>
      )}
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

function CustomerDetail({ customer, onBack }: { customer: Customer; onBack: () => void }) {
  return (
    <div className="space-y-4">
      <Button variant="ghost" size="sm" onClick={onBack}>← তালিকায় ফিরুন</Button>

      <div className="rounded-xl border bg-card p-4 space-y-2">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">{customer.name}</h2>
            <div className="text-sm text-muted-foreground space-y-0.5 mt-1">
              {customer.phone && <div className="flex items-center gap-1"><Phone className="h-3 w-3" />{customer.phone}</div>}
              {customer.nid && <div>NID: {customer.nid}</div>}
            </div>
          </div>
          <Button asChild size="sm">
            <Link to="/applications">
              <Plus className="h-4 w-4 mr-1" /> নতুন সেবা
            </Link>
          </Button>
        </div>
        <div className="grid grid-cols-3 gap-2 pt-2">
          <Tile label="মোট সেবা" value={bn(customer.count)} />
          <Tile label="মোট ফি" value={bnTk(customer.totalFee)} />
          <Tile label="বকেয়া" value={bnTk(customer.totalDue)} />
        </div>
      </div>

      <div>
        <h3 className="text-sm font-semibold mb-2 flex items-center gap-1.5">
          <ClipboardList className="h-4 w-4" /> সেবা হিস্ট্রি
        </h3>
        <div className="space-y-2">
          {customer.apps.map((a) => (
            <div key={a.id} className="rounded-lg border bg-card p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-medium truncate">
                    {a.custom_type || APP_TYPE_LABEL[a.app_type] || a.app_type}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {new Date(a.created_at).toLocaleDateString("bn-BD")}
                    {a.tracking_no ? ` • ট্র্যাকিং: ${a.tracking_no}` : ""}
                  </div>
                </div>
                <span className={`rounded px-2 py-0.5 text-[11px] ${STATUS_TONE[a.status]}`}>
                  {STATUS_LABEL[a.status]}
                </span>
              </div>
              <div className="flex items-center justify-between mt-2 text-xs">
                <span className="text-muted-foreground">
                  ফি {bnTk(a.customer_fee)} • সরকারি {bnTk(a.govt_fee)}
                </span>
                {!a.paid && a.customer_fee > 0 && (
                  <Badge variant="destructive" className="h-5 px-1.5 text-[10px]">
                    বকেয়া {bnTk(a.customer_fee)}
                  </Badge>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
