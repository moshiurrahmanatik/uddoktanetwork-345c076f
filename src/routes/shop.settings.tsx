import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, User } from "lucide-react";
import { RequireAuth } from "@/components/RequireAuth";
import { OrgInfoSection } from "@/components/settings/OrgInfoSection";
import { StaffSection } from "@/components/settings/StaffSection";
import { AuditLogSection } from "@/components/settings/AuditLogSection";

export const Route = createFileRoute("/shop/settings")({
  head: () => ({ meta: [{ title: "দোকান সেটিংস" }] }),
  component: () => <RequireAuth><ShopSettings /></RequireAuth>,
});

function ShopSettings() {
  return (
    <div className="space-y-6">
      <div>
        <Link to="/dashboard" className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-primary">
          <ArrowLeft className="h-3.5 w-3.5" /> দোকান ড্যাশবোর্ড
        </Link>
        <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">দোকান সেটিংস</h1>
        <p className="text-sm text-muted-foreground">দোকানের নাম, ঠিকানা ও কর্মচারী ব্যবস্থাপনা — রসিদ ও প্রিন্টে ব্যবহৃত।</p>
      </div>

      <OrgInfoSection />
      <StaffSection />
      <AuditLogSection />

      <Link
        to="/profile"
        className="flex items-center justify-between rounded-2xl border border-border bg-card p-5 shadow-card transition-all hover:-translate-y-0.5 hover:border-primary hover:shadow-elegant"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <User className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold">মালিকের তথ্য</h2>
            <p className="text-xs text-muted-foreground">নাম, ফোন, ইমেইল — অ্যাকাউন্ট প্রোফাইলে সম্পাদনা করুন</p>
          </div>
        </div>
        <span className="text-xs font-semibold text-primary">দেখুন →</span>
      </Link>
    </div>
  );
}
