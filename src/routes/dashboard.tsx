import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  BabyIcon, Users, Settings, LayoutDashboard, UserCircle2, ShieldCheck,
  Wallet, HardDrive, Upload, Search, Printer, Calendar, FileText,
  TrendingUp, Bell, Gift, Sparkles, ClipboardList, Receipt, Activity, Plus,
} from "lucide-react";
import { useProfile } from "@/hooks/use-profile";
import { useWallet } from "@/hooks/use-wallet";
import { useStorageStatus, formatBytes } from "@/hooks/use-storage-quota";
import { RequireAuth } from "@/components/RequireAuth";
import { ApplyForm } from "@/components/ApplyForm";
import { DailyChargeNotice } from "@/components/DailyChargeNotice";
import { supabase } from "@/integrations/supabase/client";
import { eventsStore, type EventItem } from "@/lib/local-events";

export const Route = createFileRoute("/dashboard")({
  head: () => ({
    meta: [
      { title: "ড্যাশবোর্ড — উদ্যোক্তা ব্যবস্থাপনা" },
      { name: "description", content: "উদ্যোক্তা ব্যবস্থাপনার ব্যক্তিগত ড্যাশবোর্ড — আপলোড, সার্চ ও ব্যবস্থাপনা।" },
      { property: "og:title", content: "ড্যাশবোর্ড — উদ্যোক্তা ব্যবস্থাপনা" },
      { property: "og:description", content: "ব্যক্তিগত ড্যাশবোর্ড — আপলোড, সার্চ ও ব্যবস্থাপনা।" },
      { property: "og:url", content: "https://uddoktamanagement.lovable.app/dashboard" },
    ],
    links: [{ rel: "canonical", href: "https://uddoktamanagement.lovable.app/dashboard" }],
  }),
  component: () => (
    <RequireAuth>
      <DashboardPage />
    </RequireAuth>
  ),
});

function bn(n: number) {
  try { return n.toLocaleString("bn-BD"); } catch { return String(n); }
}

