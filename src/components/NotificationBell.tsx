import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { BellRing, CheckCheck, Trash2, Loader2, X, ExternalLink, Calendar, Tag, Info, FileText, User as UserIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type Notification = {
  id: string;
  user_id: string;
  title: string;
  body: string | null;
  type: string;
  link: string | null;
  read_at: string | null;
  created_at: string;
};

type RelatedData =
  | { kind: "voter"; data: any }
  | { kind: "upload"; data: any }
  | { kind: "application"; data: any }
  | { kind: "recharge"; data: any }
  | { kind: "storage"; data: any }
  | { kind: "shop_sale"; data: any }
  | { kind: "shop_product"; data: any }
  | { kind: "shop_expense"; data: any }
  | { kind: "shop_supplier"; data: any }
  | null;

export function NotificationBell() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(false);
  const popRef = useRef<HTMLDivElement>(null);
  const [detail, setDetail] = useState<Notification | null>(null);
  const [related, setRelated] = useState<RelatedData>(null);
  const [relatedLoading, setRelatedLoading] = useState(false);

  const unread = items.filter((n) => !n.read_at).length;

  const markOne = async (id: string) => {
    await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id);
  };

  const fetchRelated = async (n: Notification) => {
    setRelated(null);
    if (!n.link) return;
    setRelatedLoading(true);
    try {
      const citizenMatch = n.link.match(/^\/citizen\/([^/?#]+)/);
      if (citizenMatch) {
        const nid = decodeURIComponent(citizenMatch[1]);
        const { data } = await supabase
          .from("voter_records")
          .select("name,father_name,mother_name,nid,date_of_birth,address,area,occupation")
          .eq("nid", nid)
          .maybeSingle();
        if (data) { setRelated({ kind: "voter", data }); return; }
      }
      if (n.link.startsWith("/applications")) {
        const { data } = await supabase
          .from("applications")
          .select("id,applicant_name,app_type,custom_type,status,customer_fee,paid,created_at,tracking_no")
          .order("created_at", { ascending: false }).limit(1).maybeSingle();
        if (data) { setRelated({ kind: "application", data }); return; }
      }
      if (n.link.startsWith("/recharge")) {
        const { data } = await supabase
          .from("recharge_requests")
          .select("amount,status,method,reference,admin_notes,created_at,reviewed_at")
          .order("created_at", { ascending: false }).limit(1).maybeSingle();
        if (data) { setRelated({ kind: "recharge", data }); return; }
      }
      if (n.link.startsWith("/storage-upgrade")) {
        const { data } = await supabase
          .from("storage_upgrade_requests")
          .select("requested_mb,approved_mb,status,reason,admin_notes,created_at,reviewed_at,current_limit_mb")
          .order("created_at", { ascending: false }).limit(1).maybeSingle();
        if (data) { setRelated({ kind: "storage", data }); return; }
      }
      if (n.link.startsWith("/upload") || n.link.startsWith("/m/upload")) {
        const { data } = await supabase
          .from("uploads")
          .select("file_name,kind,record_count,area,uploaded_at")
          .order("uploaded_at", { ascending: false }).limit(1).maybeSingle();
        if (data) { setRelated({ kind: "upload", data }); return; }
      }
      // Shop account links
      if (n.link.startsWith("/shop/sales") || n.link.startsWith("/shop/dues")) {
        const { data } = await supabase
          .from("shop_sales")
          .select("customer_name,customer_phone,total,paid,due,payment_method,sale_date,created_at")
          .order("created_at", { ascending: false }).limit(1).maybeSingle();
        if (data) { setRelated({ kind: "shop_sale", data }); return; }
      }
      if (n.link.startsWith("/shop/products")) {
        const { data } = await supabase
          .from("shop_products")
          .select("name,category,unit,sell_price,cost_price,stock,min_stock,active")
          .order("updated_at", { ascending: false }).limit(1).maybeSingle();
        if (data) { setRelated({ kind: "shop_product", data }); return; }
      }
      if (n.link.startsWith("/shop/expenses")) {
        const { data } = await supabase
          .from("shop_expenses")
          .select("category,description,amount,expense_date,created_at")
          .order("created_at", { ascending: false }).limit(1).maybeSingle();
        if (data) { setRelated({ kind: "shop_expense", data }); return; }
      }
      if (n.link.startsWith("/shop/suppliers")) {
        const { data } = await supabase
          .from("shop_suppliers")
          .select("name,phone,address,due_amount,notes")
          .order("updated_at", { ascending: false }).limit(1).maybeSingle();
        if (data) { setRelated({ kind: "shop_supplier", data }); return; }
      }
    } finally {
      setRelatedLoading(false);
    }
  };

  const openDetail = (n: Notification) => {
    setDetail(n);
    setOpen(false);
    if (!n.read_at) void markOne(n.id);
    void fetchRelated(n);
  };

  const load = async () => {
    if (!user) return;
    setLoading(true);
    const { data } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(30);
    setItems((data ?? []) as Notification[]);
    setLoading(false);
  };

  useEffect(() => {
    if (!user) { setItems([]); return; }
    load();
    const ch = supabase
      .channel(`notif-${user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` },
        (payload) => {
          if (payload.eventType === "INSERT") {
            const n = payload.new as Notification;
            setItems((prev) => [n, ...prev].slice(0, 30));
            toast(n.title, { description: n.body ?? undefined });
          } else if (payload.eventType === "UPDATE") {
            const n = payload.new as Notification;
            setItems((prev) => prev.map((x) => (x.id === n.id ? n : x)));
          } else if (payload.eventType === "DELETE") {
            const id = (payload.old as any).id;
            setItems((prev) => prev.filter((x) => x.id !== id));
          }
        },
      )
      .subscribe();
    return () => { supabase.removeChannel(ch); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // Close on outside click / escape
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (popRef.current && !popRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const markAll = async () => {
    if (!user || unread === 0) return;
    await supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("user_id", user.id)
      .is("read_at", null);
  };

  const removeOne = async (id: string) => {
    await supabase.from("notifications").delete().eq("id", id);
  };

  const clearAll = async () => {
    if (!user || items.length === 0) return;
    if (!confirm("সব নোটিফিকেশন মুছে ফেলবেন?")) return;
    await supabase.from("notifications").delete().eq("user_id", user.id);
  };

  if (!user) return null;

  const dotColor = (t: string) =>
    t === "success" ? "bg-emerald-500"
    : t === "error" ? "bg-destructive"
    : t === "warning" ? "bg-amber-500"
    : "bg-primary";

  return (
    <div className="relative" ref={popRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="নোটিফিকেশন"
        className={`relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border backdrop-blur-md transition-all duration-300 ${
          unread > 0
            ? "border-primary/30 bg-primary/[0.06] text-primary shadow-[0_0_20px_-5px_hsl(var(--primary)/0.4)] hover:border-primary/50 hover:bg-primary/10"
            : "border-border/60 bg-muted/30 text-muted-foreground hover:border-border hover:bg-muted hover:text-foreground"
        }`}
      >
        <BellRing className={`h-[18px] w-[18px] ${unread > 0 ? "animate-[wiggle_1.5s_ease-in-out_infinite]" : ""}`} strokeWidth={2.25} />
        {unread > 0 && (
          <>
            <span className="absolute right-1 top-1 inline-flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-destructive opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-destructive" />
            </span>
            <span className="absolute -right-1.5 -top-1.5 inline-flex min-w-[18px] items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold leading-[18px] text-destructive-foreground ring-2 ring-background">
              {unread > 99 ? "99+" : unread}
            </span>
          </>
        )}
      </button>

      {open && (
        <>
          {/* Mobile backdrop */}
          <div className="fixed inset-0 z-40 bg-background/60 backdrop-blur-sm sm:hidden" />
          <div
            className="fixed inset-x-2 top-16 z-50 max-h-[80vh] overflow-hidden rounded-2xl border border-border bg-card shadow-xl sm:absolute sm:inset-x-auto sm:top-auto sm:right-0 sm:mt-2 sm:w-96"
          >
            <div className="flex items-center justify-between gap-2 px-4 pt-3 pb-2">
              <div className="flex items-center gap-2">
                <BellRing className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-semibold">নোটিফিকেশন</h3>
                {unread > 0 && (
                  <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold text-primary">
                    {unread} নতুন
                  </span>
                )}
              </div>
              <button onClick={() => setOpen(false)} className="rounded p-1 text-muted-foreground hover:bg-muted sm:hidden">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 px-3 pb-2 text-xs">
              <button
                onClick={markAll}
                disabled={unread === 0}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 hover:bg-muted disabled:opacity-40"
              >
                <CheckCheck className="h-3.5 w-3.5" /> সব পড়া
              </button>
              <button
                onClick={clearAll}
                disabled={items.length === 0}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-destructive hover:bg-destructive/10 disabled:opacity-40"
              >
                <Trash2 className="h-3.5 w-3.5" /> সব মুছুন
              </button>
            </div>
            <div className="max-h-[55vh] overflow-y-auto sm:max-h-96">
              {loading ? (
                <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>
              ) : items.length === 0 ? (
                <div className="px-4 py-10 text-center text-xs text-muted-foreground">
                  কোনো নোটিফিকেশন নেই
                </div>
              ) : (
                <ul className="divide-y divide-border">
                  {items.map((n) => (
                    <li key={n.id} className={`group relative px-4 py-3 transition ${n.read_at ? "opacity-70" : "bg-primary/5"}`}>
                      <div className="flex items-start gap-2.5">
                        <span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${dotColor(n.type)}`} />
                        <button
                          onClick={() => openDetail(n)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="text-sm font-semibold leading-tight">{n.title}</div>
                          {n.body && <div className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{n.body}</div>}
                          <div className="mt-1 text-[10px] text-muted-foreground">
                            {new Date(n.created_at).toLocaleString("bn-BD")}
                          </div>
                        </button>
                        <button
                          onClick={() => void removeOne(n.id)}
                          className="rounded p-1 text-muted-foreground opacity-0 transition hover:bg-muted hover:text-destructive group-hover:opacity-100"
                          aria-label="মুছুন"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="border-t border-border bg-muted/30 px-3 py-2">
              <Link
                to="/notifications"
                onClick={() => setOpen(false)}
                className="flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-semibold text-primary hover:bg-primary/10"
              >
                সব নোটিফিকেশন দেখুন <ExternalLink className="h-3 w-3" />
              </Link>
            </div>
          </div>
        </>
      )}

      <Dialog open={!!detail} onOpenChange={(v) => { if (!v) { setDetail(null); setRelated(null); } }}>
        <DialogContent className="max-w-md">
          {detail && (
            <>
              <DialogHeader>
                <div className="mb-2 flex items-center gap-2">
                  <span className={`h-2 w-2 rounded-full ${dotColor(detail.type)}`} />
                  <span className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-[10px] font-medium uppercase text-muted-foreground">
                    <Tag className="h-3 w-3" /> {detail.type}
                  </span>
                </div>
                <DialogTitle className="text-base leading-snug">{detail.title}</DialogTitle>
              </DialogHeader>

              <div className="space-y-3">
                {detail.body && (
                  <p className="rounded-lg border border-border bg-muted/30 p-3 text-sm leading-relaxed text-foreground/90 whitespace-pre-wrap">
                    {detail.body}
                  </p>
                )}
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Calendar className="h-3.5 w-3.5" />
                  {new Date(detail.created_at).toLocaleString("bn-BD")}
                </div>

                {relatedLoading ? (
                  <div className="flex items-center justify-center py-3"><Loader2 className="h-4 w-4 animate-spin text-primary" /></div>
                ) : related ? (
                  <div className="rounded-lg border border-primary/30 bg-primary/5 p-3 text-xs">
                    <div className="mb-2 flex items-center gap-1.5 font-semibold text-primary">
                      {related.kind === "voter" && <><UserIcon className="h-3.5 w-3.5" /> ভোটার তথ্য</>}
                      {related.kind === "upload" && <><FileText className="h-3.5 w-3.5" /> আপলোড তথ্য</>}
                      {related.kind === "application" && <><FileText className="h-3.5 w-3.5" /> আবেদন তথ্য</>}
                      {related.kind === "recharge" && <><Info className="h-3.5 w-3.5" /> রিচার্জ অনুরোধ</>}
                      {related.kind === "storage" && <><Info className="h-3.5 w-3.5" /> স্টোরেজ অনুরোধ</>}
                      {related.kind === "shop_sale" && <><FileText className="h-3.5 w-3.5" /> সাম্প্রতিক বিক্রয়</>}
                      {related.kind === "shop_product" && <><FileText className="h-3.5 w-3.5" /> পণ্য তথ্য</>}
                      {related.kind === "shop_expense" && <><FileText className="h-3.5 w-3.5" /> খরচ তথ্য</>}
                      {related.kind === "shop_supplier" && <><UserIcon className="h-3.5 w-3.5" /> সরবরাহকারী</>}
                    </div>
                    <dl className="grid grid-cols-[max-content_1fr] gap-x-3 gap-y-1">
                      {Object.entries(related.data as Record<string, any>)
                        .filter(([, v]) => v !== null && v !== "" && v !== undefined)
                        .map(([k, v]) => (
                          <div key={k} className="contents">
                            <dt className="text-muted-foreground">{k}</dt>
                            <dd className="font-medium text-foreground">{String(v)}</dd>
                          </div>
                        ))}
                    </dl>
                  </div>
                ) : null}

                {detail.link && (
                  <Link
                    to={detail.link as any}
                    onClick={() => setDetail(null)}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
                  >
                    <ExternalLink className="h-4 w-4" /> পেজে যান
                  </Link>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
