import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  CheckCircle2, ChevronLeft, ChevronRight, Filter, Loader2, Pencil, Plus, RefreshCw,
  Save, Search, Trash2, X, XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  ADMIN_TABLES, adminBulkDeleteRows, adminCreateRow, adminDeleteRow,
  adminListRows, adminUpdateRow,
} from "@/lib/admin.functions";
import { type FieldSchema, type TableSchema, getSchema } from "./feature-schemas";

interface Props {
  filterUserId: string;
  table: (typeof ADMIN_TABLES)[number];
  fallbackTitle?: string;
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

function formatCell(v: unknown, f: FieldSchema): React.ReactNode {
  if (v == null || v === "") return <span className="text-slate-600">—</span>;
  if (f.type === "boolean") {
    return v ? (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
        <CheckCircle2 className="h-3 w-3" /> হ্যাঁ
      </span>
    ) : (
      <span className="inline-flex items-center gap-1 rounded-full bg-slate-700/40 px-2 py-0.5 text-[10px] font-semibold text-slate-400">
        <XCircle className="h-3 w-3" /> না
      </span>
    );
  }
  if (f.type === "select" && f.options) {
    const opt = f.options.find((o) => o.value === String(v));
    const color =
      String(v) === "completed" || String(v) === "approved" || String(v) === "active"
        ? "bg-emerald-500/15 text-emerald-300"
        : String(v) === "pending" || String(v) === "new" || String(v) === "draft"
        ? "bg-amber-500/15 text-amber-300"
        : String(v) === "cancelled" || String(v) === "rejected" || String(v) === "closed"
        ? "bg-red-500/15 text-red-300"
        : "bg-blue-500/15 text-blue-300";
    return (
      <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${color}`}>
        {opt?.label ?? String(v)}
      </span>
    );
  }
  if (f.currency) {
    const n = Number(v);
    if (isFinite(n)) {
      return (
        <span className={`font-semibold ${n < 0 ? "text-red-300" : "text-slate-100"}`}>
          ৳{n.toLocaleString("bn-BD")}
        </span>
      );
    }
  }
  return <span className="text-slate-200">{String(v)}</span>;
}

export function FeatureBrowser({ filterUserId, table, fallbackTitle }: Props) {
  const schema: TableSchema | undefined = getSchema(table);
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [modal, setModal] = useState<
    | { mode: "create"; values: Record<string, unknown> }
    | { mode: "edit"; id: string; values: Record<string, unknown> }
    | null
  >(null);
  const PAGE = 25;

  const list = useServerFn(adminListRows);
  const update = useServerFn(adminUpdateRow);
  const remove = useServerFn(adminDeleteRow);
  const bulkRemove = useServerFn(adminBulkDeleteRows);
  const create = useServerFn(adminCreateRow);
  const qc = useQueryClient();

  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["fb-rows", table, filterUserId, page],
    queryFn: () =>
      unwrap(list({ data: { table, userId: filterUserId, limit: PAGE, offset: page * PAGE } })),
    retry: false,
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ["fb-rows", table] });

  const updateM = useMutation({
    mutationFn: (vars: { id: string; patch: Record<string, unknown> }) =>
      unwrap(update({ data: { table, id: vars.id, patch: vars.patch } })),
    onSuccess: () => { toast.success("সফলভাবে আপডেট হয়েছে"); setModal(null); invalidate(); },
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
    onSuccess: () => { toast.success("নতুন রেকর্ড যোগ হয়েছে"); setModal(null); invalidate(); },
    onError: (e: Error) => toast.error(e.message),
  });

  const allRows = (data?.rows ?? []) as Record<string, unknown>[];
  const total = data?.count ?? 0;

  const listFields: FieldSchema[] = useMemo(() => {
    if (schema) return schema.fields.filter((f) => f.inList);
    if (allRows.length === 0) return [];
    return Object.keys(allRows[0])
      .filter((k) => !["id", "user_id", "created_at", "updated_at"].includes(k))
      .slice(0, 6)
      .map((k) => ({ key: k, label: k, type: "text" as const, inList: true, inCreate: true, inEdit: true }));
  }, [schema, allRows]);

  const statusField = schema?.fields.find((f) => f.key === "status" && f.type === "select");

  const rows = useMemo(() => {
    let r = allRows;
    if (statusFilter && statusField) {
      r = r.filter((x) => String(x[statusField.key] ?? "") === statusFilter);
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      const keys = schema?.searchKeys?.length ? schema.searchKeys : Object.keys(r[0] ?? {});
      r = r.filter((x) =>
        keys.some((k) => String(x[k] ?? "").toLowerCase().includes(q))
      );
    }
    return r;
  }, [allRows, search, statusFilter, schema, statusField]);

  const allSelected = rows.length > 0 && rows.every((r) => selected.has(String(r.id)));
  const toggleAll = () => {
    setSelected((s) => {
      const next = new Set(s);
      if (allSelected) rows.forEach((r) => next.delete(String(r.id)));
      else rows.forEach((r) => next.add(String(r.id)));
      return next;
    });
  };

  const startCreate = () => {
    if (!schema) {
      setModal({ mode: "create", values: {} });
      return;
    }
    const v: Record<string, unknown> = {};
    schema.fields.filter((f) => f.inCreate).forEach((f) => {
      v[f.key] = f.type === "boolean" ? false : "";
    });
    setModal({ mode: "create", values: v });
  };

  const startEdit = (row: Record<string, unknown>) => {
    const v: Record<string, unknown> = {};
    if (schema) {
      schema.fields.filter((f) => f.inEdit).forEach((f) => (v[f.key] = row[f.key] ?? ""));
    } else {
      Object.keys(row).forEach((k) => {
        if (!["id", "user_id", "created_at", "updated_at"].includes(k)) v[k] = row[k] ?? "";
      });
    }
    setModal({ mode: "edit", id: String(row.id), values: v });
  };

  const title = schema?.title ?? fallbackTitle ?? table;

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-950/40 p-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-sm font-semibold text-white">{title}</h3>
          <p className="text-[11px] text-slate-400">
            মোট <span className="font-semibold text-amber-300">{total.toLocaleString("bn-BD")}</span> টি রেকর্ড
            {search || statusFilter ? (
              <> · ফিল্টার করা: <span className="text-emerald-300">{rows.length}</span></>
            ) : null}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="সার্চ করুন..."
              className="h-9 w-44 rounded-lg border border-slate-700 bg-slate-900 pl-8 pr-2 text-xs text-slate-100 outline-none focus:border-amber-500 sm:w-56"
            />
          </div>
          {statusField && (
            <div className="relative">
              <Filter className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-9 rounded-lg border border-slate-700 bg-slate-900 pl-7 pr-2 text-xs text-slate-100 outline-none focus:border-amber-500"
              >
                <option value="">সব অবস্থা</option>
                {statusField.options?.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
          )}
          <button
            onClick={() => refetch()}
            className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 text-xs text-slate-300 hover:bg-slate-800"
            title="রিফ্রেশ"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`} />
          </button>
          {selected.size > 0 && (
            <button
              onClick={() => {
                if (confirm(`${selected.size} টি রেকর্ড মুছবেন?`)) bulkM.mutate(Array.from(selected));
              }}
              className="inline-flex h-9 items-center gap-1 rounded-lg bg-red-500/20 px-3 text-xs font-semibold text-red-300 hover:bg-red-500/30"
            >
              <Trash2 className="h-3.5 w-3.5" /> {selected.size} টি মুছুন
            </button>
          )}
          <button
            onClick={startCreate}
            className="inline-flex h-9 items-center gap-1 rounded-lg bg-emerald-500/20 px-3 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/30"
          >
            <Plus className="h-3.5 w-3.5" /> নতুন
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-300">
          {(error as Error).message}
        </div>
      )}

