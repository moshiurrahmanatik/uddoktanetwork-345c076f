import { useEffect, useState } from "react";
import { Bell, X, Loader2 } from "lucide-react";
import { usePush } from "@/hooks/use-push";
import { useAuth } from "@/hooks/use-auth";
import { toast } from "sonner";

const DISMISS_KEY = "push_prompt_dismissed_at";
const REMIND_AFTER_MS = 3 * 24 * 60 * 60 * 1000; // 3 days

/** Slim banner that nudges every logged-in user to enable Web Push on this device. */
export function PushAutoPrompt() {
  const { user, loading } = useAuth();
  const { state, busy, subscribe } = usePush();
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    if (loading || !user) { setDismissed(true); return; }
    if (state !== "prompt") { setDismissed(true); return; }
    try {
      const raw = localStorage.getItem(DISMISS_KEY);
      const ts = raw ? Number(raw) : 0;
      if (ts && Date.now() - ts < REMIND_AFTER_MS) { setDismissed(true); return; }
    } catch { /* ignore */ }
    setDismissed(false);
  }, [user, loading, state]);

  if (dismissed) return null;

  const enable = async () => {
    const r = await subscribe();
    if (r.ok) { toast.success("Push নোটিফিকেশন চালু হয়েছে ✓"); setDismissed(true); }
    else toast.error("চালু করা যায়নি: " + r.reason);
  };

  const skip = () => {
    try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch { /* ignore */ }
    setDismissed(true);
  };

  return (
    <div className="mx-auto mb-3 flex max-w-4xl items-center gap-3 rounded-xl border border-primary/30 bg-primary/5 px-3 py-2.5 shadow-sm">
      <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
        <Bell className="h-4 w-4" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-sm font-semibold">নোটিফিকেশন চালু করুন</div>
        <div className="text-[11px] text-muted-foreground">গুরুত্বপূর্ণ আপডেট সরাসরি এই ডিভাইসে পাবেন</div>
      </div>
      <button
        onClick={enable}
        disabled={busy}
        className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
      >
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Bell className="h-3.5 w-3.5" />}
        চালু করুন
      </button>
      <button
        onClick={skip}
        className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"
        aria-label="বন্ধ করুন"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
