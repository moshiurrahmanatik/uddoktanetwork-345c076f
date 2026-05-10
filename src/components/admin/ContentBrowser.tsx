import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Pencil, Plus, Save, Search, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import {
  ADMIN_TABLES,
  adminBulkDeleteRows,
  adminCreateRow,
  adminDeleteRow,
  adminListRows,
  adminUpdateRow,
} from "@/lib/admin.functions";

const HIDE_COLS = new Set(["id", "user_id", "created_at", "updated_at"]);

interface Props {
  filterUserId?: string;
  /** If provided, lock the table dropdown to a single table. */
  lockedTable?: (typeof ADMIN_TABLES)[number];
  /** Custom heading. */
  title?: string;
}

async function unwrap<T>(p: Promise<T>): Promise<T> {
  try {
    return await p;
  } catch (e) {
    if (e instanceof Response) {
      const msg = await e.text().catch(() => e.statusText || "Request failed");
      throw new Error(`${e.status}: ${msg || e.statusText}`);
    }
    throw e;
  }
}

export function ContentBrowser({ filterUserId, lockedTable, title }: Props) {
  const [table, setTable] = useState<(typeof ADMIN_TABLES)[number]>(lockedTable ?? "applications");
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<{ id: string; patch: Record<string, unknown> } | null>(null);
  const [creating, setCreating] = useState<Record<string, string> | null>(null);
  const PAGE = 25;

  const list = useServerFn(adminListRows);
  const update = useServerFn(adminUpdateRow);
  const remove = useServerFn(adminDeleteRow);
  const bulkRemove = useServerFn(adminBulkDeleteRows);
  const create = useServerFn(adminCreateRow);
  const qc = useQueryClient();

  const { data, isLoading, error } = useQuery({
    queryKey: ["admin-rows", table, filterUserId, page],
    queryFn: () =>
      unwrap(list({ data: { table, userId: filterUserId, limit: PAGE, offset: page * PAGE } })),
    retry: false,
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ["admin-rows"] });

  const updateM = useMutation({
    mutationFn: (vars: { id: string; patch: Record<string, unknown> }) =>
      unwrap(update({ data: { table, id: vars.id, patch: vars.patch } })),
    onSuccess: () => { toast.success("আপডেট হয়েছে"); invalidate(); },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteM = useMutation({
    mutationFn: (id: string) => unwrap(remove({ data: { table, id } })),
    onSuccess: () => { toast.success("মুছে ফেলা হয়েছে"); invalidate(); },
    onError: (e: Error) => toast.error(e.message),
  });

  const bulkM = useMutation({
    mutationFn: (ids: string[]) => unwrap(bulkRemove({ data: { table, ids } })),
    onSuccess: (r) => { toast.success(`${r.deleted} টি মুছে ফেলা হয়েছে`); setSelected(new Set()); invalidate(); },
    onError: (e: Error) => toast.error(e.message),
  });

  const createM = useMutation({
    mutationFn: (values: Record<string, unknown>) =>
      unwrap(create({ data: { table, values, ownerUserId: filterUserId } })),
    onSuccess: () => { toast.success("নতুন রেকর্ড যোগ হয়েছে"); setCreating(null); invalidate(); },
    onError: (e: Error) => toast.error(e.message),
  });

  const allRows = (data?.rows ?? []) as Record<string, unknown>[];
  const total = data?.count ?? 0;

  const rows = useMemo(() => {
    if (!search.trim()) return allRows;
    const q = search.toLowerCase();
    return allRows.filter((r) =>
      Object.values(r).some((v) => String(v ?? "").toLowerCase().includes(q))
    );
  }, [allRows, search]);

  const columns = useMemo(() => {
    if (allRows.length === 0) return [];
    return Object.keys(allRows[0]).filter((c) => !HIDE_COLS.has(c));
  }, [allRows]);

  const allColumns = useMemo(() => {
    if (allRows.length === 0) return [];
    return Object.keys(allRows[0]);
  }, [allRows]);

  const allSelectedOnPage = rows.length > 0 && rows.every((r) => selected.has(String(r.id)));

  const toggleAll = () => {
    if (allSelectedOnPage) {
      setSelected((s) => {
        const next = new Set(s);
        rows.forEach((r) => next.delete(String(r.id)));
        return next;
      });
    } else {
      setSelected((s) => {
        const next = new Set(s);
        rows.forEach((r) => next.add(String(r.id)));
        return next;
      });
    }
  };

  const startCreate = () => {
    const tpl: Record<string, string> = {};
    columns.forEach((c) => (tpl[c] = ""));
    setCreating(tpl);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-sm font-semibold text-foreground">{title ?? "কন্টেন্ট ব্রাউজার"}</h2>
        {!lockedTable && (
          <select
            value={table}
            onChange={(e) => {
              setTable(e.target.value as (typeof ADMIN_TABLES)[number]);
              setPage(0);
              setSelected(new Set());
            }}
            className="h-8 rounded-lg border border-border bg-background px-2 text-xs text-foreground outline-none focus:border-amber-500"
          >
            {ADMIN_TABLES.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        )}
        <div className="relative">
          <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="সার্চ..."
            className="h-8 w-44 rounded-lg border border-border bg-background pl-7 pr-2 text-xs text-foreground outline-none focus:border-amber-500"
          />
        </div>
        <span className="text-[11px] text-muted-foreground">
          {filterUserId ? "এই ইউজারের" : "সব ইউজারের"} · মোট {total.toLocaleString("bn-BD")}
        </span>
        <div className="ml-auto flex gap-1.5">
          {selected.size > 0 && (
            <button
              onClick={() => {
                if (confirm(`${selected.size} টি রেকর্ড মুছবেন?`)) bulkM.mutate(Array.from(selected));
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-red-500/20 px-2.5 py-1.5 text-[11px] font-semibold text-red-300 hover:bg-red-500/30"
            >
              <Trash2 className="h-3 w-3" /> {selected.size} টি মুছুন
            </button>
          )}
          {allRows.length > 0 && (
            <button
              onClick={startCreate}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/30"
            >
              <Plus className="h-3 w-3" /> নতুন
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-300">
          {(error as Error).message}
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-border">
        {isLoading ? (
          <div className="p-10 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin text-amber-400" /></div>
        ) : rows.length === 0 ? (
          <div className="space-y-3 p-10 text-center text-xs text-muted-foreground">
            <div>কোনো রেকর্ড নেই।</div>
            {filterUserId && (
              <button
                onClick={() => {
                  // bootstrap an empty template using known columns if first record absent
                  setCreating({});
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 px-3 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/30"
              >
                <Plus className="h-3 w-3" /> প্রথম রেকর্ড যোগ করুন
              </button>
            )}
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="bg-card text-[11px] uppercase text-muted-foreground">
              <tr>
                <th className="w-8 px-2 py-2">
                  <input type="checkbox" checked={allSelectedOnPage} onChange={toggleAll} className="accent-amber-500" />
                </th>
                {columns.map((c) => <th key={c} className="px-2 py-2">{c}</th>)}
                <th className="px-2 py-2 text-right">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((row) => {
                const id = String(row.id);
                const isEditing = editing?.id === id;
                const isSel = selected.has(id);
                return (
                  <tr key={id} className={`${isSel ? "bg-amber-500/5" : "bg-muted/30"} hover:bg-card`}>
                    <td className="px-2 py-1.5">
                      <input
                        type="checkbox"
                        checked={isSel}
                        onChange={() => {
                          setSelected((s) => {
                            const next = new Set(s);
                            if (next.has(id)) next.delete(id);
                            else next.add(id);
                            return next;
                          });
                        }}
                        className="accent-amber-500"
                      />
                    </td>
                    {columns.map((c) => (
                      <td key={c} className="max-w-[220px] truncate px-2 py-1.5 text-foreground">
                        {isEditing ? (
                          <input
                            defaultValue={String(row[c] ?? "")}
                            onChange={(e) => {
                              setEditing({ id, patch: { ...editing!.patch, [c]: e.target.value } });
                            }}
                            className="h-7 w-full rounded border border-border bg-background px-1.5 text-xs"
                          />
                        ) : (
                          <span title={String(row[c] ?? "")}>{String(row[c] ?? "—")}</span>
                        )}
                      </td>
                    ))}
                    <td className="px-2 py-1.5">
                      <div className="flex justify-end gap-1">
                        {isEditing ? (
                          <>
                            <button
                              onClick={() => {
                                if (Object.keys(editing!.patch).length > 0) {
                                  updateM.mutate({ id, patch: editing!.patch });
                                }
                                setEditing(null);
                              }}
                              className="rounded bg-emerald-500/20 p-1.5 text-emerald-300 hover:bg-emerald-500/30"
                              title="সংরক্ষণ"
                            ><Save className="h-3.5 w-3.5" /></button>
                            <button
                              onClick={() => setEditing(null)}
                              className="rounded bg-muted p-1.5 text-foreground hover:bg-slate-600"
                              title="বাতিল"
                            ><X className="h-3.5 w-3.5" /></button>
                          </>
                        ) : (
                          <>
                            <button
                              onClick={() => setEditing({ id, patch: {} })}
                              className="rounded bg-blue-500/20 p-1.5 text-blue-300 hover:bg-blue-500/30"
                              title="এডিট"
                            ><Pencil className="h-3.5 w-3.5" /></button>
                            <button
                              onClick={() => {
                                if (confirm("নিশ্চিত মুছবেন?")) deleteM.mutate(id);
                              }}
                              className="rounded bg-red-500/20 p-1.5 text-red-300 hover:bg-red-500/30"
                              title="ডিলিট"
                            ><Trash2 className="h-3.5 w-3.5" /></button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {total > PAGE && (
        <div className="flex items-center justify-between text-xs">
          <button
            disabled={page === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            className="rounded-lg border border-border bg-muted px-3 py-1.5 text-foreground disabled:opacity-40"
          >পূর্ববর্তী</button>
          <span className="text-muted-foreground">পৃষ্ঠা {page + 1} / {Math.ceil(total / PAGE)}</span>
          <button
            disabled={(page + 1) * PAGE >= total}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-lg border border-border bg-muted px-3 py-1.5 text-foreground disabled:opacity-40"
          >পরবর্তী</button>
        </div>
      )}

      {creating && (
        <CreateModal
          table={table}
          columns={columns.length > 0 ? columns : Object.keys(creating)}
          allColumns={allColumns}
          ownerUserId={filterUserId}
          onClose={() => setCreating(null)}
          onSubmit={(values) => createM.mutate(values)}
          pending={createM.isPending}
        />
      )}
    </div>
  );
}

function CreateModal({
  table, columns, allColumns, ownerUserId, onClose, onSubmit, pending,
}: {
  table: string;
  columns: string[];
  allColumns: string[];
  ownerUserId?: string;
  onClose: () => void;
  onSubmit: (values: Record<string, unknown>) => void;
  pending: boolean;
}) {
  const [vals, setVals] = useState<Record<string, string>>({});
  const fields = columns.length > 0 ? columns : ["name", "value"];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-lg rounded-2xl border border-border bg-background p-5 text-foreground shadow-2xl">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold">নতুন {table}</h3>
          <button onClick={onClose} className="rounded p-1 text-muted-foreground hover:bg-muted"><X className="h-4 w-4" /></button>
        </div>
        {ownerUserId && (
          <div className="mb-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
            এই রেকর্ডটি নির্দিষ্ট ইউজারের নামে তৈরি হবে।
          </div>
        )}
        <div className="grid max-h-[60vh] grid-cols-1 gap-2.5 overflow-y-auto sm:grid-cols-2">
          {fields.map((f) => (
            <label key={f} className="block">
              <span className="mb-0.5 block text-[11px] text-muted-foreground">{f}</span>
              <input
                value={vals[f] ?? ""}
                onChange={(e) => setVals((v) => ({ ...v, [f]: e.target.value }))}
                className="h-9 w-full rounded-lg border border-border bg-card px-2 text-xs outline-none focus:border-amber-500"
              />
            </label>
          ))}
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <button onClick={onClose} className="rounded-lg bg-muted px-3 py-1.5 text-xs text-foreground hover:bg-muted">বাতিল</button>
          <button
            disabled={pending}
            onClick={() => {
              const cleaned: Record<string, unknown> = {};
              Object.entries(vals).forEach(([k, v]) => {
                if (v !== "" && v !== undefined) cleaned[k] = v;
              });
              if (Object.keys(cleaned).length === 0) {
                toast.error("কমপক্ষে একটি ফিল্ড পূরণ করুন");
                return;
              }
              onSubmit(cleaned);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/30 disabled:opacity-50"
          >
            {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} যোগ করুন
          </button>
        </div>
        {allColumns.length > 0 && (
          <div className="mt-3 text-[10px] text-muted-foreground">
            সম্ভাব্য কলাম: {allColumns.join(", ")}
          </div>
        )}
      </div>
    </div>
  );
}
