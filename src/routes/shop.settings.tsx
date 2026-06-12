import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Store, User, Users, Receipt, Boxes, FileText, HelpCircle, RefreshCw } from "lucide-react";
import { AccountGuard } from "@/components/AccountGuard";
import { OrgInfoSection } from "@/components/settings/OrgInfoSection";
import { StaffSection } from "@/components/settings/StaffSection";
import { AuditLogSection } from "@/components/settings/AuditLogSection";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useProfile } from "@/hooks/use-profile";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useState } from "react";

export const Route = createFileRoute("/shop/settings")({
  head: () => ({ meta: [{ title: "দোকান সেটিংস" }] }),
  component: () => <AccountGuard allow="shop"><ShopSettings /></AccountGuard>,
});

const quickLinks = [
  { to: "/shop/products", icon: Boxes, label: "পণ্য ও সেবা", desc: "তালিকা, দাম, স্টক" },
  { to: "/shop/sales", icon: Receipt, label: "বেচাকেনা", desc: "নতুন বিক্রয় ও রসিদ" },
  { to: "/shop/assets", icon: Boxes, label: "মূলধন ও সম্পদ", desc: "যন্ত্রপাতি, কাগজ/কালি" },
  { to: "/shop/reports", icon: FileText, label: "রিপোর্ট", desc: "আয়-ব্যয়, লাভ" },
];

function ShopSettings() {
  const { profile } = useProfile();
  const shopName = profile?.org_name?.trim() || "আপনার দোকান";
  const [backfilling, setBackfilling] = useState(false);

  const runBackfill = async () => {
    setBackfilling(true);
    try {
      const { data, error } = await (supabase as any).rpc("backfill_shop_consumable_usage", { p_user_id: null });
      if (error) throw error;
      const row = Array.isArray(data) ? data[0] : data;
      toast.success(`ব্যাকফিল সম্পন্ন — ${row?.processed_items ?? 0}টি আইটেম, ${row?.created_txns ?? 0}টি খরচ যুক্ত হয়েছে`);
    } catch (e: any) {
      toast.error(e?.message || "ব্যাকফিল ব্যর্থ হয়েছে");
    } finally {
      setBackfilling(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <Link to="/dashboard" className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-primary">
          <ArrowLeft className="h-3.5 w-3.5" /> ড্যাশবোর্ড
        </Link>
      </div>

      {/* Shop branded header */}
      <Card className="overflow-hidden border-primary/20 bg-gradient-to-br from-primary/10 via-primary/5 to-transparent p-5">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-elegant">
            <Store className="h-7 w-7" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">দোকান সেটিংস</p>
            <h1 className="truncate text-2xl font-bold">{shopName}</h1>
            <p className="text-xs text-muted-foreground mt-0.5">রসিদ ও প্রিন্টে এই নাম ব্যবহৃত হয়</p>
          </div>
        </div>
      </Card>

      {/* Quick nav cards */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {quickLinks.map((q) => (
          <Link key={q.to} to={q.to}
            className="group rounded-xl border border-border bg-card p-3 transition-all hover:-translate-y-0.5 hover:border-primary hover:shadow-card">
            <q.icon className="h-5 w-5 text-primary mb-1.5" />
            <p className="text-xs font-semibold">{q.label}</p>
            <p className="text-[10px] text-muted-foreground line-clamp-1">{q.desc}</p>
          </Link>
        ))}
      </div>

      {/* Org info */}
      <section className="space-y-2">
        <div className="flex items-center gap-2">
          <Store className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-bold tracking-tight">দোকানের তথ্য</h2>
        </div>
        <OrgInfoSection />
      </section>

      {/* Staff */}
      <section className="space-y-2">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-bold tracking-tight">কর্মচারী</h2>
        </div>
        <StaffSection />
      </section>

      {/* Owner profile link */}
      <Link
        to="/profile"
        className="flex items-center justify-between rounded-2xl border border-border bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-primary hover:shadow-elegant"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <User className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-semibold">মালিকের তথ্য</h3>
            <p className="text-[11px] text-muted-foreground">নাম, ফোন, ইমেইল — অ্যাকাউন্ট প্রোফাইলে সম্পাদনা</p>
          </div>
        </div>
        <span className="text-xs font-semibold text-primary">দেখুন →</span>
      </Link>

      {/* Help shortcut */}
      <Link
        to="/shop/help"
        className="flex items-center justify-between rounded-2xl border border-border bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-primary hover:shadow-elegant"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <HelpCircle className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-semibold">দোকান সহায়তা</h3>
            <p className="text-[11px] text-muted-foreground">দোকান হিসাব ব্যবহারের নির্দেশিকা</p>
          </div>
        </div>
        <span className="text-xs font-semibold text-primary">দেখুন →</span>
      </Link>

      {/* Backfill old sales */}
      <Card className="p-4 space-y-2">
        <div className="flex items-center gap-2">
          <RefreshCw className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-bold tracking-tight">পুরোনো বিক্রয়ের কাগজ/কালি ব্যাকফিল</h2>
        </div>
        <p className="text-[11px] text-muted-foreground">
          পণ্যে কাগজ/কালি ম্যাপিং সেট করার পর এই বোতাম চাপুন। যে পুরোনো বিক্রয়ের জন্য এখনো খরচ হিসাব হয়নি, সেগুলোর জন্য স্বয়ংক্রিয়ভাবে স্টক ও খরচ লেনদেন তৈরি হবে।
        </p>
        <Button size="sm" onClick={runBackfill} disabled={backfilling}>
          {backfilling ? "চলছে..." : "এখনই ব্যাকফিল করুন"}
        </Button>
      </Card>

      {/* Audit log */}
      <section className="space-y-2">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-bold tracking-tight">কার্যকলাপ লগ</h2>
        </div>
        <AuditLogSection />
      </section>
    </div>
  );
}
