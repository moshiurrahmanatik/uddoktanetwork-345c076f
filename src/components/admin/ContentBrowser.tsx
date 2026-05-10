import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Pencil, Save, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { ADMIN_TABLES, adminDeleteRow, adminListRows, adminUpdateRow } from "@/lib/admin.functions";

const HIDE_COLS = new Set(["id", "user_id", "created_at", "updated_at"]);

interface Props {
  filterUserId?: string;
}

export function ContentBrowser({ filterUserId }: Props) {
  const [table, setTable] = useState<(typeof ADMIN_TABLES)[number]>("applications");
  const [page, setPage] = useState(0);
  const PAGE = 25;

  const list = useServerFn(adminListRows);
  const update = useServerFn(adminUpdateRow);
  const remove = useServerFn(adminDeleteRow);
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["admin-rows", table, filterUserId, page],
    queryFn: () =>
      list({
        data: { table, userId: filterUserId, limit: PAGE, offset: page * PAGE },
      }),
  });

  const updateM = useMutation({
    mutationFn: (vars: { id: string; patch: Record<string, unknown> }) =>
      update({ data: { table, id: vars.id, patch: vars.patch } }),
    onSuccess: () => {
      toast.success("আপডেট হয়েছে");
      qc.invalidateQueries({ queryKey: ["admin-rows"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteM = useMutation({
    mutationFn: (id: string) => remove({ data: { table, id } }),
    onSuccess: () => {
      toast.success("মুছে ফেলা হয়েছে");
      qc.invalidateQueries({ queryKey: ["admin-rows"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const rows = data?.rows ?? [];
  const total = data?.count ?? 0;
  const columns = useMemo(() => {
    if (rows.length === 0) return [];
    return Object.keys(rows[0] as object).filter((c) => !HIDE_COLS.has(c));
  }, [rows]);

  const [editing, setEditing] = useState<{ id: string; patch: Record<string, unknown> } | null>(null);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-base font-semibold text-white">কন্টেন্ট ব্রাউজার</h2>
        <select
          value={table}
          onChange={(e) => {
            setTable(e.target.value as (typeof ADMIN_TABLES)[number]);
            setPage(0);
          }}
          className="h-9 rounded-lg border border-slate-700 bg-slate-950 px-3 text-xs text-slate-100 outline-none focus:border-amber-500"
        >
          {ADMIN_TABLES.map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
        <span className="text-xs text-slate-400">
          {filterUserId ? "এই ইউজারের" : "সব ইউজারের"} · মোট {total.toLocaleString("bn-BD")}
        </span>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-800">
        {isLoading ? (
          <div className="p-10 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin text-amber-400" /></div>
        ) : rows.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-400">কোনো রেকর্ড নেই।</div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-900 text-[11px] uppercase text-slate-400">
              <tr>
                {columns.map((c) => <th key={c} className="px-2 py-2">{c}</th>)}
                <th className="px-2 py-2 text-right">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {rows.map((r: any) => {
                const row = r as Record<string, unknown>;
                const isEditing = editing?.id === row.id;
                return (
                  <tr key={String(row.id)} className="bg-slate-950/40 hover:bg-slate-900/60">
                    {columns.map((c) => (
                      <td key={c} className="max-w-[220px] truncate px-2 py-1.5 text-slate-200">
                        {isEditing ? (
                          <input
                            defaultValue={String(row[c] ?? "")}
                            onChange={(e) => {
                              setEditing({
                                id: editing!.id,
                                patch: { ...editing!.patch, [c]: e.target.value },
                              });
                            }}
                            className="h-7 w-full rounded border border-slate-700 bg-slate-950 px-1.5 text-xs"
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
                                updateM.mutate({ id: editing!.id, patch: editing!.patch });
                                setEditing(null);
                              }}
                              className="rounded bg-emerald-500/20 p-1.5 text-emerald-300 hover:bg-emerald-500/30"
                              title="সংরক্ষণ"
                            ><Save className="h-3.5 w-3.5" /></button>
                            <button
                              onClick={() => setEditing(null)}
                              className="rounded bg-slate-700 p-1.5 text-slate-300 hover:bg-slate-600"
                              title="বাতিল"
                            ><X className="h-3.5 w-3.5" /></button>
                          </>
                        ) : (
                          <>
                            <button
                              onClick={() => setEditing({ id: String(row.id), patch: {} })}
                              className="rounded bg-blue-500/20 p-1.5 text-blue-300 hover:bg-blue-500/30"
                              title="এডিট"
                            ><Pencil className="h-3.5 w-3.5" /></button>
                            <button
                              onClick={() => {
                                if (confirm("নিশ্চিত মুছবেন?")) deleteM.mutate(String(row.id));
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
            className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-slate-200 disabled:opacity-40"
          >পূর্ববর্তী</button>
          <span className="text-slate-400">পৃষ্ঠা {page + 1} / {Math.ceil(total / PAGE)}</span>
          <button
            disabled={(page + 1) * PAGE >= total}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-slate-200 disabled:opacity-40"
          >পরবর্তী</button>
        </div>
      )}
    </div>
  );
}
