import { useState } from "react";
import { Bell, BellOff, Loader2, Check } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { usePush } from "@/hooks/use-push";
import { sendPushTest } from "@/lib/push.functions";

/** Small pill: enable/disable push on this device + test button */
export function PushToggle({ compact = false }: { compact?: boolean }) {
  const { state, busy, subscribe, unsubscribe } = usePush();
  const [testing, setTesting] = useState(false);
  const runTest = useServerFn(sendPushTest);

  if (state === "unsupported") return null;

  const onToggle = async () => {
    if (state === "subscribed") { await unsubscribe(); toast.success("Push বন্ধ হয়েছে"); return; }
    if (state === "denied") { toast.error("Browser-এর সেটিংস থেকে notification permission allow করুন"); return; }
    const r = await subscribe();
    if (r.ok) toast.success("Push চালু হয়েছে");
    else toast.error("চালু করা যায়নি: " + r.reason);
  };

  const onTest = async () => {
    setTesting(true);
    try {
      const r = await runTest();
      if (r.ok && (r as any).sent > 0) toast.success(`${(r as any).sent}টি ডিভাইসে টেস্ট পাঠানো হয়েছে`);
      else toast.error("কোনো ডিভাইস subscribed নেই");
    } catch (e: any) { toast.error(e.message); }
    finally { setTesting(false); }
  };

  const label = state === "subscribed" ? "Push চালু" : state === "denied" ? "Push blocked" : "Push চালু করুন";
  const Icon = state === "subscribed" ? Check : state === "denied" ? BellOff : Bell;

  if (compact) {
    return (
      <button onClick={onToggle} disabled={busy}
        title={label}
        className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card hover:bg-muted disabled:opacity-50">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Icon className="h-4 w-4" />}
      </button>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button onClick={onToggle} disabled={busy}
        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-semibold disabled:opacity-50 ${
          state === "subscribed" ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400" : "border-border bg-card hover:bg-muted"
        }`}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Icon className="h-4 w-4" />}
        {label}
      </button>
      {state === "subscribed" && (
        <button onClick={onTest} disabled={testing}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-sm font-semibold hover:bg-muted disabled:opacity-50">
          {testing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Bell className="h-4 w-4" />}
          টেস্ট পাঠান
        </button>
      )}
    </div>
  );
}
