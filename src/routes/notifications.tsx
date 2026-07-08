import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { BellRing, CheckCheck, Trash2, Loader2, ExternalLink, Inbox, MailOpen, Mail } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { toast } from "sonner";
import { PushToggle } from "@/components/PushToggle";

import { formatBnDateTime } from "@/lib/utils";
type Notif = {
  id: string;
  user_id: string;
  title: string;
  body: string | null;
  type: string;
  link: string | null;
  read_at: string | null;
  created_at: string;
};

export const Route = createFileRoute("/notifications")({
  component: NotificationsInbox,
  head: () => ({
    meta: [
      { title: "নোটিফিকেশন ইনবক্স — উদ্যোক্তা নেটওয়ার্ক" },
      { name: "description", content: "আপনার সব নোটিফিকেশন এক জায়গায়।" },
    ],
  }),
});

type Filter = "all" | "unread" | "read";

function NotificationsInbox() {
  const { user } = useAuth();
  const [items, setItems] = useState<Notif[]>([]);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");

  const load = async () => {
    if (!user) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(300);
    if (error) toast.error(error.message);
    setItems((data ?? []) as Notif[]);
    setLoading(false);
  };

  useEffect(() => {
    if (!user) return;
    load();
    // Poll instead of realtime — notifications is no longer in the realtime
    // publication to avoid cross-user broadcast risk.
    const iv = setInterval(load, 30_000);
    const onVis = () => { if (document.visibilityState === "visible") load(); };
    document.addEventListener("visibilitychange", onVis);
    return () => { clearInterval(iv); document.removeEventListener("visibilitychange", onVis); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const unread = useMemo(() => items.filter((n) => !n.read_at).length, [items]);
  const filtered = useMemo(() => {
    if (filter === "unread") return items.filter((n) => !n.read_at);
    if (filter === "read") return items.filter((n) => n.read_at);
    return items;
  }, [items, filter]);

  const markOne = async (n: Notif) => {
    if (n.read_at) return;
    await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", n.id);
  };
  const toggleRead = async (n: Notif) => {
    await supabase
      .from("notifications")
      .update({ read_at: n.read_at ? null : new Date().toISOString() })
      .eq("id", n.id);
  };
  const removeOne = async (id: string) => {
    await supabase.from("notifications").delete().eq("id", id);
  };
  const markAll = async () => {
    if (!user || unread === 0) return;
    await supabase.from("notifications").update({ read_at: new Date().toISOString() })
      .eq("user_id", user.id).is("read_at", null);
    toast.success("সব পড়া হয়েছে");
  };
  const clearAll = async () => {
    if (!user || items.length === 0) return;
    if (!confirm("সব নোটিফিকেশন মুছে ফেলবেন?")) return;
    await supabase.from("notifications").delete().eq("user_id", user.id);
    toast.success("সব মুছে ফেলা হয়েছে");
  };

  const dotColor = (t: string) =>
    t === "success" ? "bg-emerald-500"
    : t === "error" ? "bg-destructive"
    : t === "warning" ? "bg-amber-500"
    : "bg-primary";

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 text-center">
        <Inbox className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
        <p className="text-sm text-muted-foreground">নোটিফিকেশন দেখতে লগইন করুন।</p>
        <Link to="/auth" className="mt-4 inline-block rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
          লগইন
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-3 py-5 sm:px-4 sm:py-8">
      {/* Push opt-in */}
      <div className="mb-4 rounded-2xl border border-border bg-card p-4">
        <div className="mb-1 text-sm font-semibold">📱 ইনস্ট্যান্ট পুশ নোটিফিকেশন</div>
        <p className="mb-3 text-xs text-muted-foreground">
          অ্যাপ বন্ধ থাকলেও নতুন আপডেট সরাসরি ফোনে পাবেন। iPhone-এ কাজ করতে হলে "Add to Home Screen" থেকে অ্যাপটি ইনস্টল করুন।
        </p>
        <PushToggle />
      </div>
      {/* Header */}
      <div className="mb-5 rounded-2xl border border-border bg-gradient-to-br from-primary/10 via-card to-card p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-md">
              <BellRing className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold sm:text-xl">নোটিফিকেশন ইনবক্স</h1>
              <p className="text-xs text-muted-foreground">
                মোট {items.length} টি • অপঠিত{" "}
                <span className="font-semibold text-primary">{unread}</span> টি
              </p>
            </div>
          </div>
        </div>

        {/* Tabs + actions */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-lg border border-border bg-background p-0.5 text-xs">
            {([
              { k: "all", label: `সব (${items.length})` },
              { k: "unread", label: `অপঠিত (${unread})` },
              { k: "read", label: `পঠিত (${items.length - unread})` },
            ] as { k: Filter; label: string }[]).map((t) => (
              <button
                key={t.k}
                onClick={() => setFilter(t.k)}
                className={`rounded-md px-3 py-1.5 font-semibold transition ${
                  filter === t.k ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="flex gap-1.5">
            <button
              onClick={markAll}
              disabled={unread === 0}
              className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1.5 text-xs hover:bg-muted disabled:opacity-40"
            >
              <CheckCheck className="h-3.5 w-3.5" /> সব পড়া
            </button>
            <button
              onClick={clearAll}
              disabled={items.length === 0}
              className="inline-flex items-center gap-1 rounded-md border border-destructive/40 px-2.5 py-1.5 text-xs text-destructive hover:bg-destructive/10 disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" /> সব মুছুন
            </button>
          </div>
        </div>
      </div>

      {/* List */}
      <div className="rounded-2xl border border-border bg-card">
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-4 py-16 text-center">
            <Inbox className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              {filter === "unread" ? "কোনো অপঠিত নোটিফিকেশন নেই" : "এখনো কোনো নোটিফিকেশন আসেনি"}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {filtered.map((n) => (
              <li
                key={n.id}
                className={`group flex items-start gap-3 px-3 py-3 transition sm:px-4 ${
                  n.read_at ? "" : "bg-primary/[0.04]"
                }`}
              >
                <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${dotColor(n.type)}`} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className={`truncate text-sm ${n.read_at ? "font-medium" : "font-bold"}`}>
                      {n.title}
                    </h3>
                    {!n.read_at && (
                      <span className="shrink-0 rounded-full bg-primary/15 px-1.5 py-0.5 text-[9px] font-bold text-primary">
                        নতুন
                      </span>
                    )}
                  </div>
                  {n.body && (
                    <p className="mt-0.5 whitespace-pre-wrap text-xs text-muted-foreground sm:text-sm">
                      {n.body}
                    </p>
                  )}
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                    <span>{formatBnDateTime(n.created_at)}</span>
                    {n.link && (
                      <Link
                        to={n.link as any}
                        onClick={() => markOne(n)}
                        className="inline-flex items-center gap-1 text-primary hover:underline"
                      >
                        খুলুন <ExternalLink className="h-3 w-3" />
                      </Link>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 flex-col gap-1">
                  <button
                    onClick={() => toggleRead(n)}
                    title={n.read_at ? "অপঠিত করুন" : "পড়া হিসেবে চিহ্নিত"}
                    className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    {n.read_at ? <Mail className="h-3.5 w-3.5" /> : <MailOpen className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    onClick={() => removeOne(n.id)}
                    title="মুছুন"
                    className="rounded-md p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
