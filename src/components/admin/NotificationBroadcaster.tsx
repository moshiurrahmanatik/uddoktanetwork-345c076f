import { useState } from "react";
import { Send, Loader2, Megaphone } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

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

export function NotificationBroadcaster() {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [type, setType] = useState<NotifType>("info");
  const [link, setLink] = useState("");
  const [target, setTarget] = useState<Target>("all");
  const [userQuery, setUserQuery] = useState("");
  const [sending, setSending] = useState(false);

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
    setTitle(""); setBody(""); setLink(""); setUserQuery("");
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
              নতুন আপডেট, ফিচার বা ঘোষণা সরাসরি ইউজার ড্যাশবোর্ডে পৌঁছে দিন।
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
          <label className="mb-1 block text-xs font-semibold">লিঙ্ক (ঐচ্ছিক)</label>
          <input
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder="/dashboard বা https://…"
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-semibold">কাকে পাঠাবেন</label>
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
      </div>

      {/* Preview */}
      {(title || body) && (
        <div className="rounded-xl border border-border bg-muted/40 p-3">
          <div className="mb-1 text-[10px] font-semibold uppercase text-muted-foreground">প্রিভিউ</div>
          <div className="rounded-lg border border-border bg-card p-3">
            <div className="text-sm font-bold">{title || "শিরোনাম"}</div>
            {body && <div className="mt-0.5 text-xs text-muted-foreground">{body}</div>}
          </div>
        </div>
      )}

      <div className="flex justify-end">
        <button
          onClick={send}
          disabled={sending || !title.trim()}
          className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          পাঠান
        </button>
      </div>
    </div>
  );
}
