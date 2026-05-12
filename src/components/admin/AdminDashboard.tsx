import { useEffect, useState, useCallback } from "react";
import {
  Users, ShieldCheck, Wallet, Database, MessageSquare, Activity,
  ArrowRight, Loader2, RefreshCw, CheckCircle2, Ban, Building2, Store,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

type Counts = {
  totalUsers: number;
  pendingUsers: number;
  approvedUsers: number;
  bannedUsers: number;
  udyokta: number;
  shop: number;
  pendingRecharge: number;
  pendingStorage: number;
  openFeedback: number;
  totalRecords: number;
  totalUploads: number;
};

export function AdminDashboard({ onJump }: { onJump: (tab: string) => void }) {
  const [c, setC] = useState<Counts | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const head = { count: "exact" as const, head: true };
    const [
      tu, pu, au, bu, ud, sh, pr, ps, fb, br, vr, up,
    ] = await Promise.all([
      supabase.from("profiles").select("*", head),
      supabase.from("profiles").select("*", head).eq("status", "pending"),
      supabase.from("profiles").select("*", head).eq("status", "approved"),
      supabase.from("profiles").select("*", head).eq("status", "banned"),
      supabase.from("profiles").select("*", head).eq("account_type", "udyokta"),
      supabase.from("profiles").select("*", head).eq("account_type", "shop"),
      supabase.from("recharge_requests").select("*", head).eq("status", "pending"),
      supabase.from("storage_upgrade_requests").select("*", head).eq("status", "pending"),
      supabase.from("feedback").select("*", head).eq("status", "open"),
      supabase.from("birth_records").select("*", head),
      supabase.from("voter_records").select("*", head),
      supabase.from("uploads").select("*", head),
    ]);
    setC({
      totalUsers: tu.count ?? 0,
      pendingUsers: pu.count ?? 0,
      approvedUsers: au.count ?? 0,
      bannedUsers: bu.count ?? 0,
      udyokta: ud.count ?? 0,
      shop: sh.count ?? 0,
      pendingRecharge: pr.count ?? 0,
      pendingStorage: ps.count ?? 0,
      openFeedback: fb.count ?? 0,
      totalRecords: (br.count ?? 0) + (vr.count ?? 0),
      totalUploads: up.count ?? 0,
    });
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading || !c) {
    return (
      <div className="flex justify-center p-10">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-foreground">কেন্দ্রীয় ড্যাশবোর্ড</h2>
          <p className="text-xs text-muted-foreground">এক ক্লিকে দেখুন কোথায় কাজ অপেক্ষমাণ</p>
        </div>
        <button
          onClick={load}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted px-3 py-1.5 text-xs hover:bg-muted/70"
        >
          <RefreshCw className="h-3.5 w-3.5" /> রিফ্রেশ
        </button>
      </div>

      {/* Pending action cards */}
      <div>
        <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-muted-foreground">⚡ অপেক্ষমাণ কাজ</h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <ActionCard
            icon={ShieldCheck}
            label="ইউজার অনুমোদন"
            count={c.pendingUsers}
            tone="amber"
            onClick={() => onJump("users")}
          />
          <ActionCard
            icon={Wallet}
            label="রিচার্জ অনুরোধ"
            count={c.pendingRecharge}
            tone="emerald"
            onClick={() => onJump("recharge")}
          />
          <ActionCard
            icon={Database}
            label="স্টোরেজ আপগ্রেড"
            count={c.pendingStorage}
            tone="sky"
            onClick={() => onJump("storage_upgrade")}
          />
          <ActionCard
            icon={MessageSquare}
            label="খোলা ফিডব্যাক"
            count={c.openFeedback}
            tone="violet"
            onClick={() => onJump("feedback")}
          />
        </div>
      </div>

      {/* Stats overview */}
      <div>
        <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-muted-foreground">📊 সংক্ষিপ্ত পরিসংখ্যান</h3>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          <MiniStat icon={Users} label="মোট ইউজার" value={c.totalUsers} />
          <MiniStat icon={CheckCircle2} label="অনুমোদিত" value={c.approvedUsers} accent="emerald" />
          <MiniStat icon={Ban} label="ব্যানড" value={c.bannedUsers} accent="rose" />
          <MiniStat icon={Building2} label="উদ্যোক্তা" value={c.udyokta} accent="sky" />
          <MiniStat icon={Store} label="দোকানদার" value={c.shop} accent="emerald" />
          <MiniStat icon={Database} label="মোট রেকর্ড" value={c.totalRecords} />
          <MiniStat icon={Activity} label="মোট আপলোড" value={c.totalUploads} />
        </div>
      </div>

      {/* Quick links */}
      <div>
        <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-muted-foreground">🔗 দ্রুত প্রবেশ</h3>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {[
            { k: "users", l: "ইউজার" },
            { k: "wallet", l: "ওয়ালেট" },
            { k: "audit", l: "অডিট লগ" },
            { k: "storage", l: "স্টোরেজ" },
            { k: "content", l: "কন্টেন্ট" },
            { k: "services", l: "সেবা" },
            { k: "branding", l: "ব্র্যান্ডিং" },
            { k: "ads", l: "বিজ্ঞাপন" },
          ].map((q) => (
            <button
              key={q.k}
              onClick={() => onJump(q.k)}
              className="flex items-center justify-between rounded-xl border border-border bg-card px-3 py-2 text-xs font-medium hover:border-primary/60 hover:bg-primary/5"
            >
              {q.l}
              <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

const TONE: Record<string, string> = {
  amber: "from-amber-500/20 to-amber-500/5 border-amber-500/40 text-amber-700 dark:text-amber-300",
  emerald: "from-emerald-500/20 to-emerald-500/5 border-emerald-500/40 text-emerald-700 dark:text-emerald-300",
  sky: "from-sky-500/20 to-sky-500/5 border-sky-500/40 text-sky-700 dark:text-sky-300",
  violet: "from-violet-500/20 to-violet-500/5 border-violet-500/40 text-violet-700 dark:text-violet-300",
};

function ActionCard({
  icon: Icon, label, count, tone, onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string; count: number; tone: string; onClick: () => void;
}) {
  const hot = count > 0;
  return (
    <button
      onClick={onClick}
      className={`group relative overflow-hidden rounded-2xl border bg-gradient-to-br p-4 text-left transition-all hover:scale-[1.02] hover:shadow-glow ${TONE[tone]}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-background/50 backdrop-blur">
          <Icon className="h-5 w-5" />
        </div>
        {hot && (
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-current opacity-75" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-current" />
          </span>
        )}
      </div>
      <div className="mt-3 text-3xl font-bold">{count.toLocaleString("bn-BD")}</div>
      <div className="mt-1 flex items-center justify-between text-xs font-medium">
        <span>{label}</span>
        <ArrowRight className="h-3.5 w-3.5 opacity-60 transition-transform group-hover:translate-x-1" />
      </div>
    </button>
  );
}

function MiniStat({
  icon: Icon, label, value, accent,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string; value: number; accent?: string;
}) {
  const ac =
    accent === "emerald" ? "text-emerald-600 dark:text-emerald-400" :
    accent === "rose" ? "text-rose-600 dark:text-rose-400" :
    accent === "sky" ? "text-sky-600 dark:text-sky-400" :
    "text-primary";
  return (
    <div className="rounded-xl border border-border bg-card p-3">
      <div className="flex items-center gap-2">
        <Icon className={`h-3.5 w-3.5 ${ac}`} />
        <span className="text-[11px] text-muted-foreground">{label}</span>
      </div>
      <div className="mt-1 text-xl font-bold text-foreground">{value.toLocaleString("bn-BD")}</div>
    </div>
  );
}
