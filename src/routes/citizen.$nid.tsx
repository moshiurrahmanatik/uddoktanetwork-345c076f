import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { AccountGuard } from "@/components/AccountGuard";
import { Users, BabyIcon, Landmark, ClipboardList, ArrowLeft, Phone, MapPin, User, Search, IdCard, Printer, FileBadge2 } from "lucide-react";
import { previewCitizenshipCertificate, previewBirthCertificate } from "@/lib/cert-presets";

import { formatBnDate } from "@/lib/utils";
export const Route = createFileRoute("/citizen/$nid")({
  head: () => ({
    meta: [
      { title: "নাগরিক প্রোফাইল — উদ্যোক্তা নেটওয়ার্ক" },
      { name: "description", content: "একজন নাগরিকের ভোটার, জন্ম নিবন্ধন, ট্যাক্স ও আবেদন তথ্য এক পেজে।" },
    ],
  }),
  component: () => (
    <AccountGuard allow="udyokta">
      <CitizenProfile />
    </AccountGuard>
  ),
});

type Voter = {
  id: string; name: string | null; nid: string | null; father_name: string | null;
  mother_name: string | null; date_of_birth: string | null; address: string | null;
  area: string | null; occupation: string | null; serial: string | null;
};
type Birth = {
  id: string; name: string | null; brn: string | null; father_name: string | null;
  mother_name: string | null; date_of_birth: string | null; gender: string | null;
  ward: string | null; address: string | null;
};
type Tax = {
  id: string; taxpayer_name: string | null; father_name: string | null; nid: string | null;
  holding_no: string | null; mobile: string | null; ward: string | null; address: string | null;
  total_tax: number; paid_amount: number; due_amount: number;
  yearly_dues: Record<string, number> | null;
};
type Application = {
  id: string; app_type: string; custom_type: string | null; applicant_name: string;
  applicant_nid: string | null; applicant_phone: string | null; status: string;
  customer_fee: number; paid: boolean; created_at: string;
};

const bn = (n: number) => Number(n || 0).toLocaleString("bn-BD");
const tk = (n: number) => "৳ " + Math.round(Number(n || 0)).toLocaleString("bn-BD");

