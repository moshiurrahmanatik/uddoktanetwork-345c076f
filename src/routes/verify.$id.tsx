import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { CheckCircle2, XCircle, AlertCircle, Loader2, ShieldCheck, Calendar, Receipt, Building2, Home, User, MapPin } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { bn, bnTk } from "@/lib/applications";
import { formatReceiptNo } from "@/lib/utils";

export const Route = createFileRoute("/verify/$id")({
  head: () => ({
    meta: [
      { title: "রসিদ যাচাই — উদ্যোক্তা নেটওয়ার্ক" },
      { name: "description", content: "QR কোড স্ক্যান করে রসিদের সত্যতা যাচাই করুন।" },
    ],
  }),
  component: VerifyPage,
});

type ServiceReceipt = {
  kind: "service";
  id: string; date: string; service: string; quantity: number;
  customer_fee: number; govt_fee: number; total: number;
  paid: boolean; due_amount: number; customer_name: string | null; created_at: string;
  verification_status?: string | null;
  org_name: string | null; org_phone: string | null; org_address: string | null;
};

type TaxReceipt = {
  kind: "tax";
  id: string;
  holding_no: string | null;
  taxpayer_name: string | null;
  father_name: string | null;
  address: string | null;
  ward: string | null;
  mobile: string | null;
  nid: string | null;
  total_tax: number;
  paid_amount: number;
  due_amount: number;
  yearly_dues: Record<string, number> | null;
  year: string | null;
  created_at: string;
  verification_status?: string | null;
  org_name: string | null;
  org_phone: string | null;
  org_address: string | null;
};

type SaleReceipt = {
  kind: "sale";
  id: string; date: string; customer_name: string | null; customer_phone: string | null;
  subtotal: number; discount: number; total: number; paid: number; due: number;
  payment_method: string | null; created_at: string;
  verification_status?: string | null;
  org_name: string | null; org_phone: string | null; org_address: string | null;
  items: Array<{ product_name: string; quantity: number; unit_price: number }>;
};

type ReceiptData = ServiceReceipt | TaxReceipt | SaleReceipt;

