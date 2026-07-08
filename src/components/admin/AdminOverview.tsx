import { useMemo, useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AlertTriangle, Database, HardDrive, Loader2, RefreshCw, Trash2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { adminGetOverview, adminProcessStorageCleanup, adminGetStorageCleanupStats } from "@/lib/admin.functions";
import { supabase } from "@/integrations/supabase/client";

import { formatBnDateTime, formatBnDate } from "@/lib/utils";
function fmtBytes(n: number) {
  if (!n) return "0 B";
  const u = ["B", "KB", "MB", "GB", "TB"];
  let i = 0;
  let v = n;
  while (v >= 1024 && i < u.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v.toFixed(1)} ${u[i]}`;
}

export function AdminOverview() {
  const fn = useServerFn(adminGetOverview);
  const [refreshKey, setRefreshKey] = useState(0);
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin-overview", refreshKey],
    queryFn: async () => {
      try {
        return await fn();
      } catch (e) {
        if (e instanceof Response) {
          const msg = await e.text().catch(() => e.statusText || "Request failed");
          throw new Error(`${e.status}: ${msg || e.statusText}`);
        }
        throw e;
      }
    },
    retry: false,
  });

  if (isLoading) {
    return (
      <div className="flex justify-center p-10">
        <Loader2 className="h-6 w-6 animate-spin text-amber-400" />
      </div>
    );
  }
  if (error) {
    return <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-300">{(error as Error).message}</div>;
  }
  if (!data) return null;

  const totalStorage = data.storage.reduce((a, b) => a + (b.size_bytes || 0), 0);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-foreground">সিস্টেম ওভারভিউ</h2>
        <button
          onClick={() => setRefreshKey((k) => k + 1)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted px-3 py-1.5 text-xs text-foreground hover:bg-muted"
        >
          <RefreshCw className="h-3.5 w-3.5" /> রিফ্রেশ
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Tile icon={<Database className="h-5 w-5" />} label="ডাটাবেস সাইজ" value={fmtBytes(data.db_size_bytes)} />
        <Tile icon={<HardDrive className="h-5 w-5" />} label="মোট স্টোরেজ ব্যবহার" value={fmtBytes(totalStorage)} />
        <Tile icon={<Database className="h-5 w-5" />} label="মোট টেবিল" value={data.tables.length.toLocaleString("bn-BD")} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card p-4">
          <h3 className="mb-3 text-sm font-semibold text-foreground">টেবিল ব্যবহার</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-muted-foreground">
                <tr>
                  <th className="px-2 py-1.5">টেবিল</th>
                  <th className="px-2 py-1.5 text-right">রো</th>
                  <th className="px-2 py-1.5 text-right">সাইজ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.tables.map((t) => (
                  <tr key={t.table}>
                    <td className="px-2 py-1.5 font-mono text-foreground">{t.table}</td>
                    <td className="px-2 py-1.5 text-right text-foreground">{(t.rows ?? 0).toLocaleString("bn-BD")}</td>
                    <td className="px-2 py-1.5 text-right text-foreground">{fmtBytes(t.size_bytes)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4">
          <h3 className="mb-3 text-sm font-semibold text-foreground">স্টোরেজ বাকেট</h3>
          {data.storage.length === 0 ? (
            <p className="text-xs text-muted-foreground">কোনো ফাইল আপলোড হয়নি।</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="text-muted-foreground">
                <tr>
                  <th className="px-2 py-1.5">বাকেট</th>
                  <th className="px-2 py-1.5 text-right">ফাইল</th>
                  <th className="px-2 py-1.5 text-right">সাইজ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.storage.map((s) => (
                  <tr key={s.bucket}>
                    <td className="px-2 py-1.5 font-mono text-foreground">{s.bucket}</td>
                    <td className="px-2 py-1.5 text-right text-foreground">{s.objects.toLocaleString("bn-BD")}</td>
                    <td className="px-2 py-1.5 text-right text-foreground">{fmtBytes(s.size_bytes)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
      <p className="text-[11px] text-muted-foreground">
        তৈরি: {formatBnDateTime(data.generated_at)}
      </p>

      <StorageCleanupPanel />
      <CleanupPanel tables={data.tables.map((t) => t.table)} onDone={() => setRefreshKey((k) => k + 1)} />
    </div>
  );
}

function Tile({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border bg-gradient-to-br from-card to-muted p-4">
      <div className="flex items-center gap-2 text-muted-foreground">
        {icon}
        <span className="text-xs">{label}</span>
      </div>
      <div className="mt-2 text-xl font-bold text-foreground">{value}</div>
    </div>
  );
}

// (helpers imported at top)

// Tables admin can safely purge OLD records from (have created_at + RLS allows admin DELETE).
const CLEANABLE_TABLES = [
  "audit_logs",
  "notifications",
  "wallet_transactions",
  "ledger_entries",
  "applications",
  "customers",
  "shop_sales",
  "shop_sale_items",
  "shop_expenses",
  "tax_records",
  "birth_records",
  "voter_records",
  "vgf_beneficiaries",
  "nid_scans",
  "uploads",
  "upload_sessions",
  "feedback",
  "recharge_requests",
  "storage_upgrade_requests",
] as const;

function CleanupPanel({ tables, onDone }: { tables: string[]; onDone: () => void }) {
  const allowed = useMemo(() => CLEANABLE_TABLES.filter((t) => tables.includes(t)), [tables]);
  const [selected, setSelected] = useState<string[]>([]);
  const [days, setDays] = useState<number>(180);
  const [busy, setBusy] = useState(false);
  const [counts, setCounts] = useState<Record<string, number>>({});

  const toggle = (t: string) =>
    setSelected((s) => (s.includes(t) ? s.filter((x) => x !== t) : [...s, t]));

  const cutoff = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - days);
    return d.toISOString();
  }, [days]);

  const preview = async () => {
    if (selected.length === 0) {
      toast.error("অন্তত একটি টেবিল নির্বাচন করুন");
      return;
    }
    setBusy(true);
    const out: Record<string, number> = {};
    try {
      for (const t of selected) {
        const { count, error } = await supabase
          .from(t as any)
          .select("*", { count: "exact", head: true })
          .lt("created_at", cutoff);
        if (error) throw error;
        out[t] = count ?? 0;
      }
      setCounts(out);
      const total = Object.values(out).reduce((a, b) => a + b, 0);
      toast.success(`${total.toLocaleString("bn-BD")} টি পুরনো রেকর্ড পাওয়া গেছে`);
    } catch (e: any) {
      toast.error(e.message || "প্রিভিউ ব্যর্থ");
    } finally {
      setBusy(false);
    }
  };

  const purge = async () => {
    if (selected.length === 0) return;
    if (!window.confirm(`নিশ্চিত? নির্বাচিত ${selected.length} টি টেবিল থেকে ${days} দিনের পুরনো সব রেকর্ড স্থায়ীভাবে মুছে যাবে।`)) return;
    setBusy(true);
    let total = 0;
    try {
      for (const t of selected) {
        const { error, count } = await supabase
          .from(t as any)
          .delete({ count: "exact" })
          .lt("created_at", cutoff);
        if (error) throw new Error(`${t}: ${error.message}`);
        total += count ?? 0;
      }
      toast.success(`${total.toLocaleString("bn-BD")} টি রেকর্ড মুছে ফেলা হয়েছে`);
      setCounts({});
      setSelected([]);
      onDone();
    } catch (e: any) {
      toast.error(e.message || "ডিলিট ব্যর্থ");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4">
      <div className="mb-3 flex items-start gap-2">
        <AlertTriangle className="mt-0.5 h-5 w-5 text-amber-500" />
        <div>
          <h3 className="text-sm font-bold text-foreground">পুরনো / অপ্রয়োজনীয় ডাটা ক্লিনআপ</h3>
          <p className="text-xs text-muted-foreground">
            নির্বাচিত টেবিল থেকে নির্ধারিত দিনের পুরনো রেকর্ড স্থায়ীভাবে মুছে ফেলুন। ডিলিটের আগে প্রিভিউ দেখুন।
          </p>
        </div>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-xs">
          <span className="text-muted-foreground">পুরনো (দিন):</span>
          <input
            type="number"
            min={1}
            value={days}
            onChange={(e) => setDays(Math.max(1, Number(e.target.value) || 1))}
            className="h-8 w-24 rounded border border-border bg-background px-2 text-sm outline-none focus:border-primary"
          />
        </label>
        <span className="text-[11px] text-muted-foreground">কাটঅফ: {formatBnDate(cutoff)}</span>
      </div>

      <div className="mb-3 grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-4">
        {allowed.map((t) => (
          <label key={t} className="flex items-center gap-2 rounded border border-border bg-card px-2 py-1.5 text-xs">
            <input
              type="checkbox"
              checked={selected.includes(t)}
              onChange={() => toggle(t)}
              className="h-3.5 w-3.5 accent-primary"
            />
            <span className="font-mono">{t}</span>
            {counts[t] !== undefined && (
              <span className="ml-auto rounded bg-amber-500/20 px-1.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                {counts[t].toLocaleString("bn-BD")}
              </span>
            )}
          </label>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          onClick={preview}
          disabled={busy || selected.length === 0}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs hover:bg-muted disabled:opacity-50"
        >
          প্রিভিউ ({selected.length})
        </button>
        <button
          onClick={purge}
          disabled={busy || selected.length === 0}
          className="inline-flex items-center gap-1.5 rounded-lg bg-destructive px-3 py-1.5 text-xs font-semibold text-destructive-foreground hover:opacity-90 disabled:opacity-50"
        >
          <Trash2 className="h-3.5 w-3.5" /> স্থায়ীভাবে মুছুন
        </button>
        <button
          onClick={() => { setSelected([]); setCounts({}); }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs hover:bg-muted"
        >
          রিসেট
        </button>
      </div>
    </div>
  );
}

function StorageCleanupPanel() {
  const processFn = useServerFn(adminProcessStorageCleanup);
  const statsFn = useServerFn(adminGetStorageCleanupStats);
  const [stats, setStats] = useState<{ pending: number; failed: number } | null>(null);
  const [busy, setBusy] = useState(false);

  const loadStats = async () => {
    try {
      const s = await statsFn();
      setStats(s);
    } catch (e: any) {
      // swallow — admin will see error on process
    }
  };

  useEffect(() => { loadStats(); }, []);

  const runOnce = async () => {
    setBusy(true);
    try {
      const r = await processFn();
      toast.success(`${r.processed.toLocaleString("bn-BD")} টি ফাইল মুছে ফেলা হয়েছে। বাকি: ${r.remaining.toLocaleString("bn-BD")}${r.failed ? `, ব্যর্থ: ${r.failed}` : ""}`);
      await loadStats();
      return r;
    } catch (e: any) {
      const msg = e instanceof Response ? `${e.status}: ${e.statusText}` : (e?.message || "ব্যর্থ");
      toast.error(msg);
      throw e;
    } finally {
      setBusy(false);
    }
  };

  const runAll = async () => {
    setBusy(true);
    let total = 0;
    try {
      // Loop until queue is drained (batches of 500)
      for (let i = 0; i < 50; i++) {
        const r = await processFn();
        total += r.processed;
        if (r.remaining === 0 || r.processed === 0) break;
      }
      toast.success(`সব মিলিয়ে ${total.toLocaleString("bn-BD")} টি ফাইল মুছে ফেলা হয়েছে।`);
      await loadStats();
    } catch (e: any) {
      const msg = e instanceof Response ? `${e.status}: ${e.statusText}` : (e?.message || "ব্যর্থ");
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  const pending = stats?.pending ?? 0;
  const failed = stats?.failed ?? 0;

  return (
    <div className="rounded-2xl border border-blue-500/30 bg-blue-500/5 p-4">
      <div className="mb-3 flex items-start gap-2">
        <Sparkles className="mt-0.5 h-5 w-5 text-blue-500" />
        <div className="flex-1">
          <h3 className="text-sm font-bold text-foreground">স্টোরেজ অরফান ক্লিনআপ</h3>
          <p className="text-xs text-muted-foreground">
            ডিলিট হওয়া রেকর্ডের সাথে সংশ্লিষ্ট ফাইল স্বয়ংক্রিয়ভাবে কিউতে যায়। নিচের বাটনে চাপলে আসল ফাইল স্টোরেজ থেকে মুছে যাবে।
          </p>
        </div>
        <button
          onClick={loadStats}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1 text-xs hover:bg-muted"
        >
          <RefreshCw className="h-3 w-3" />
        </button>
      </div>

      <div className="mb-3 flex flex-wrap gap-2 text-xs">
        <span className="rounded-md bg-blue-500/10 px-2 py-1 font-semibold text-blue-700 dark:text-blue-300">
          অপেক্ষমাণ: {pending.toLocaleString("bn-BD")}
        </span>
        {failed > 0 && (
          <span className="rounded-md bg-red-500/10 px-2 py-1 font-semibold text-red-700 dark:text-red-300">
            ব্যর্থ: {failed.toLocaleString("bn-BD")}
          </span>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          onClick={runOnce}
          disabled={busy || pending === 0}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs hover:bg-muted disabled:opacity-50"
        >
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
          ব্যাচ প্রসেস (৫০০)
        </button>
        <button
          onClick={runAll}
          disabled={busy || pending === 0}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
          সব মুছে ফেলুন
        </button>
      </div>
    </div>
  );
}