function DashboardPage() {
  const { profile, isAdmin, refresh, user } = useProfile();
  const { balance, lowBalance } = useWallet();
  const { status: storage } = useStorageStatus();
  const isShop = profile?.account_type === "shop";
  const showApply = !isAdmin && !isShop && profile?.status !== "approved";

  const [counts, setCounts] = useState({ birth: 0, voter: 0, todayBirth: 0, todayVoter: 0 });
  const [upcoming, setUpcoming] = useState<EventItem[]>([]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const today = new Date().toISOString().slice(0, 10);
      const [b, v, bt, vt] = await Promise.all([
        supabase.from("birth_records").select("id", { count: "exact", head: true }).eq("user_id", user.id),
        supabase.from("voter_records").select("id", { count: "exact", head: true }).eq("user_id", user.id),
        supabase.from("birth_records").select("id", { count: "exact", head: true }).eq("user_id", user.id).gte("created_at", today),
        supabase.from("voter_records").select("id", { count: "exact", head: true }).eq("user_id", user.id).gte("created_at", today),
      ]);
      setCounts({
        birth: b.count ?? 0,
        voter: v.count ?? 0,
        todayBirth: bt.count ?? 0,
        todayVoter: vt.count ?? 0,
      });
    })();
    setUpcoming(eventsStore.upcoming(3));
  }, [user]);

  const storagePct = storage ? Math.min(100, Math.round((storage.used_bytes / storage.limit_bytes) * 100)) : 0;
  const balanceDays = Number.isFinite(balance) ? Math.floor(balance / 2) : Infinity;

  return (
    <div className="space-y-6">
      {/* Hero */}
      <div className="hero-mesh relative overflow-hidden rounded-3xl p-6 shadow-glow sm:p-8">
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-foreground/15 text-primary-foreground backdrop-blur">
              <LayoutDashboard className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">স্বাগতম, {profile?.full_name || profile?.email || "ইউজার"}!</h1>
              <p className="text-sm opacity-90">{isShop ? "দোকান ব্যবস্থাপনা" : "উদ্যোক্তা ব্যবস্থাপনা"} — এক নজরে সব তথ্য</p>
            </div>
          </div>
          {isAdmin && (
            <Link
              to="/admin"
              className="inline-flex items-center gap-2 rounded-xl bg-primary-foreground/15 px-3 py-2 text-xs font-semibold text-primary-foreground backdrop-blur hover:bg-primary-foreground/25"
            >
              <ShieldCheck className="h-4 w-4" /> এডমিন প্যানেল
            </Link>
          )}
        </div>
      </div>

      <DailyChargeNotice />

      {/* Quick action bar */}
      {!isShop && (
        <section>
          <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-muted-foreground">
            <Sparkles className="h-4 w-4" /> দ্রুত অ্যাকশন
          </h2>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
            <QuickAction to="/birth" icon={<Upload className="h-4 w-4" />} label="জন্ম আপলোড" color="#16a34a" />
            <QuickAction to="/voters" icon={<Upload className="h-4 w-4" />} label="ভোটার আপলোড" color="#2563eb" />
            <QuickAction to="/birth" icon={<Search className="h-4 w-4" />} label="সার্চ" color="#9333ea" />
            <QuickAction to="/tax" icon={<Receipt className="h-4 w-4" />} label="ট্যাক্স" color="#f59e0b" />
            <QuickAction to="/lists" icon={<Printer className="h-4 w-4" />} label="তালিকা" color="#0ea5e9" />
            <QuickAction to="/recharge" icon={<Plus className="h-4 w-4" />} label="রিচার্জ" color="#ef4444" />
          </div>
        </section>
      )}

      {/* Bento grid — at-a-glance overview */}
      <section>
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-muted-foreground">
          <Activity className="h-4 w-4" /> এক নজরে অবস্থা
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {/* Wallet — big tile */}
          <Link
            to="/recharge"
            className="card-premium relative col-span-2 row-span-2 overflow-hidden p-5 sm:col-span-2"
            style={{ background: "linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)" }}
          >
            <div className="relative z-10 text-white">
              <div className="flex items-center justify-between">
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 backdrop-blur">
                  <Wallet className="h-5 w-5" />
                </div>
                {lowBalance && (
                  <span className="rounded-full bg-rose-500/90 px-2 py-0.5 text-[10px] font-semibold">
                    কম ব্যালেন্স
                  </span>
                )}
              </div>
              <p className="mt-3 text-xs opacity-90">ওয়ালেট ব্যালেন্স</p>
              <p className="text-3xl font-bold tracking-tight">
                {Number.isFinite(balance) ? `৳ ${balance.toFixed(2)}` : "∞"}
              </p>
              <p className="mt-1 text-xs opacity-90">
                {Number.isFinite(balanceDays) ? `≈ ${bn(balanceDays)} দিন বাকি` : "এডমিন অ্যাকাউন্ট"}
              </p>
              <div className="mt-3 inline-flex items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1 text-[11px] font-semibold backdrop-blur">
                <Plus className="h-3 w-3" /> রিচার্জ করুন
              </div>
            </div>
            <div className="pointer-events-none absolute -right-8 -bottom-8 h-40 w-40 rounded-full bg-white/10 blur-2xl" />
          </Link>

          {/* Birth count */}
          <StatTile
            to="/birth"
            icon={<BabyIcon className="h-5 w-5" />}
            label="জন্ম নিবন্ধন"
            value={bn(counts.birth)}
            sub={counts.todayBirth > 0 ? `+${bn(counts.todayBirth)} আজ` : "মোট রেকর্ড"}
            color="#16a34a"
          />
          {/* Voter count */}
          <StatTile
            to="/voters"
            icon={<Users className="h-5 w-5" />}
            label="ভোটার তালিকা"
            value={bn(counts.voter)}
            sub={counts.todayVoter > 0 ? `+${bn(counts.todayVoter)} আজ` : "মোট রেকর্ড"}
            color="#2563eb"
          />
          {/* Storage */}
          <Link to="/storage" className="card-premium overflow-hidden p-4">
            <div
              className="mb-2 inline-flex h-9 w-9 items-center justify-center rounded-lg"
              style={{ backgroundColor: "#0ea5e922", color: "#0ea5e9" }}
            >
              <HardDrive className="h-5 w-5" />
            </div>
            <p className="text-[11px] text-muted-foreground">স্টোরেজ</p>
            <p className="text-lg font-bold leading-tight">
              {storage ? formatBytes(storage.used_bytes) : "…"}
            </p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${storagePct}%`,
                  background: storagePct > 80 ? "#ef4444" : storagePct > 60 ? "#f59e0b" : "#0ea5e9",
                }}
              />
            </div>
            <p className="mt-1 text-[10px] text-muted-foreground">
              {storage ? `${storagePct}% ব্যবহৃত · ${storage.limit_mb}MB` : ""}
            </p>
          </Link>

          {/* Referral */}
          <Link to="/referral" className="card-premium overflow-hidden p-4">
            <div
              className="mb-2 inline-flex h-9 w-9 items-center justify-center rounded-lg"
              style={{ backgroundColor: "#ec489922", color: "#ec4899" }}
            >
              <Gift className="h-5 w-5" />
            </div>
            <p className="text-[11px] text-muted-foreground">রেফারেল কোড</p>
            <p className="truncate text-base font-bold leading-tight">
              {profile?.referral_code || "—"}
            </p>
            <p className="mt-1 text-[10px] text-muted-foreground">শেয়ার করে ছাড় পান</p>
          </Link>
        </div>
      </section>

      {/* Secondary bento — services + upcoming */}
      <section>
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-muted-foreground">
          <TrendingUp className="h-4 w-4" /> সেবা ও আসন্ন
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <ServiceTile to="/tax" icon={<Receipt className="h-5 w-5" />} title="ট্যাক্স" color="#f59e0b" />
          <ServiceTile to="/vgf" icon={<ClipboardList className="h-5 w-5" />} title="VGF" color="#14b8a6" />
          <ServiceTile to="/notes" icon={<FileText className="h-5 w-5" />} title="নোট" color="#a855f7" />
          <ServiceTile to="/events" icon={<Calendar className="h-5 w-5" />} title="ইভেন্ট" color="#0ea5e9" />

          {/* Upcoming events — wide */}
          <Link
            to="/events"
            className="card-premium col-span-2 overflow-hidden p-4 sm:col-span-4"
          >
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg"
                  style={{ backgroundColor: "#f4734922", color: "#f47