function VerifyPage() {
  const { id } = Route.useParams();
  const [data, setData] = useState<ReceiptData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [canManage, setCanManage] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data: u }) => setCanManage(!!u.user));
  }, []);

  const load = async () => {
    setLoading(true); setError(null);
    // Try in order: sale → service → tax
    const sale = await (supabase.rpc as unknown as (n: string, a: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>)("get_sale_receipt", { p_id: id });
    if (!sale.error && sale.data) {
      setData({ ...(sale.data as object), kind: "sale" } as SaleReceipt);
      setLoading(false); return;
    }
    const svc = await supabase.rpc("get_receipt", { p_id: id });
    if (!svc.error && svc.data) {
      setData({ ...(svc.data as object), kind: "service" } as ServiceReceipt);
      setLoading(false); return;
    }
    const tax = await supabase.rpc("get_tax_receipt", { p_id: id });
    if (!tax.error && tax.data) {
      setData({ ...(tax.data as object), kind: "tax" } as TaxReceipt);
    } else {
      setError(tax.error?.message ?? svc.error?.message ?? sale.error?.message ?? "রসিদ খুঁজে পাওয়া যায়নি");
    }
    setLoading(false);
  };

  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [id]);

  const updateStatus = async (status: "verified" | "pending" | "revoked" | "disputed") => {
    if (!data) return;
    setUpdating(true);
    const { error: err } = await supabase.rpc("set_verification_status" as never, {
      p_kind: data.kind, p_id: data.id, p_status: status,
    } as never);
    setUpdating(false);
    if (err) { setError(err.message); return; }
    await load();
  };

  return (
    <div className="mx-auto flex min-h-[80vh] max-w-md flex-col items-center justify-center p-4">
      {loading ? (
        <div className="flex items-center gap-2 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" /> যাচাই করা হচ্ছে...
        </div>
      ) : error || !data ? (
        <div className="w-full rounded-2xl border border-destructive/30 bg-destructive/5 p-6 text-center">
          <XCircle className="mx-auto h-12 w-12 text-destructive" />
          <h1 className="mt-3 text-lg font-bold">যাচাই ব্যর্থ</h1>
          <p className="mt-1 text-sm text-muted-foreground">{error ?? "এই রসিদটি পাওয়া যায়নি।"}</p>
          <Link to="/" className="mt-4 inline-block text-sm text-primary hover:underline">হোমে ফিরে যান</Link>
        </div>
      ) : (
        <div className="w-full space-y-4">
          <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-5 text-center">
            <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-600" />
            <h1 className="mt-3 text-xl font-bold">{data.kind === "tax" ? "কর রসিদ যাচাইকৃত" : "রসিদ যাচাইকৃত"}</h1>
            <p className="mt-1 text-xs text-muted-foreground">এই রসিদটি বৈধ এবং ডাটাবেসে সংরক্ষিত।</p>
          </div>

          {data.org_name && (
            <div className="rounded-2xl border border-border bg-card p-4">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Building2 className="h-3.5 w-3.5" /> প্রতিষ্ঠান
              </div>
              <div className="mt-1 font-bold">{data.org_name}</div>
              {data.org_address && <div className="text-xs text-muted-foreground">{data.org_address}</div>}
              {data.org_phone && <div className="text-xs text-muted-foreground">{data.org_phone}</div>}
            </div>
          )}

          {data.kind === "service" ? <ServiceCard data={data} /> : data.kind === "tax" ? <TaxCard data={data} /> : <SaleCard data={data} />}

          <div className="rounded-2xl border border-border bg-card p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs text-muted-foreground">ভেরিফিকেশন স্ট্যাটাস</div>
                <div className="mt-1 text-base font-bold capitalize">{data.verification_status ?? "verified"}</div>
              </div>
              <ShieldCheck className="h-6 w-6 text-primary" />
            </div>
            {canManage && (
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {(["verified","pending","revoked","disputed"] as const).map(s => (
                  <button key={s} disabled={updating} onClick={() => updateStatus(s)}
                    className={`rounded-md border px-2 py-1 text-xs font-semibold transition ${data.verification_status === s ? "bg-primary text-primary-foreground border-primary" : "hover:bg-muted"}`}>
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl bg-muted/50 p-3 text-center text-[11px] text-muted-foreground">
            <ShieldCheck className="mx-auto mb-1 h-4 w-4 text-primary" />
            এই পেজটি সরাসরি আমাদের ডাটাবেস থেকে তথ্য দেখাচ্ছে — কাগজের সাথে মিল না থাকলে যোগাযোগ করুন।
          </div>
        </div>
      )}
    </div>
  );
}

function ServiceCard({ data }: { data: ServiceReceipt }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Receipt className="h-3.5 w-3.5" /> সেবার বিবরণ
      </div>
      <div className="mt-2 space-y-2 text-sm">
        <Row label="রসিদ নং" value={<span className="font-mono">{formatReceiptNo(data.id)}</span>} />
        <Row label="সেবা" value={<b>{data.service}</b>} />
        <Row label="পরিমাণ" value={bn(data.quantity)} />
        <Row label="তারিখ" value={
          <span className="inline-flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5" />
            {new Date(data.date).toLocaleDateString("bn-BD", { day: "numeric", month: "long", year: "numeric" })}
          </span>
        } />
        {data.customer_name && <Row label="গ্রাহক" value={data.customer_name} />}
        <div className="my-2 border-t border-dashed border-border" />
        <Row label="গ্রাহক ফি" value={<span className="font-mono">{bnTk(Number(data.customer_fee))}</span>} />
        {Number(data.govt_fee) > 0 && (
          <Row label="সরকারি ফি (অন্তর্ভুক্ত)" value={<span className="font-mono text-xs text-muted-foreground">{bnTk(Number(data.govt_fee))}</span>} />
        )}
        <div className="my-2 border-t border-dashed border-border" />
        <div className="flex items-center justify-between">
          <span className="text-base font-bold">মোট</span>
          <span className="font-mono text-lg font-bold">{bnTk(Number(data.total))}</span>
        </div>
        <div className="text-center">
          <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
            data.paid ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400" : "bg-rose-500/15 text-rose-700 dark:text-rose-400"
          }`}>
            {data.paid ? <><CheckCircle2 className="h-3.5 w-3.5" /> পরিশোধিত</> : <><AlertCircle className="h-3.5 w-3.5" /> বকেয়া {bnTk(Number(data.due_amount))}</>}
          </span>
        </div>
      </div>
    </div>
  );
}

function TaxCard({ data }: { data: TaxReceipt }) {
  const total = Number(data.total_tax) || 0;
  const paid = Number(data.paid_amount) || 0;
  const due = Number(data.due_amount) || Math.max(0, total - paid);
  const yearly = Object.entries((data.yearly_dues ?? {}) as Record<string, number>).filter(([, v]) => Number(v) > 0);

  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Home className="h-3.5 w-3.5" /> হোল্ডিং / কর তথ্য
      </div>
      <div className="mt-2 space-y-2 text-sm">
        <Row label="রসিদ নং" value={<span className="font-mono">{formatReceiptNo(data.id)}</span>} />
        {data.holding_no && <Row label="হোল্ডিং নং" value={<b>{data.holding_no}</b>} />}
        {data.ward && <Row label="ওয়ার্ড" value={data.ward} />}
        {data.year && <Row label="অর্থবছর" value={data.year} />}

        <div className="my-2 border-t border-dashed border-border" />
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <User className="h-3.5 w-3.5" /> করদাতা
        </div>
        {data.taxpayer_name && <Row label="নাম" value={<b>{data.taxpayer_name}</b>} />}
        {data.father_name && <Row label="পিতা/স্বামী" value={data.father_name} />}
        {data.address && <Row label="ঠিকানা" value={<span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{data.address}</span>} />}
        {data.mobile && <Row label="মোবাইল" value={data.mobile} />}
        {data.nid && <Row label="NID" value={<span className="font-mono">{data.nid}</span>} />}

        {yearly.length > 0 && (
          <>
            <div className="my-2 border-t border-dashed border-border" />
            <div className="text-xs font-semibold text-muted-foreground">বার্ষিক ধার্য</div>
            {yearly.map(([k, v]) => (
              <Row key={k} label={k} value={<span className="font-mono">{bnTk(v)}</span>} />
            ))}
          </>
        )}

        <div className="my-2 border-t border-dashed border-border" />
        <Row label="মোট কর" value={<span className="font-mono">{bnTk(total)}</span>} />
        <Row label="আদায়কৃত" value={<span className="font-mono text-emerald-700 dark:text-emerald-400">{bnTk(paid)}</span>} />
        <div className="flex items-center justify-between">
          <span className="text-base font-bold">বকেয়া</span>
          <span className={`font-mono text-lg font-bold ${due > 0 ? "text-rose-700 dark:text-rose-400" : "text-emerald-700 dark:text-emerald-400"}`}>{bnTk(due)}</span>
        </div>
        <div className="text-center">
          <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
            due <= 0 ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400" : "bg-rose-500/15 text-rose-700 dark:text-rose-400"
          }`}>
            {due <= 0 ? <><CheckCircle2 className="h-3.5 w-3.5" /> সম্পূর্ণ পরিশোধিত</> : <><AlertCircle className="h-3.5 w-3.5" /> বকেয়া রয়েছে</>}
          </span>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-right">{value}</span>
    </div>
  );
}

function SaleCard({ data }: { data: SaleReceipt }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Receipt className="h-3.5 w-3.5" /> বিক্রয় রসিদ
      </div>
      <div className="mt-2 space-y-2 text-sm">
        <Row label="রসিদ নং" value={<span className="font-mono">{formatReceiptNo(data.id)}</span>} />
        <Row label="তারিখ" value={
          <span className="inline-flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5" />
            {new Date(data.date).toLocaleDateString("bn-BD", { day: "numeric", month: "long", year: "numeric" })}
          </span>
        } />
        {data.customer_name && <Row label="গ্রাহক" value={data.customer_name} />}
        {data.customer_phone && <Row label="ফোন" value={data.customer_phone} />}
        <div className="my-2 border-t border-dashed border-border" />
        {data.items?.length > 0 && (
          <div className="space-y-1">
            {data.items.map((it, i) => (
              <div key={i} className="flex justify-between text-xs">
                <span>{it.product_name} × {bn(it.quantity)}</span>
                <span className="font-mono">{bnTk(it.unit_price * it.quantity)}</span>
              </div>
            ))}
          </div>
        )}
        <div className="my-2 border-t border-dashed border-border" />
        <Row label="সাবটোটাল" value={<span className="font-mono">{bnTk(Number(data.subtotal))}</span>} />
        {Number(data.discount) > 0 && <Row label="ছাড়" value={<span className="font-mono">-{bnTk(Number(data.discount))}</span>} />}
        <div className="flex items-center justify-between">
          <span className="text-base font-bold">মোট</span>
          <span className="font-mono text-lg font-bold">{bnTk(Number(data.total))}</span>
        </div>
        <Row label={`পরিশোধিত (${data.payment_method ?? "cash"})`} value={<span className="font-mono text-emerald-700 dark:text-emerald-400">{bnTk(Number(data.paid))}</span>} />
        {Number(data.due) > 0 && <Row label="বাকি" value={<span className="font-mono text-rose-700 dark:text-rose-400">{bnTk(Number(data.due))}</span>} />}
      </div>
    </div>
  );
}
