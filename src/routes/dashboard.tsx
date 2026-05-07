import { createFileRoute, Link } from "@tanstack/react-router";
import {
  BabyIcon, Users, Settings, LayoutDashboard, UserCircle2,
  ShieldCheck, ArrowRight, Sparkles,
} from "lucide-react";
import { useProfile } from "@/hooks/use-profile";
import { RequireAuth } from "@/components/RequireAuth";
import { ApplyForm } from "@/components/ApplyForm";

export const Route = createFileRoute("/dashboard")({
  head: () => ({ meta: [{ title: "ড্যাশবোর্ড — তথ্য ব্যবস্থাপনা সিস্টেম" }] }),
  component: () => (
    <RequireAuth>
      <DashboardPage />
    </RequireAuth>
  ),
});

function DashboardPage() {
  const { profile, isAdmin, refresh } = useProfile();
  const name = profile?.full_name || profile?.email || "ইউজার";

  return (
    <div className="space-y-6 stagger">
      {/* Welcome card */}
      <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-white/[0.04] p-6 shadow-2xl backdrop-blur-xl">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-emerald-400/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-16 -left-16 h-56 w-56 rounded-full bg-indigo-500/20 blur-3xl" />

        <div className="relative flex flex-wrap items-center gap-4">
          <div className="relative">
            <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-emerald-400 to-indigo-500 opacity-60 blur-md" />
            <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-indigo-500 shadow-xl">
              <LayoutDashboard className="h-6 w-6 text-white" />
            </div>
          </div>
          <div className="flex-1 min-w-[200px]">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] text-white/70">
              <Sparkles className="h-3 w-3" /> ড্যাশবোর্ড
            </div>
            <h1 className="mt-1 text-2xl font-bold tracking-tight">
              স্বাগতম,{" "}
              <span className="bg-gradient-to-r from-emerald-300 to-indigo-300 bg-clip-text text-transparent">
                {name}
              </span>
            </h1>
            <p className="text-xs text-white/60">আজ আপনি কী করতে চান?</p>
          </div>
          {isAdmin && (
            <Link
              to="/admin"
              className="group inline-flex items-center gap-2 rounded-xl bg-gradient-to-br from-emerald-400 to-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-emerald-500/30 transition hover:shadow-emerald-500/50"
            >
              <ShieldCheck className="h-4 w-4" /> এডমিন প্যানেল
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </Link>
          )}
        </div>
      </div>

      {/* Quick actions */}
      <section>
        <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-white/50">আপলোড ও সার্চ</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <ActionCard
            to="/birth"
            icon={<BabyIcon className="h-6 w-6" />}
            title="জন্ম নিবন্ধন"
            desc="Excel আপলোড ও সার্চ"
            gradient="from-emerald-400 to-teal-600"
          />
          <ActionCard
            to="/voters"
            icon={<Users className="h-6 w-6" />}
            title="ভোটার তালিকা"
            desc="PDF আপলোড ও সার্চ"
            gradient="from-indigo-400 to-purple-600"
          />
        </div>
      </section>

      {/* Profile management */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-white/50">
            <UserCircle2 className="h-3.5 w-3.5" /> প্রোফাইল ম্যানেজমেন্ট
          </h2>
          <Link
            to="/profile"
            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-white/80 transition hover:bg-white/10 hover:text-white"
          >
            প্রোফাইল এডিট <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-1 backdrop-blur-xl">
          <div className="rounded-xl bg-white/[0.02] p-4">
            <ApplyForm profile={profile} onSubmitted={refresh} />
          </div>
        </div>
      </section>

      {/* Settings */}
      <Link
        to="/settings"
        className="group flex items-center justify-between rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-xl transition hover:border-white/20 hover:bg-white/[0.06]"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white">
            <Settings className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-semibold text-white">সেটিংস</div>
            <p className="text-xs text-white/50">OCR ও অন্যান্য কনফিগারেশন</p>
          </div>
        </div>
        <ArrowRight className="h-4 w-4 text-white/40 transition-transform group-hover:translate-x-0.5 group-hover:text-white" />
      </Link>
    </div>
  );
}

function ActionCard({
  to, icon, title, desc, gradient,
}: { to: string; icon: React.ReactNode; title: string; desc: string; gradient: string }) {
  return (
    <Link
      to={to}
      className="group relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-xl transition-all hover:-translate-y-1 hover:border-white/20 hover:shadow-2xl"
    >
      <div className={`pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-gradient-to-br ${gradient} opacity-20 blur-3xl transition group-hover:opacity-40`} />
      <div className="relative">
        <div className={`mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${gradient} text-white shadow-lg`}>
          {icon}
        </div>
        <div className="text-lg font-bold text-white">{title}</div>
        <p className="mt-1 text-xs text-white/60">{desc}</p>
        <div className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-white/70 transition group-hover:text-white">
          খুলুন <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
        </div>
      </div>
    </Link>
  );
}