      {/* Table — desktop */}
      <div className="hidden overflow-x-auto rounded-xl border border-slate-800 md:block">
        {isLoading ? (
          <div className="p-10 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin text-amber-400" /></div>
        ) : rows.length === 0 ? (
          <EmptyState onCreate={startCreate} />
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-900/70 text-[11px] uppercase tracking-wide text-slate-400">
              <tr>
                <th className="w-8 px-3 py-2.5">
                  <input type="checkbox" checked={allSelected} onChange={toggleAll} className="accent-amber-500" />
                </th>
                {listFields.map((f) => (
                  <th key={f.key} className="px-3 py-2.5 font-semibold">{f.label}</th>
                ))}
                <th className="px-3 py-2.5 text-right font-semibold">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {rows.map((row) => {
                const id = String(row.id);
                const isSel = selected.has(id);
                return (
                  <tr key={id} className={`${isSel ? "bg-amber-500/5" : "bg-slate-950/30"} transition-colors hover:bg-slate-900/60`}>
                    <td className="px-3 py-2">
                      <input
                        type="checkbox"
                        checked={isSel}
                        onChange={() => {
                          setSelected((s) => {
                            const n = new Set(s);
                            if (n.has(id)) n.delete(id); else n.add(id);
                            return n;
                          });
                        }}
                        className="accent-amber-500"
                      />
                    </td>
                    {listFields.map((f) => (
                      <td key={f.key} className="max-w-[200px] truncate px-3 py-2" title={String(row[f.key] ?? "")}>
                        {formatCell(row[f.key], f)}
                      </td>
                    ))}
                    <td className="px-3 py-2">
                      <div className="flex justify-end gap-1.5">
                        <button
                          onClick={() => startEdit(row)}
                          className="rounded-md bg-blue-500/15 p-1.5 text-blue-300 hover:bg-blue-500/30"
                          title="এডিট"
                        ><Pencil className="h-3.5 w-3.5" /></button>
                        <button
                          onClick={() => { if (confirm("নিশ্চিত মুছবেন?")) deleteM.mutate(id); }}
                          className="rounded-md bg-red-500/15 p-1.5 text-red-300 hover:bg-red-500/30"
                          title="ডিলিট"
                        ><Trash2 className="h-3.5 w-3.5" /></button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Cards — mobile */}
      <div className="space-y-2 md:hidden">
        {isLoading ? (
          <div className="p-10 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin text-amber-400" /></div>
        ) : rows.length === 0 ? (
          <EmptyState onCreate={startCreate} />
        ) : rows.map((row) => {
          const id = String(row.id);
          const isSel = selected.has(id);
          const primary = listFields[0];
          return (
            <div key={id} className={`rounded-xl border ${isSel ? "border-amber-500/40 bg-amber-500/5" : "border-slate-800 bg-slate-950/40"} p-3`}>
              <div className="mb-2 flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold text-white">
                    {primary ? String(row[primary.key] ?? "—") : id.slice(0, 8)}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={isSel}
                  onChange={() => {
                    setSelected((s) => {
                      const n = new Set(s);
                      if (n.has(id)) n.delete(id); else n.add(id);
                      return n;
                    });
                  }}
                  className="mt-1 accent-amber-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px]">
                {listFields.slice(1, 5).map((f) => (
                  <div key={f.key} className="min-w-0">
                    <div className="text-[10px] uppercase text-slate-500">{f.label}</div>
                    <div className="truncate">{formatCell(row[f.key], f)}</div>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex justify-end gap-2">
                <button onClick={() => startEdit(row)} className="inline-flex items-center gap-1 rounded-md bg-blue-500/15 px-2.5 py-1 text-[11px] text-blue-300">
                  <Pencil className="h-3 w-3" /> এডিট
                </button>
                <button
                  onClick={() => { if (confirm("নিশ্চিত মুছবেন?")) deleteM.mutate(id); }}
                  className="inline-flex items-center gap-1 rounded-md bg-red-500/15 px-2.5 py-1 text-[11px] text-red-300"
                >
                  <Trash2 className="h-3 w-3" /> ডিলিট
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Pagination */}
      {total > PAGE && (
        <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/40 px-3 py-2 text-xs">
          <button
            disabled={page === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-3 py-1.5 text-slate-200 disabled:opacity-40"
          ><ChevronLeft className="h-3.5 w-3.5" /> পূর্ববর্তী</button>
          <span className="text-slate-400">পৃষ্ঠা {page + 1} / {Math.ceil(total / PAGE)}</span>
          <button
            disabled={(page + 1) * PAGE >= total}
            onClick={() => setPage((p) => p + 1)}
            className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-3 py-1.5 text-slate-200 disabled:opacity-40"
          >পরবর্তী <ChevronRight className="h-3.5 w-3.5" /></button>
        </div>
      )}

      {modal && (
        <RecordModal
          mode={modal.mode}
          schema={schema}
          initial={modal.values}
          onClose={() => setModal(null)}
          pending={createM.isPending || updateM.isPending}
          onSubmit={(values) => {
            if (modal.mode === "create") createM.mutate(values);
            else updateM.mutate({ id: modal.id, patch: values });
          }}
        />
      )}
    </div>
  );
}

function EmptyState({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="space-y-3 p-10 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-800">
        <Plus className="h-5 w-5 text-slate-500" />
      </div>
      <div className="text-xs text-slate-400">কোনো রেকর্ড পাওয়া যায়নি।</div>
      <button
        onClick={onCreate}
        className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 px-3 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/30"
      >
        <Plus className="h-3 w-3" /> প্রথম রেকর্ড যোগ করুন
      </button>
    </div>
  );
}

function RecordModal({
  mode, schema, initial, onClose, onSubmit, pending,
}: {
  mode: "create" | "edit";
  schema: TableSchema | undefined;
  initial: Record<string, unknown>;
  onClose: () => void;
  onSubmit: (values: Record<string, unknown>) => void;
  pending: boolean;
}) {
  const [vals, setVals] = useState<Record<string, unknown>>(initial);

  const fields: FieldSchema[] = schema
    ? schema.fields.filter((f) => (mode === "create" ? f.inCreate : f.inEdit))
    : Object.keys(initial).map((k) => ({
        key: k, label: k, type: "text" as const, inList: true, inCreate: true, inEdit: true,
      }));

  const handleSubmit = () => {
    const cleaned: Record<string, unknown> = {};
    Object.entries(vals).forEach(([k, v]) => {
      if (v === "" || v == null) return;
      const f = fields.find((x) => x.key === k);
      if (f?.type === "number") {
        const n = Number(v);
        if (!isNaN(n)) cleaned[k] = n;
      } else if (f?.type === "boolean") {
        cleaned[k] = Boolean(v);
      } else {
        cleaned[k] = v;
      }
    });
    if (Object.keys(cleaned).length === 0) {
      toast.error("কমপক্ষে একটি ফিল্ড পূরণ করুন");
      return;
    }
    onSubmit(cleaned);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm">
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/60 px-5 py-3">
          <div>
            <h3 className="text-sm font-semibold">
              {mode === "create" ? "নতুন রেকর্ড যোগ" : "রেকর্ড সম্পাদনা"}
              {schema && <span className="ml-2 text-slate-400">— {schema.title}</span>}
            </h3>
            <p className="text-[11px] text-slate-500">
              {mode === "create"
                ? "এই ইউজারের নামে রেকর্ডটি তৈরি হবে।"
                : "শুধু পরিবর্তিত ফিল্ডগুলো সংরক্ষণ হবে।"}
            </p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid max-h-[65vh] grid-cols-1 gap-3 overflow-y-auto p-5 sm:grid-cols-2">
          {fields.map((f) => (
            <FieldInput
              key={f.key}
              field={f}
              value={vals[f.key]}
              onChange={(v) => setVals((s) => ({ ...s, [f.key]: v }))}
            />
          ))}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-800 bg-slate-900/40 px-5 py-3">
          <button onClick={onClose} className="rounded-lg bg-slate-800 px-4 py-2 text-xs text-slate-300 hover:bg-slate-700">
            বাতিল
          </button>
          <button
            disabled={pending}
            onClick={handleSubmit}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/20 px-4 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/30 disabled:opacity-50"
          >
            {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            {mode === "create" ? "যোগ করুন" : "সংরক্ষণ"}
          </button>
        </div>
      </div>
    </div>
  );
}

function FieldInput({
  field, value, onChange,
}: {
  field: FieldSchema;
  value: unknown;
  onChange: (v: unknown) => void;
}) {
  const labelEl = (
    <span className="mb-1 block text-[11px] font-medium text-slate-400">{field.label}</span>
  );
  const cls = "w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 outline-none focus:border-amber-500";

  if (field.type === "textarea") {
    return (
      <label className="block sm:col-span-2">
        {labelEl}
        <textarea
          rows={3}
          value={String(value ?? "")}
          onChange={(e) => onChange(e.target.value)}
          className={cls}
          placeholder={field.placeholder}
        />
      </label>
    );
  }
  if (field.type === "boolean") {
    return (
      <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2">
        <input
          type="checkbox"
          checked={Boolean(value)}
          onChange={(e) => onChange(e.target.checked)}
          className="h-4 w-4 accent-amber-500"
        />
        <span className="text-xs text-slate-200">{field.label}</span>
      </label>
    );
  }
  if (field.type === "select") {
    return (
      <label className="block">
        {labelEl}
        <select value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} className={cls}>
          <option value="">— নির্বাচন —</option>
          {field.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </label>
    );
  }
  if (field.type === "number") {
    return (
      <label className="block">
        {labelEl}
        <input
          type="number"
          value={value == null ? "" : String(value)}
          onChange={(e) => onChange(e.target.value)}
          className={cls}
          placeholder={field.placeholder}
        />
      </label>
    );
  }
  if (field.type === "date") {
    return (
      <label className="block">
        {labelEl}
        <input
          type="date"
          value={String(value ?? "").slice(0, 10)}
          onChange={(e) => onChange(e.target.value)}
          className={cls}
        />
      </label>
    );
  }
  if (field.type === "readonly") {
    return (
      <label className="block">
        {labelEl}
        <div className="rounded-lg border border-slate-800 bg-slate-900/40 px-3 py-2 text-xs text-slate-300">
          {String(value ?? "—")}
        </div>
      </label>
    );
  }
  return (
    <label className="block">
      {labelEl}
      <input
        type="text"
        value={String(value ?? "")}
        onChange={(e) => onChange(e.target.value)}
        className={cls}
        placeholder={field.placeholder}
      />
    </label>
  );
}