function CitizenProfile() {
  const { nid } = Route.useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [voters, setVoters] = useState<Voter[]>([]);
  const [births, setBirths] = useState<Birth[]>([]);
  const [taxes, setTaxes] = useState<Tax[]>([]);
  const [apps, setApps] = useState<Application[]>([]);

  useEffect(() => {
    if (!user || !nid) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        // Step 1: find by NID directly
        const [{ data: v1 }, { data: t1 }, { data: a1 }] = await Promise.all([
          supabase.from("voter_records").select("*").eq("nid", nid).limit(20),
          supabase.from("tax_records").select("*").eq("nid", nid).limit(20),
          supabase.from("applications").select("*").eq("applicant_nid", nid).limit(50),
        ]);
        if (cancelled) return;

        const voterRows = (v1 ?? []) as Voter[];
        const taxRows = (t1 ?? []) as Tax[];
        const appRows = (a1 ?? []) as Application[];

        // Step 2: try to derive a name to search birth records (no NID column)
        const nameCandidates = new Set<string>();
        for (const r of [...voterRows, ...taxRows]) {
          const n = (r as any).name || (r as any).taxpayer_name;
          if (n) nameCandidates.add(String(n).trim());
        }
        for (const a of appRows) if (a.applicant_name) nameCandidates.add(a.applicant_name.trim());

        let birthRows: Birth[] = [];
        if (nameCandidates.size > 0) {
          const names = [...nameCandidates].slice(0, 5);
          const orFilter = names.map((n) => `name.ilike.%${n.replace(/[%,]/g, "")}%`).join(",");
          const { data: b1 } = await supabase
            .from("birth_records")
            .select("*")
            .or(orFilter)
            .limit(20);
          birthRows = (b1 ?? []) as Birth[];
        }

        if (!cancelled) {
          setVoters(voterRows);
          setTaxes(taxRows);
          setApps(appRows);
          setBirths(birthRows);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [user, nid]);

  const primary =
    voters[0] || (taxes[0] ? { name: taxes[0].taxpayer_name, father_name: taxes[0].father_name, address: taxes[0].address, ward: taxes[0].ward } as any : null) ||
    (apps[0] ? { name: apps[0].applicant_name } as any : null);

  const totalTax = taxes.reduce((s, t) => s + Number(t.total_tax || 0), 0);
  const totalPaid = taxes.reduce((s, t) => s + Number(t.paid_amount || 0), 0);
  const totalDue = taxes.reduce((s, t) => s + Number(t.due_amount || 0), 0);

  const empty = !loading && voters.length === 0 && taxes.length === 0 && apps.length === 0 && births.length === 0;

  return (
    <div className="space-y-6">
      <button
        onClick={() => navigate({ to: "/" })}
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> হোম
      </button>

      {/* Hero card */}
      <section className="hero-mesh relative rounded-3xl p-6 shadow-glow sm:p-8">
        <div className="relative z-10 flex flex-wrap items-start gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary-foreground/15 text-primary-foreground backdrop-blur">
            <User className="h-8 w-8" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs uppercase tracking-wider opacity-80">নাগরিক প্রোফাইল</div>
            <h1 className="mt-1 truncate text-2xl font-bold sm:text-3xl">
              {primary?.name || "—"}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm opacity-90">
              <span className="inline-flex items-center gap-1.5">
                <IdCard className="h-4 w-4" /> NID: <span className="font-mono">{nid}</span>
              </span>
              {primary?.father_name && <span className="inline-flex items-center gap-1.5">পিতা: {primary.father_name}</span>}
              {(primary as any)?.ward && <span className="inline-flex items-center gap-1.5">ওয়ার্ড: {(primary as any).ward}</span>}
              {voters[0]?.area && <span className="inline-flex items-center gap-1.5">এলাকা: {voters[0].area}</span>}
              {primary?.address && <span className="inline-flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" /> {primary.address}</span>}
              {(voters[0]?.occupation) && <span>পেশা: {voters[0].occupation}</span>}
              {(taxes[0]?.mobile) && <span className="inline-flex items-center gap-1.5"><Phone className="h-3.5 w-3.5" /> {taxes[0].mobile}</span>}
            </div>

            {/* Government certificate print actions */}
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                disabled={!primary}
                onClick={() => primary && previewCitizenshipCertificate({
                  name: primary.name, nid: nid, father_name: primary.father_name,
                  mother_name: primary.mother_name, date_of_birth: primary.date_of_birth,
                  address: primary.address,
                  ward: (primary as any)?.ward || undefined,
                  occupation: voters[0]?.occupation || undefined,
                })}
                className="inline-flex items-center gap-1.5 rounded-md bg-primary-foreground/15 px-3 py-1.5 text-xs font-medium backdrop-blur transition hover:bg-primary-foreground/25 disabled:opacity-50"
              >
                <FileBadge2 className="h-3.5 w-3.5" /> নাগরিকত্ব সনদ প্রিন্ট
              </button>
              {births[0] && (
                <button
                  onClick={() => previewBirthCertificate(births[0])}
                  className="inline-flex items-center gap-1.5 rounded-md bg-primary-foreground/15 px-3 py-1.5 text-xs font-medium backdrop-blur transition hover:bg-primary-foreground/25"
                >
                  <Printer className="h-3.5 w-3.5" /> জন্ম সনদ প্রিন্ট
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Mini icon={<Users className="h-4 w-4" />} label="ভোটার রেকর্ড" value={bn(voters.length)} />
        <Mini icon={<BabyIcon className="h-4 w-4" />} label="জন্ম নিবন্ধন" value={bn(births.length)} />
        <Mini icon={<Landmark className="h-4 w-4" />} label="ট্যাক্স রেকর্ড" value={bn(taxes.length)} hint={taxes.length ? `বকেয়া ${tk(totalDue)}` : undefined} />
        <Mini icon={<ClipboardList className="h-4 w-4" />} label="আবেদন" value={bn(apps.length)} />
      </div>

      {loading && (
        <div className="card-premium p-8 text-center text-sm text-muted-foreground animate-pulse">
          লোড হচ্ছে…
        </div>
      )}

      {empty && (
        <div className="card-premium space-y-3 p-8 text-center">
          <Search className="mx-auto h-8 w-8 text-muted-foreground" />
          <div className="text-sm font-medium">এই NID-এর কোনো তথ্য পাওয়া যায়নি</div>
          <p className="text-xs text-muted-foreground">
            নিশ্চিত হোন যে ভোটার তালিকা, ট্যাক্স রেকর্ড বা আবেদনে এই NID আছে।
          </p>
        </div>
      )}

      {/* Voter section */}
      {voters.length > 0 && (
        <Section title="ভোটার তথ্য" icon={<Users className="h-4 w-4" />} link="/voters">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {voters.map((v) => (
              <div key={v.id} className="card-premium p-4 text-sm">
                <Row k="নাম" val={v.name} />
                <Row k="পিতা/স্বামী" val={v.father_name} />
                <Row k="মাতা" val={v.mother_name} />
                <Row k="জন্মতারিখ" val={v.date_of_birth} />
                <Row k="এলাকা" val={v.area} />
                <Row k="ঠিকানা" val={v.address} />
                <Row k="পেশা" val={v.occupation} />
                <Row k="ক্রমিক" val={v.serial} mono />
              </div>
            ))}
          </div>
        </Section>
      )}

      {/* Tax section */}
      {taxes.length > 0 && (
        <Section title="ট্যাক্স তথ্য" icon={<Landmark className="h-4 w-4" />} link="/tax">
          <div className="card-premium overflow-hidden p-0">
            <div className="grid grid-cols-3 gap-2 border-b border-border bg-muted/30 p-3 text-center text-xs">
              <div>
                <div className="text-muted-foreground">মোট কর</div>
                <div className="font-mono font-bold">{tk(totalTax)}</div>
              </div>
              <div>
                <div className="text-muted-foreground">আদায়</div>
                <div className="font-mono font-bold text-success">{tk(totalPaid)}</div>
              </div>
              <div>
                <div className="text-muted-foreground">বকেয়া</div>
                <div className="font-mono font-bold text-destructive">{tk(totalDue)}</div>
              </div>
            </div>
            <div className="divide-y divide-border">
              {taxes.map((t) => (
                <div key={t.id} className="p-4 text-sm">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="font-semibold">হোল্ডিং নং {t.holding_no || "—"}</div>
                    <div className="text-xs text-muted-foreground">ওয়ার্ড: {t.ward || "—"}</div>
                  </div>
                  <div className="mt-1 grid grid-cols-1 gap-1 text-xs sm:grid-cols-3">
                    <div>মোট: <span className="font-mono">{tk(t.total_tax)}</span></div>
                    <div>আদায়: <span className="font-mono text-success">{tk(t.paid_amount)}</span></div>
                    <div>বকেয়া: <span className="font-mono text-destructive">{tk(t.due_amount)}</span></div>
                  </div>
                  {t.yearly_dues && Object.keys(t.yearly_dues).length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                      {Object.entries(t.yearly_dues).map(([y, v]) => (
                        <span key={y} className="rounded-md bg-primary/10 px-2 py-0.5 font-mono text-primary">
                          {y}: {tk(Number(v))}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </Section>
      )}

      {/* Birth section */}
      {births.length > 0 && (
        <Section title="জন্ম নিবন্ধন (নাম মিল)" icon={<BabyIcon className="h-4 w-4" />} link="/birth">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {births.map((b) => (
              <div key={b.id} className="card-premium p-4 text-sm">
                <Row k="নাম" val={b.name} />
                <Row k="BRN" val={b.brn} mono />
                <Row k="পিতা" val={b.father_name} />
                <Row k="মাতা" val={b.mother_name} />
                <Row k="জন্মতারিখ" val={b.date_of_birth} />
                <Row k="লিঙ্গ" val={b.gender} />
                <Row k="ঠিকানা" val={[b.ward, b.address].filter(Boolean).join(", ")} />
              </div>
            ))}
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">
            * জন্ম নিবন্ধনে NID ফিল্ড নেই, তাই নাম মিলিয়ে দেখানো হয়েছে। সঠিক ব্যক্তি যাচাই করে নিন।
          </p>
        </Section>
      )}

      {/* Applications section */}
      {apps.length > 0 && (
        <Section title="আবেদন ও সেবা" icon={<ClipboardList className="h-4 w-4" />} link="/applications">
          <div className="card-premium overflow-hidden p-0">
            <div className="divide-y divide-border">
              {apps.map((a) => (
                <div key={a.id} className="flex flex-wrap items-center gap-3 p-3 text-sm">
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{a.custom_type || a.app_type}</div>
                    <div className="truncate text-xs text-muted-foreground">
                      {formatBnDate(a.created_at)} · {a.applicant_phone || "ফোন নেই"}
                    </div>
                  </div>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs ${
                    a.status === "delivered" ? "bg-success/15 text-success" :
                    a.status === "rejected" ? "bg-destructive/15 text-destructive" :
                    "bg-primary/10 text-primary"
                  }`}>
                    {a.status}
                  </span>
                  <span className={`text-xs font-mono ${a.paid ? "text-success" : "text-destructive"}`}>
                    {tk(a.customer_fee)} {a.paid ? "✓" : "অপরিশোধিত"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </Section>
      )}
    </div>
  );
}

function Mini({ icon, label, value, hint }: { icon: React.ReactNode; label: string; value: string; hint?: string }) {
  return (
    <div className="stat-tile">
      <div className="relative z-10 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-[11px] text-muted-foreground">{label}</div>
          <div className="mt-0.5 font-mono text-lg font-bold sm:text-xl">{value}</div>
          {hint && <div className="mt-0.5 truncate text-[10px] text-muted-foreground">{hint}</div>}
        </div>
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">{icon}</div>
      </div>
    </div>
  );
}

function Section({ title, icon, link, children }: { title: string; icon: React.ReactNode; link: string; children: React.ReactNode }) {
  return (
    <section>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-base font-bold sm:text-lg">
          {icon} {title}
        </h2>
        <Link to={link} className="text-xs text-primary hover:underline">পুরো তালিকা →</Link>
      </div>
      {children}
    </section>
  );
}

function Row({ k, val, mono }: { k: string; val: string | null | undefined; mono?: boolean }) {
  if (!val) return null;
  return (
    <div className="flex gap-2 py-0.5 text-xs">
      <div className="w-24 shrink-0 text-muted-foreground">{k}:</div>
      <div className={`min-w-0 flex-1 break-words ${mono ? "font-mono" : ""}`}>{val}</div>
    </div>
  );
}
