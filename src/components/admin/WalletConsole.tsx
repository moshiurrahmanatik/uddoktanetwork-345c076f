import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowDownCircle, ArrowUpCircle, Coins, Loader2, Minus, Plus, RefreshCw, Search,
  TrendingDown, TrendingUp, Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { formatBnDateTime } from "@/lib/utils";
import {
  adminAdjustWallet, adminGetUserLabels, adminListRows, adminWalletOverview,
} from "@/lib/admin.functions";

async function unwrap<T>(p: Promise<T>): Promise<T> {
  try { return await p; } catch (e) {
    if (e instanceof Response) {
      const t = await e.text().catch(() => e.statusText);
      throw new Error(`${e.status}: ${t || e.statusText}`);
    }
    throw e;
  }
}

const taka = (n: number) => `৳${n.toLocaleString("bn-BD")}`;

export function WalletConsole() {
  const overviewFn = useServerFn(adminWalletOverview);
  const listFn = useServerFn(adminListRows);
  const labelsFn = useServerFn(adminGetUserLabels);
  const adjustFn = useServerFn(adminAdjustWallet);
  const qc = useQueryClient();

  const [search, setSearch] = useState("");
  const [kindFilter, setKindFilter] = useState("");
  const [target, setTarget] = useState<{ userId: string; label: string } | null>(null);

  const ov = useQuery({
    queryKey: ["wallet-overview"],
    queryFn: () => unwrap(overviewFn()),
    retry: false,
  });

  const tx = useQuery({
    queryKey: ["wallet-tx"],
    queryFn: () => unwrap(listFn({ data: { table: "wallet_transactions", limit: 50, offset: 0 } })),
    retry: false,
  });

  const txRows = (tx.data?.rows ?? []) as any[];
  const topRows = (ov.data?.top ?? []) as any[];

  const allUserIds = useMemo(
    () => Array.from(new Set([
      ...topRows.map((r) => r.user_id),
      ...txRows.map((r) => r.user_id),
    ].filter(Boolean))),
    [topRows, txRows]
  );

  const labels = useQuery({
    queryKey: ["wallet-labels", allUserIds.join(",")],
    queryFn: () => unwrap(labelsFn({ data: { ids: allUserIds } })).then((r) => r.map),
    enabled: allUserIds.length > 0,
  });

  const userLabel = (id?: string | null) => {
    if (!id) return "—";
    const p = labels.data?.[id];
    return p?.full_name || p?.email || p?.phone || id.slice(0, 8);
  };

  const filteredTop = useMemo(() => {
    if (!search.trim()) return topRows;
    const q = search.toLowerCase();
    return topRows.filter((r) => userLabel(r.user_id).toLowerCase().includes(q));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topRows, search, labels.data]);

  const filteredTx = useMemo(() => {
    let r = txRows;
    if (kindFilter) r = r.filter((x) => x.kind === kindFilter);
    if (search.trim()) {
      const q = search.toLowerCase();
      r = r.filter((x) =>
        userLabel(x.user_id).toLowerCase().includes(q) ||
        String(x.note ?? "").toLowerCase().includes(q)
      );
    }
    return r;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [txRows, kindFilter, search, labels.data]);

  const kinds = useMemo(
    () => Array.from(new Set(txRows.map((r) => r.kind))).sort(),
    [txRows]
  );

  const adjustM = useMutation({
    mutationFn: (v: { userId: string; amount: number; note?: string }) =>
      unwrap(adjustFn({ data: v })),
    onSuccess: (r) => {
      toast.success(`নতুন ব্যালেন্স: ${taka(Number(r.balance))}`);
      setTarget(null);
      qc.invalidateQueries({ queryKey: ["wallet-overview"] });
      qc.invalidateQueries({ queryKey: ["wallet-tx"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="space-y-4">
      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard icon={<Wallet className="h-4 w-4" />} label="মোট ব্যালেন্স"
          value={ov.isLoading ? "..." : taka(Number(ov.data?.total ?? 0))} tone="emerald" />
        <StatCard icon={<Coins className="h-4 w-4" />} label="ওয়ালেট সংখ্যা"
          value={ov.isLoading ? "..." : (ov.data?.userCount ?? 0).toLocaleString("bn-BD")} tone="primary" />
        <StatCard icon={<TrendingDown className="h-4 w-4" />} label="ঋণাত্মক ব্যালেন্স"
          value={ov.isLoading ? "..." : (ov.data?.negative ?? 0).toLocaleString("bn-BD")}
          tone={Number(ov.data?.negative ?? 0) > 0 ? "red" : "muted"} />
        <StatCard icon={<TrendingUp className="h-4 w-4" />} label="সাম্প্রতিক লেনদেন"
          value={tx.isLoading ? "..." : (tx.data?.count ?? 0).toLocaleString("bn-BD")} tone="amber" />
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-muted/30 p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ইউজার বা নোট সার্চ..."
            className="h-9 w-52 rounded-lg border border-border bg-background pl-8 pr-2 text-xs outline-none focus:border-primary"
          />
        </div>
        <select
          value={kindFilter}
          onChange={(e) => setKindFilter(e.target.value)}
          className="h-9 rounded-lg border border-border bg-background px-2 text-xs"
        >
          <option value="">সব ধরন</option>
          {kinds.map((k) => <option key={k} value={k}>{k}</option>)}
        </select>
        <button
          onClick={() => { ov.refetch(); tx.refetch(); }}
          className="ml-auto inline-flex h-9 items-center gap-1 rounded-lg border border-border bg-card px-2.5 text-xs hover:bg-muted"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${ov.isFetching || tx.isFetching ? "animate-spin" : ""}`} /> রিফ্রেশ
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Top wallets */}
        <div className="rounded-xl border border-border bg-card">
          <div className="flex items-center justify-between border-b border-border px-4 py-2.5 text-xs font-semibold">
            <span>সব ইউজার ওয়ালেট</span>
            <span className="text-[10px] font-normal text-muted-foreground">{filteredTop.length.toLocaleString("bn-BD")} জন</span>
          </div>
          {ov.isLoading ? (
            <div className="p-10 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin text-primary" /></div>
          ) : filteredTop.length === 0 ? (
            <div className="p-10 text-center text-xs text-muted-foreground">কোনো ওয়ালেট নেই।</div>
          ) : (
            <ul className="max-h-[480px] divide-y divide-border overflow-y-auto">
              {filteredTop.map((r) => {
                const bal = Number(r.balance ?? 0);
                return (
                  <li key={r.user_id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold">{userLabel(r.user_id)}</div>
                      <div className="text-[10px] text-muted-foreground">
                        শেষ চার্জ: {r.last_charged_on ?? "—"}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className={`text-sm font-bold ${bal < 0 ? "text-destructive" : "text-emerald-600 dark:text-emerald-400"}`}>
                        {taka(bal)}
                      </span>
                      <button
                        onClick={() => setTarget({ userId: r.user_id, label: userLabel(r.user_id) })}
                        className="rounded-md bg-primary/15 px-2 py-1 text-[10px] font-semibold text-primary hover:bg-primary/25"
                      >
                        এডিট
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Recent transactions */}
        <div className="rounded-xl border border-border bg-card">
          <div className="border-b border-border px-4 py-2.5 text-xs font-semibold">
            সাম্প্রতিক লেনদেন
          </div>
          {tx.isLoading ? (
            <div className="p-10 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin text-primary" /></div>
          ) : filteredTx.length === 0 ? (
            <div className="p-10 text-center text-xs text-muted-foreground">কোনো লেনদেন নেই।</div>
          ) : (
            <ul className="max-h-[480px] divide-y divide-border overflow-y-auto">
              {filteredTx.map((r) => {
                const amt = Number(r.amount ?? 0);
                const Icon = amt >= 0 ? ArrowDownCircle : ArrowUpCircle;
                return (
                  <li key={r.id} className="flex items-start gap-3 px-4 py-2.5">
                    <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${amt >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"}`} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="truncate font-semibold">{userLabel(r.user_id)}</span>
                        <span className={`shrink-0 font-bold ${amt >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"}`}>
                          {amt >= 0 ? "+" : ""}{taka(amt)}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 text-[10px] text-muted-foreground">
                        <span className="rounded bg-muted px-1.5 py-0.5 text-foreground">{r.kind}</span>
                        {r.note && <span className="truncate">{r.note}</span>}
                        <span className="ml-auto">{formatBnDateTime(r.created_at)}</span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {target && (
        <AdjustModal
          userLabel={target.label}
          onClose={() => setTarget(null)}
          onSubmit={(amount, note) => adjustM.mutate({ userId: target.userId, amount, note })}
          pending={adjustM.isPending}
        />
      )}
    </div>
  );
}

function StatCard({
  icon, label, value, tone,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  tone: "emerald" | "primary" | "amber" | "red" | "muted";
}) {
  const tones: Record<string, string> = {
    emerald: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    primary: "border-primary/30 bg-primary/10 text-primary",
    amber: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
    red: "border-destructive/30 bg-destructive/10 text-destructive",
    muted: "border-border bg-muted/40 text-muted-foreground",
  };
  return (
    <div className={`rounded-xl border p-3 ${tones[tone]}`}>
      <div className="flex items-center gap-2 text-[10px] uppercase tracking-wide opacity-80">
        {icon} {label}
      </div>
      <div className="mt-1.5 text-lg font-bold text-foreground">{value}</div>
    </div>
  );
}

function AdjustModal({
  userLabel, onClose, onSubmit, pending,
}: {
  userLabel: string;
  onClose: () => void;
  onSubmit: (amount: number, note?: string) => void;
  pending: boolean;
}) {
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [sign, setSign] = useState<"+" | "-">("+");

  const submit = () => {
    const n = Number(amount);
    if (!n || isNaN(n)) {
      toast.error("পরিমাণ দিন");
      return;
    }
    onSubmit(sign === "-" ? -Math.abs(n) : Math.abs(n), note || undefined);
  };

  return (
    <div className="vv-fixed vv-overlay-center vv-modal-pad z-50 bg-background/70 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-border bg-card shadow-glow" onClick={(e) => e.stopPropagation()}>
        <div className="border-b border-border bg-muted/40 px-5 py-3">
          <h3 className="text-sm font-semibold">ওয়ালেট সমন্বয়</h3>
          <p className="text-[11px] text-muted-foreground">{userLabel}</p>
        </div>
        <div className="space-y-3 p-5">
          <div className="flex gap-2">
            <button
              onClick={() => setSign("+")}
              className={`flex-1 inline-flex items-center justify-center gap-1 rounded-lg border px-3 py-2 text-xs font-semibold ${sign === "+" ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : "border-border bg-background text-muted-foreground"}`}
            >
              <Plus className="h-3.5 w-3.5" /> ক্রেডিট
            </button>
            <button
              onClick={() => setSign("-")}
              className={`flex-1 inline-flex items-center justify-center gap-1 rounded-lg border px-3 py-2 text-xs font-semibold ${sign === "-" ? "border-destructive/50 bg-destructive/15 text-destructive" : "border-border bg-background text-muted-foreground"}`}
            >
              <Minus className="h-3.5 w-3.5" /> ডেবিট
            </button>
          </div>
          <label className="block">
            <span className="mb-1 block text-[11px] font-medium text-muted-foreground">পরিমাণ (টাকা)</span>
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0"
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-medium text-muted-foreground">নোট (ঐচ্ছিক)</span>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="যেমন: ম্যানুয়াল সমন্বয়"
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
            />
          </label>
        </div>
        <div className="flex justify-end gap-2 border-t border-border bg-muted/30 px-5 py-3">
          <button onClick={onClose} className="rounded-lg border border-border bg-card px-3 py-1.5 text-xs hover:bg-muted">
            বাতিল
          </button>
          <button
            disabled={pending}
            onClick={submit}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
          >
            {pending && <Loader2 className="h-3.5 w-3.5 animate-spin" />} প্রয়োগ
          </button>
        </div>
      </div>
    </div>
  );
}
