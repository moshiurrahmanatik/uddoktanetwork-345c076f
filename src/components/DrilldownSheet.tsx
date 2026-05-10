import { useEffect, useState } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { supabase } from "@/integrations/supabase/client";
import { Link } from "@tanstack/react-router";
import { ExternalLink, Loader2 } from "lucide-react";

export type DrillFilter =
  | { kind: "tax"; status?: "paid" | "due" | "all" }
  | { kind: "voter"; ward?: string; gender?: "m" | "f" | "o" }
  | { kind: "birth"; ward?: string }
  | { kind: "ledger"; date?: string };

const tk = (n: number) => "৳ " + Math.round(Number(n || 0)).toLocaleString("bn-BD");
const bn = (n: number) => Number(n || 0).toLocaleString("bn-BD");

export function DrilldownSheet({
  open, onOpenChange, filter, title,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  filter: DrillFilter | null;
  title: string;
}) {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    if (!open || !filter) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        let data: any[] = [];
        let count = 0;
        if (filter.kind === "tax") {
          let q = supabase.from("tax_records")
            .select("id,taxpayer_name,father_name,ward,holding_no,total_tax,paid_amount,due_amount,nid,mobile", { count: "exact" })
            .order("due_amount", { ascending: false })
            .limit(200);
          if (filter.status === "paid") q = q.eq("due_amount", 0).gt("paid_amount", 0);
          else if (filter.status === "due") q = q.gt("due_amount", 0);
          const r = await q;
          data = r.data ?? [];
          count = r.count ?? 0;
        } else if (filter.kind === "voter") {
          let q: any = supabase.from("voter_records")
            .select("id,name,father_name,mother_name,nid,address,area", { count: "exact" })
            .limit(200);
          if (filter.ward) q = q.eq("ward", filter.ward);
          if (filter.gender === "m") q = q.or("gender.ilike.m%,gender.ilike.%পুরুষ%");
          else if (filter.gender === "f") q = q.or("gender.ilike.f%,gender.ilike.%মহিলা%,gender.ilike.%নারী%");
          const r = await q;
          data = r.data ?? [];
          count = r.count ?? 0;
        } else if (filter.kind === "birth") {
          let q = supabase.from("birth_records")
            .select("id,name,father_name,mother_name,ward,brn,date_of_birth", { count: "exact" })
            .limit(200);
          if (filter.ward) q = q.eq("ward", filter.ward);
          const r = await q;
          data = r.data ?? [];
          count = r.count ?? 0;
        } else if (filter.kind === "ledger") {
          let q = supabase.from("ledger_entries")
            .select("id,entry_date,kind,label,customer_name,customer_fee,govt_fee,expense_amount,quantity,paid", { count: "exact" })
            .order("entry_date", { ascending: false })
            .limit(200);
          if (filter.date) q = q.eq("entry_date", filter.date);
          const r = await q;
          data = r.data ?? [];
          count = r.count ?? 0;
        }
        if (cancelled) return;
        setRows(data);
        setTotal(count);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [open, filter]);

  const linkFor = (r: any): { to: any; params?: any } | null => {
    if (!filter) return null;
    if (filter.kind === "tax" || filter.kind === "voter") {
      if (r.nid) return { to: "/citizen/$nid", params: { nid: String(r.nid) } };
    }
    return null;
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-2xl">
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription>
            {loading ? "লোড হচ্ছে…" : `${bn(total)} রেকর্ড — সর্বোচ্চ ২০০টি দেখানো হচ্ছে`}
          </SheetDescription>
        </SheetHeader>

        {loading ? (
          <div className="flex items-center justify-center py-16 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
        ) : rows.length === 0 ? (
          <div className="py-16 text-center text-sm text-muted-foreground">কোনো রেকর্ড পাওয়া যায়নি</div>
        ) : (
          <div className="mt-4 divide-y rounded-xl border">
            {rows.map((r) => {
              const link = linkFor(r);
              const Inner = (
                <div className="flex items-start justify-between gap-3 p-3 hover:bg-muted/40">
                  <div className="min-w-0 flex-1">
                    {filter?.kind === "tax" && (
                      <>
                        <div className="truncate text-sm font-semibold">{r.taxpayer_name || "—"}</div>
                        <div className="truncate text-xs text-muted-foreground">
                          পিতা: {r.father_name || "—"} · ওয়ার্ড {r.ward || "—"} · হোল্ডিং {r.holding_no || "—"}
                        </div>
                        <div className="mt-1 flex flex-wrap gap-2 text-[11px]">
                          <span className="rounded bg-muted px-1.5 py-0.5">মোট {tk(r.total_tax)}</span>
                          <span className="rounded bg-success/10 px-1.5 py-0.5 text-success">আদায় {tk(r.paid_amount)}</span>
                          <span className="rounded bg-destructive/10 px-1.5 py-0.5 text-destructive">বকেয়া {tk(r.due_amount)}</span>
                        </div>
                      </>
                    )}
                    {filter?.kind === "voter" && (
                      <>
                        <div className="truncate text-sm font-semibold">{r.name || "—"}</div>
                        <div className="truncate text-xs text-muted-foreground">
                          পিতা: {r.father_name || "—"} · মাতা: {r.mother_name || "—"}
                        </div>
                        <div className="truncate text-[11px] text-muted-foreground">
                          এলাকা {r.area || r.ward || "—"} · NID {r.nid || "—"}
                        </div>
                      </>
                    )}
                    {filter?.kind === "birth" && (
                      <>
                        <div className="truncate text-sm font-semibold">{r.name || "—"}</div>
                        <div className="truncate text-xs text-muted-foreground">
                          পিতা: {r.father_name || "—"} · মাতা: {r.mother_name || "—"}
                        </div>
                        <div className="truncate text-[11px] text-muted-foreground">
                          ওয়ার্ড {r.ward || "—"} · BRN {r.brn || "—"} · জন্ম {r.date_of_birth || "—"}
                        </div>
                      </>
                    )}
                    {filter?.kind === "ledger" && (
                      <>
                        <div className="truncate text-sm font-semibold">{r.label || r.kind}</div>
                        <div className="truncate text-xs text-muted-foreground">
                          {r.entry_date} · {r.customer_name || "—"}
                        </div>
                        <div className="mt-1 flex flex-wrap gap-2 text-[11px]">
                          {r.kind === "service" ? (
                            <>
                              <span className="rounded bg-muted px-1.5 py-0.5">গ্রাহক {tk(r.customer_fee)}</span>
                              <span className="rounded bg-muted px-1.5 py-0.5">সরকারি {tk(r.govt_fee)}</span>
                              <span className="rounded bg-muted px-1.5 py-0.5">×{bn(r.quantity)}</span>
                            </>
                          ) : (
                            <span className="rounded bg-destructive/10 px-1.5 py-0.5 text-destructive">খরচ {tk(r.expense_amount)}</span>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                  {link && <ExternalLink className="h-4 w-4 shrink-0 text-primary" />}
                </div>
              );
              return link ? (
                <Link key={r.id} to={link.to} params={link.params} onClick={() => onOpenChange(false)} className="block">
                  {Inner}
                </Link>
              ) : (
                <div key={r.id}>{Inner}</div>
              );
            })}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
