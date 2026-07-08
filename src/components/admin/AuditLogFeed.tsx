import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Activity, ChevronLeft, ChevronRight, Loader2, RefreshCw, Search, User2,
} from "lucide-react";
import { adminGetUserLabels, adminListRows } from "@/lib/admin.functions";

import { formatBnDateTime } from "@/lib/utils";
async function unwrap<T>(p: Promise<T>): Promise<T> {
  try { return await p; } catch (e) {
    if (e instanceof Response) {
      const t = await e.text().catch(() => e.statusText);
      throw new Error(`${e.status}: ${t || e.statusText}`);
    }
    throw e;
  }
}

const ACTION_STYLES: Record<string, string> = {
  INSERT: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  UPDATE: "bg-primary/15 text-primary",
  DELETE: "bg-destructive/15 text-destructive",
};

export function AuditLogFeed() {
  const [page, setPage] = useState(0);
  const [actionFilter, setActionFilter] = useState<string>("");
  const [tableFilter, setTableFilter] = useState<string>("");
  const [search, setSearch] = useState("");
  const PAGE = 50;

  const list = useServerFn(adminListRows);
  const labels = useServerFn(adminGetUserLabels);

  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["audit-feed", page],
    queryFn: () =>
      unwrap(list({ data: { table: "audit_logs", limit: PAGE, offset: page * PAGE } })),
    retry: false,
  });

  const rows = (data?.rows ?? []) as any[];
  const total = data?.count ?? 0;

  const userIds = useMemo(
    () => Array.from(new Set(rows.flatMap((r) => [r.actor_id, r.owner_id]).filter(Boolean))),
    [rows]
  );

  const { data: labelMap } = useQuery({
    queryKey: ["audit-feed-labels", userIds.join(",")],
    queryFn: () => unwrap(labels({ data: { ids: userIds } })).then((r) => r.map),
    enabled: userIds.length > 0,
  });

  const tables = useMemo(
    () => Array.from(new Set(rows.map((r) => r.table_name))).sort(),
    [rows]
  );

  const filtered = useMemo(() => {
    let r = rows;
    if (actionFilter) r = r.filter((x) => x.action === actionFilter);
    if (tableFilter) r = r.filter((x) => x.table_name === tableFilter);
    if (search.trim()) {
      const q = search.toLowerCase();
      r = r.filter((x) =>
        [x.summary, x.action, x.table_name].some((v) => String(v ?? "").toLowerCase().includes(q))
      );
    }
    return r;
  }, [rows, actionFilter, tableFilter, search]);

  const userLabel = (id?: string | null) => {
    if (!id) return "—";
    const p = labelMap?.[id];
    return p?.full_name || p?.email || p?.phone || id.slice(0, 8);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-muted/30 p-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Activity className="h-4 w-4 text-primary" /> অডিট লগ
          </div>
          <p className="text-[11px] text-muted-foreground">
            মোট <span className="font-semibold text-primary">{total.toLocaleString("bn-BD")}</span> টি ইভেন্ট ·
            দেখা যাচ্ছে <span className="text-emerald-600 dark:text-emerald-400">{filtered.length}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="সার্চ..."
              className="h-9 w-44 rounded-lg border border-border bg-background pl-8 pr-2 text-xs outline-none focus:border-primary"
            />
          </div>
          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="h-9 rounded-lg border border-border bg-background px-2 text-xs"
          >
            <option value="">সব অ্যাকশন</option>
            <option value="INSERT">তৈরি</option>
            <option value="UPDATE">আপডেট</option>
            <option value="DELETE">ডিলিট</option>
          </select>
          <select
            value={tableFilter}
            onChange={(e) => setTableFilter(e.target.value)}
            className="h-9 rounded-lg border border-border bg-background px-2 text-xs"
          >
            <option value="">সব টেবিল</option>
            {tables.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <button
            onClick={() => refetch()}
            className="inline-flex h-9 items-center gap-1 rounded-lg border border-border bg-card px-2.5 text-xs hover:bg-muted"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card">
        {isLoading ? (
          <div className="p-10 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin text-primary" /></div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-xs text-muted-foreground">কোনো ইভেন্ট নেই।</div>
        ) : (
          <ul className="divide-y divide-border">
            {filtered.map((r) => (
              <li key={r.id} className="flex items-start gap-3 px-4 py-2.5 hover:bg-muted/40">
                <span className={`mt-0.5 inline-flex shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${ACTION_STYLES[r.action] ?? "bg-muted text-muted-foreground"}`}>
                  {r.action}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                    <span className="font-semibold">{r.table_name}</span>
                    {r.summary && (
                      <span className="truncate text-muted-foreground">— {r.summary}</span>
                    )}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px] text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <User2 className="h-3 w-3" /> অ্যাক্টর: <span className="text-foreground">{userLabel(r.actor_id)}</span>
                    </span>
                    <span>মালিক: <span className="text-foreground">{userLabel(r.owner_id)}</span></span>
                    <span>{formatBnDateTime(r.created_at)}</span>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {total > PAGE && (
        <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 px-3 py-2 text-xs">
          <button
            disabled={page === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-3 py-1.5 hover:bg-muted disabled:opacity-40"
          ><ChevronLeft className="h-3.5 w-3.5" /> পূর্ববর্তী</button>
          <span className="text-muted-foreground">পৃষ্ঠা {page + 1} / {Math.ceil(total / PAGE)}</span>
          <button
            disabled={(page + 1) * PAGE >= total}
            onClick={() => setPage((p) => p + 1)}
            className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-3 py-1.5 hover:bg-muted disabled:opacity-40"
          >পরবর্তী <ChevronRight className="h-3.5 w-3.5" /></button>
        </div>
      )}
    </div>
  );
}
