import { useEffect, useState } from "react";
import { Send, Loader2, Megaphone, Clock, X, CheckCircle2, AlertCircle, CalendarClock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { sendPushBroadcast } from "@/lib/push.functions";

import { formatBnDateTime } from "@/lib/utils";
type Target = "all" | "approved" | "pending" | "udyokta" | "shop" | "user";
type NotifType = "info" | "success" | "warning" | "error";

const TARGETS: { k: Target; label: string }[] = [
  { k: "all", label: "সকল ইউজার" },
  { k: "approved", label: "শুধু অনুমোদিত" },
  { k: "pending", label: "অপেক্ষমাণ" },
  { k: "udyokta", label: "উদ্যোক্তা (অনুমোদিত)" },
  { k: "shop", label: "দোকানদার (অনুমোদিত)" },
  { k: "user", label: "নির্দিষ্ট একজন (ইমেইল/ফোন)" },
];

const TYPES: { k: NotifType; label: string; cls: string }[] = [
  { k: "info", label: "তথ্য", cls: "bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/40" },
  { k: "success", label: "সফল/আপডেট", cls: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/40" },
  { k: "warning", label: "সতর্কতা", cls: "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/40" },
  { k: "error", label: "জরুরি/সমস্যা", cls: "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/40" },
];

const PRESETS = [
  { title: "নতুন আপডেট এসেছে 🎉", body: "অ্যাপে নতুন আপডেট যুক্ত করা হয়েছে। বিস্তারিত জানতে ড্যাশবোর্ড দেখুন।", type: "success" as NotifType },
  { title: "নতুন ফিচার চালু ✨", body: "একটি নতুন ফিচার যোগ হয়েছে — ব্যবহার করে দেখুন।", type: "info" as NotifType },
  { title: "গুরুত্বপূর্ণ ঘোষণা 📢", body: "", type: "warning" as NotifType },
];

type Scheduled = {
  id: string;
  title: string;
  body: string | null;
  type: string;
  target: string;
  scheduled_at: string;
  status: string;
  sent_at: string | null;
  sent_count: number | null;
  error: string | null;
};

export function NotificationBroadcaster() {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [type, setType] = useState<NotifType>("info");
  const [link, setLink] = useState("");
  const [target, setTarget] = useState<Target>("all");
  const [userQuery, setUserQuery] = useState("");
  const [sending, setSending] = useState(false);

  const [schedule, setSchedule] = useState(false);
  const [scheduledAt, setScheduledAt] = useState("");

  const [scheduledItems, setScheduledItems] = useState<Scheduled[]>([]);
  const [loadingList, setLoadingList] = useState(false);

  const loadScheduled = async () => {
    setLoadingList(true);
    const { data } = await (supabase as any)
      .from("scheduled_notifications")
      .select("*")
      .order("scheduled_at", { ascending: false })
      .limit(50);
    setScheduledItems((data ?? []) as Scheduled[]);
    setLoadingList(false);
  };

  useEffect(() => {
    loadScheduled();
  }, []);

  const send = async () => {
    if (!title.trim()) { toast.error("শিরোনাম দিন"); return; }

    let userId: string | null = null;
    if (target === "user") {
      const q = userQuery.trim();
      if (!q) { toast.error("ইমেইল বা ফোন দিন"); return; }
      const { data } = await supabase
        .from("profiles")
        .select("user_id")
        .or(`email.eq.${q},phone.eq.${q}`)
        .maybeSingle();
      if (!data?.user_id) { toast.error("ইউজার পাওয়া যায়নি"); return; }
      userId = data.user_id;
    }

    setSending(true);

    if (schedule) {
      if (!scheduledAt) { toast.error("তারিখ ও সময় দিন"); setSending(false); return; }
      const when = new Date(scheduledAt);
      if (when.getTime() < Date.now() - 30_000) {
        toast.error("ভবিষ্যৎ সময় দিন"); setSending(false); return;
      }
      const { error } = await (supabase as any).rpc("admin_schedule_notification", {
        _title: title.trim(),
        _scheduled_at: when.toISOString(),
        _body: body.trim() || undefined,
        _type: type,
        _link: link.trim() || undefined,
        _target: target,
        _user_id: userId ?? undefined,
      });
      setSending(false);
      if (error) { toast.error(error.message); return; }
      toast.success(`শিডিউল হয়েছে: ${when.toLocaleString("bn-BD")}`);
      setTitle(""); setBody(""); setLink(""); setUserQuery(""); setScheduledAt("");
      loadScheduled();
      return;
    }

    const { data, error } = await supabase.rpc("admin_broadcast_notification", {
      _title: title.trim(),
      _body: body.trim() || undefined,
      _type: type,
      _link: link.trim() || undefined,
      _target: target,
      _user_id: userId ?? undefined,
    });
    setSending(false);
    if (error) { toast.error(error.message); return; }
    const sent = (data as { sent?: number } | null)?.sent ?? 0;
    toast.success(`${sent} জন ইউজারকে নোটিফিকেশন পাঠানো হয়েছে`);

    // Also fire Web Push to all subscribed devices in the target
    try {
      const pushRes = await sendPushBroadcast({ data: {
        target,
        userId: userId ?? undefined,
        title: title.trim(),
        body: body.trim() || undefined,
        url: link.trim() || undefined,
        tag: "broadcast",
      }});
      if ((pushRes as any)?.sent > 0) {
        toast.success(`${(pushRes as any).sent}টি ডিভাইসে push পাঠানো হয়েছে`);
      }
    } catch (e: any) {
      console.error("[push broadcast]", e);
    }

    setTitle(""); setBody(""); setLink(""); setUserQuery("");
  };

  const cancelScheduled = async (id: string) => {
    if (!confirm("শিডিউল বাতিল করবেন?")) return;
    const { error } = await (supabase as any).rpc("admin_cancel_scheduled_notification", { _id: id });
    if (error) { toast.error(error.message); return; }
    toast.success("বাতিল হয়েছে");
    loadScheduled();
  };

  // Default schedule = now + 1 hour (local)
  const defaultDt = () => {
    const d = new Date(Date.now() + 60 * 60 * 1000);
    d.setSeconds(0, 0);
    const off = d.getTimezoneOffset();
    return new Date(d.getTime() - off * 60_000).toISOString().slice(0, 16);
  };

  const statusBadge = (s: string) => {
    if (s === "pending") return <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300"><Clock className="h-3 w-3" /> অপেক্ষমাণ</span>;
    if (s === "sent") return <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300"><CheckCircle2 className="h-3 w-3" /> পাঠানো</span>;
    if (s === "cancelled") return <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">বাতিল</span>;
    return <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold text-rose-700 dark:text-rose-300"><AlertCircle className="h-3 w-3" /> ব্যর্থ</span>;
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-primary/30 bg-primary/5 p-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Megaphone className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold">ইউজারদের নোটিফিকেশন পাঠান</h3>
            <p className="text-xs text-muted-foreground">
              এখনই পাঠান বা ভবিষ্যৎ সময়ের জন্য ক্যাম্পেইন শিডিউল করুন।
            </p>
          </div>
        </div>
      </div>

      {/* Presets */}
      <div>
        <div className="mb-2 text-xs font-semibold text-muted-foreground">দ্রুত টেমপ্লেট</div>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.title}
              onClick={() => { setTitle(p.title); setBody(p.body); setType(p.type); }}
              className="rounded-lg border border-border bg-card px-3 py-1.5 text-xs hover:border-primary/60 hover:bg-primary/5"
            >
              {p.title}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-semibold">শিরোনাম *</label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={120}
            placeholder="যেমন: নতুন আপডেট এসেছে 🎉"
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-semibold">বার্তা</label>
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={4}
            maxLength={500}
            placeholder="বিস্তারিত লিখুন…"
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
          />
          <div className="mt-1 text-right text-[10px] text-muted-foreground">{body.length}/500</div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold">ধরন</label>
          <div className="flex flex-wrap gap-1.5">
            {TYPES.map((t) => (
              <button
                key={t.k}
                onClick={() => setType(t.k)}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                  type === t.k ? t.cls : "border-border text-muted-foreground hover:text-foreground"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold">লিংক (ঐচ্ছিক)</label>
          <input
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder="/dashboard বা /help"
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-semibold">টার্গেট</label>
          <div className="flex flex-wrap gap-1.5">
            {TARGETS.map((t) => (
              <button
                key={t.k}
                onClick={() => setTarget(t.k)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  target === t.k
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border text-muted-foreground hover:text-foreground"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          {target === "user" && (
            <input
              value={userQuery}
              onChange={(e) => setUserQuery(e.target.value)}
              placeholder="ইউজারের ইমেইল বা ফোন নম্বর"
              className="mt-2 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
            />
          )}
        </div>

        {/* Schedule toggle */}
        <div className="sm:col-span-2">
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-card p-3 text-sm">
            <input
              type="checkbox"
              checked={schedule}
              onChange={(e) => {
                setSchedule(e.target.checked);
                if (e.target.checked && !scheduledAt) setScheduledAt(defaultDt());
              }}
              className="h-4 w-4"
            />
            <CalendarClock className="h-4 w-4 text-primary" />
            <span className="font-semibold">ভবিষ্যৎ সময়ের জন্য শিডিউল করুন</span>
            <span className="text-xs text-muted-foreground">— ক্যাম্পেইন আগে থেকে প্ল্যান করুন</span>
          </label>
          {schedule && (
            <div className="mt-2">
              <label className="mb-1 block text-xs font-semibold">পাঠানোর তারিখ ও সময়</label>
              <input
                type="datetime-local"
                value={scheduledAt}
                min={defaultDt()}
                onChange={(e) => setScheduledAt(e.target.value)}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none sm:w-auto"
              />
              <p className="mt-1 text-[11px] text-muted-foreground">
                প্রতি মিনিটে চেক করা হয় — সময় হলে স্বয়ংক্রিয়ভাবে পাঠানো হবে।
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Preview */}
      {(title || body) && (
        <div className="rounded-xl border border-border bg-muted/40 p-3">
          <div className="mb-1 text-[10px] font-semibold uppercase text-muted-foreground">প্রিভিউ</div>
          <div className="rounded-lg border border-border bg-card p-3">
            <div className="text-sm font-bold">{title || "শিরোনাম"}</div>
            {body && <div className="mt-0.5 whitespace-pre-wrap text-xs text-muted-foreground">{body}</div>}
          </div>
        </div>
      )}

      <div className="flex justify-end">
        <button
          onClick={send}
          disabled={sending || !title.trim()}
          className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> :
            schedule ? <CalendarClock className="h-4 w-4" /> : <Send className="h-4 w-4" />}
          {schedule ? "শিডিউল করুন" : "এখনই পাঠান"}
        </button>
      </div>

      {/* Scheduled list */}
      <div className="rounded-2xl border border-border bg-card">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <h3 className="flex items-center gap-2 text-sm font-bold">
            <CalendarClock className="h-4 w-4 text-primary" /> শিডিউল করা ক্যাম্পেইন
          </h3>
          <button onClick={loadScheduled} className="text-xs text-muted-foreground hover:text-foreground">
            রিফ্রেশ
          </button>
        </div>
        {loadingList ? (
          <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>
        ) : scheduledItems.length === 0 ? (
          <div className="px-4 py-8 text-center text-xs text-muted-foreground">এখনো কোনো শিডিউল নেই</div>
        ) : (
          <ul className="divide-y divide-border">
            {scheduledItems.map((s) => (
              <li key={s.id} className="px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="truncate text-sm font-semibold">{s.title}</h4>
                      {statusBadge(s.status)}
                    </div>
                    {s.body && <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{s.body}</p>}
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
                      <span>⏰ {formatBnDateTime(s.scheduled_at)}</span>
                      <span>🎯 {TARGETS.find((t) => t.k === s.target)?.label ?? s.target}</span>
                      {s.sent_count != null && <span>📨 {s.sent_count} জন</span>}
                      {s.error && <span className="text-destructive">⚠️ {s.error}</span>}
                    </div>
                  </div>
                  {s.status === "pending" && (
                    <button
                      onClick={() => cancelScheduled(s.id)}
                      className="rounded-md p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      title="বাতিল করুন"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
