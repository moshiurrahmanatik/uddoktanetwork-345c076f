import { createFileRoute, Link } from "@tanstack/react-router";
import { BabyIcon, Users, Settings, LayoutDashboard, UserCircle2, ShieldCheck } from "lucide-react";
import { useProfile } from "@/hooks/use-profile";
import { RequireAuth } from "@/components/RequireAuth";
import { ApplyForm } from "@/components/ApplyForm";
import { DailyChargeNotice } from "@/components/DailyChargeNotice";
import { StorageMeter } from "@/components/StorageMeter";
import { ReferralWidget } from "@/components/ReferralWidget";

export const Route = createFileRoute("/dashboard")({
  head: () => ({
    meta: [
      { title: "ড্যাশবোর্ড — উদ্যোক্তা নেটওয়ার্ক" },
      { name: "description", content: "উদ্যোক্তা নেটওয়ার্কর ব্যক্তিগত ড্যাশবোর্ড — আপলোড, সার্চ ও ব্যবস্থাপনা।" },
      { property: "og:title", content: "ড্যাশবোর্ড — উদ্যোক্তা নেটওয়ার্ক" },
      { property: "og:description", content: "ব্যক্তিগত ড্যাশবোর্ড — আপলোড, সার্চ ও ব্যবস্থাপনা।" },
      { property: "og:url", content: "https://uddoktanetwork.com/dashboard" },
    ],
    links: [{ rel: "canonical", href: "https://uddoktanetwork.com/dashboard" }],
  }),
  component: () => (
    <RequireAuth>
      <DashboardPage />
    </RequireAuth>
  ),
});

function DashboardPage() {
  const { profile, isAdmin, refresh } = useProfile();
  const isShop = profile?.account_type === "shop";
  const showApply = !isAdmin && !isShop && profile?.status !== "approved";

  return (
    <div className="space-y-6">
      <div className="hero-mesh relative rounded-3xl p-6 shadow-glow sm:p-8">
        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-foreground/15 text-primary-foreground backdrop-blur">
            <LayoutDashboard className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">স্বাগতম, {profile?.full_name || profile?.email || "ইউজার"}!</h1>
            <p className="text-sm opacity-90">{isShop ? "দোকান ব্যবস্থাপনা — আপনার ব্যক্তিগত ড্যাশবোর্ড" : "উদ্যোক্তা নেটওয়ার্ক — আপনার ব্যক্তিগত ড্যাশবোর্ড"}</p>
          </div>
        </div>
        {isAdmin && (
          <Link
            to="/admin"
            className="relative z-10 mt-4 inline-flex items-center gap-2 rounded-xl bg-primary-foreground/15 px-3 py-2 text-xs font-semibold text-primary-foreground backdrop-blur hover:bg-primary-foreground/25"
          >
            <ShieldCheck className="h-4 w-4" /> সুপার এডমিন প্যানেলে যান
          </Link>
        )}
      </div>

      <DailyChargeNotice />
      <StorageMeter />
      {!isAdmin && <ReferralWidget />}

      {!isShop && (
        <section>
          <h2 className="mb-3 text-base font-semibold">আপলোড ও সার্চ</h2>
          <div className="colorize-icons grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Card to="/birth" icon={<BabyIcon className="h-6 w-6" />} title="জন্ম নিবন্ধন" desc="Excel আপলোড ও সার্চ" />
            <Card to="/voters" icon={<Users className="h-6 w-6" />} title="ভোটার তালিকা" desc="PDF আপলোড ও সার্চ" />
          </div>
        </section>
      )}

      {isShop && (
        <section>
          <Link to="/shop" className="card-premium flex items-center justify-between p-4">
            <div className="flex items-center gap-3">
              <div className="icon-tile h-10 w-10"><LayoutDashboard className="h-5 w-5" /></div>
              <div>
                <div className="font-semibold">দোকান ড্যাশবোর্ড</div>
                <p className="text-xs text-muted-foreground">আজকের বেচাকেনা, স্টক ও খরচ</p>
              </div>
            </div>
          </Link>
        </section>
      )}

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <UserCircle2 className="h-4 w-4" /> প্রোফাইল ম্যানেজমেন্ট
          </h2>
          <Link
            to="/profile"
            className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium hover:border-primary/60 hover:text-primary"
          >
            প্রোফাইল এডিট
          </Link>
        </div>
        {showApply && <ApplyForm profile={profile} onSubmitted={refresh} />}
      </section>

      <section>
        <Link to="/settings" className="card-premium flex items-center justify-between p-4">
          <div className="flex items-center gap-3">
            <div className="icon-tile h-10 w-10"><Settings className="h-5 w-5" /></div>
            <div>
              <div className="font-semibold">সেটিংস</div>
              <p className="text-xs text-muted-foreground">OCR ও অন্যান্য কনফিগারেশন</p>
            </div>
          </div>
        </Link>
      </section>
    </div>
  );
}

function Card({ to, icon, title, desc }: { to: string; icon: React.ReactNode; title: string; desc: string }) {
  return (
    <Link to={to} className="card-premium group block p-5">
      <div className="icon-tile mb-3 h-12 w-12">{icon}</div>
      <div className="text-lg font-bold">{title}</div>
      <p className="mt-1 text-xs text-muted-foreground">{desc}</p>
    </Link>
  );
}
