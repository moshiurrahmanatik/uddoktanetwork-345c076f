import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRightLeft, Loader2, Search, Send } from "lucide-react";
import { toast } from "sonner";
import {
  adminPreviewTransfer,
  adminTransferUserData,
  TRANSFERABLE_TABLES,
} from "@/lib/admin.functions";

type Target = { user_id: string; email: string | null; phone: string | null; full_name: string | null };

export function TransferDataPanel({ fromUserId, fromLabel }: { fromUserId: string; fromLabel?: string }) {
  const previewFn = useServerFn(adminPreviewTransfer);
  const transferFn = useServerFn(adminTransferUserData);

  const [toQuery, setToQuery] = useState("");
  const [target, setTarget] = useState<Target | null>(null);
  const [counts, setCounts] = useState<Record<string, number> | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set(TRANSFERABLE_TABLES as unknown as string[]));
  const [confirm, setConfirm] = useState("");

  const previewM = useMutation({
    mutationFn: () => previewFn({ data: { fromUserId, toQuery } }),
    onSuccess: (r) => {
      setTarget(r.target as Target);
      setCounts(r.counts);
      toast.success("টার্গেট পাওয়া গেছে");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const transferM = useMutation({
    mutationFn: () =>
      transferFn({
        data: {
          fromUserId,
          toQuery,
          tables: Array.from(picked),
          confirm,
        },
      }),
    onSuccess: (r) => {
      const total = Object.values(r.transferred).reduce((s, n) => s + n, 0);
      toast.success(`স্থানান্তর সম্পন্ন — ${total} টি রেকর্ড`);
      setConfirm("");
      setTarget(null);
      setCounts(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const togglePick = (t: string) => {
    setPicked((p) => {
      const n = new Set(p);
      if (n.has(t)) n.delete(t); else n.add(t);
      return n;
    });
  };

  const totalPreview = counts ? Array.from(picked).reduce((s, t) => s + (counts[t] ?? 0), 0) : 0;

  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <h2 className="mb-1 inline-flex items-center gap-2 text-base font-semibold text-foreground">
        <ArrowRightLeft className="h-4 w-4 text-amber-400" /> ডাটা স্থানান্তর
      </h2>
      <p className="mb-3 text-[11px] text-muted-foreground">
        <span className="text-amber-300">{fromLabel ?? fromUserId}</span> থেকে অন্য একাউন্টে সব রেকর্ড সরান (user_id রি-পয়েন্ট করা হয়)।
        ওয়ালেট/রোল/নোটিফিকেশন স্থানান্তর হবে না।
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <input
          value={toQuery}
          onChange={(e) => setToQuery(e.target.value)}
          placeholder="টার্গেট ইমেইল বা ফোন (যেমন 01716332528)"
          className="h-9 flex-1 min-w-[220px] rounded-lg border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-amber-500"
        />
        <button
          onClick={() => previewM.mutate()}
          disabled={!toQuery.trim() || previewM.isPending}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-500/20 px-3 py-2 text-xs font-semibold text-blue-300 hover:bg-blue-500/30 disabled:opacity-50"
        >
          {previewM.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
          প্রিভিউ
        </button>
      </div>

      {target && counts && (
        <div className="mt-4 space-y-3">
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
            টার্গেট: <b>{target.full_name ?? target.email ?? target.phone}</b>
            <span className="text-emerald-300/70"> · {target.email ?? "—"} · {target.phone ?? "—"}</span>
          </div>

          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {(TRANSFERABLE_TABLES as unknown as string[]).map((t) => {
              const n = counts[t] ?? 0;
              const on = picked.has(t);
              return (
                <label
                  key={t}
                  className={`flex cursor-pointer items-center justify-between rounded-lg border px-2.5 py-1.5 text-[11px] ${
                    on ? "border-amber-500/40 bg-amber-500/10 text-amber-200" : "border-border bg-background text-muted-foreground"
                  } ${n === 0 ? "opacity-50" : ""}`}
                >
                  <span className="flex items-center gap-1.5">
                    <input type="checkbox" checked={on} onChange={() => togglePick(t)} className="accent-amber-500" />
                    {t}
                  </span>
                  <span className="font-mono text-foreground">{n}</span>
                </label>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2.5">
            <span className="text-xs text-red-200">
              নিশ্চিতকরণ: <b>TRANSFER</b> লিখুন · মোট {totalPreview} রেকর্ড সরবে
            </span>
            <input
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="TRANSFER"
              className="h-8 w-36 rounded-md border border-red-500/40 bg-background px-2 text-xs text-foreground outline-none"
            />
            <button
              onClick={() => {
                if (confirm !== "TRANSFER") return toast.error("TRANSFER লিখুন");
                if (!window.confirm(`নিশ্চিত? ${totalPreview} টি রেকর্ড সরানো হবে এবং ফেরানো যাবে না।`)) return;
                transferM.mutate();
              }}
              disabled={transferM.isPending || totalPreview === 0 || confirm !== "TRANSFER"}
              className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-red-500/20 px-3 py-2 text-xs font-semibold text-red-200 hover:bg-red-500/30 disabled:opacity-50"
            >
              {transferM.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
              স্থানান্তর করুন
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
