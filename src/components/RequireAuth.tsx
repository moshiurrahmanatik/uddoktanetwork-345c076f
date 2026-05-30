import { useProfile } from "@/hooks/use-profile";
import { Link } from "@tanstack/react-router";
import { LogIn, Loader2, Clock, ShieldAlert, Ban } from "lucide-react";
import { ApplyForm } from "@/components/ApplyForm";

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, profile, isAdmin, loading, refresh } = useProfile();

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-border bg-card p-6 text-center shadow-card">
        <h2 className="text-lg font-bold">লগইন প্রয়োজন</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          এই সিস্টেম ব্যবহার করতে অ্যাকাউন্ট লাগবে।
        </p>
        <Link
          to="/auth"
          className="mt-4 inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-card hover:opacity-90"
        >
          <LogIn className="h-4 w-4" /> লগইন / সাইন-আপ
        </Link>
      </div>
    );
  }

  // Admin always allowed
  if (isAdmin) return <>{children}</>;

  const status = profile?.status ?? "pending";
  const isShop = profile?.account_type === "shop";
  const isFreelancer = profile?.account_type === "freelancer";

  if (status === "approved") return <>{children}</>;

  // Shop & Freelancer accounts are auto-approved at signup; let through legacy pending ones.
  if ((isShop || isFreelancer) && status !== "banned") return <>{children}</>;

  if (status === "banned") {
    return (
      <StatusCard
        icon={<Ban className="h-7 w-7" />}
        tone="destructive"
        title="অ্যাকাউন্ট ব্যান করা হয়েছে"
        msg="আপনার অ্যাকাউন্টটি অ্যাডমিন কর্তৃক ব্যান করা হয়েছে। বিস্তারিত জানতে যোগাযোগ করুন।"
      />
    );
  }

  if (status === "rejected") {
    return (
      <div className="space-y-4">
        <StatusCard
          icon={<ShieldAlert className="h-7 w-7" />}
          tone="destructive"
          title="ভেরিফিকেশন প্রত্যাখ্যাত"
          msg={profile?.notes || "আপনার ভেরিফিকেশন গ্রহণ করা হয়নি। সঠিক তথ্য দিয়ে আবার চেষ্টা করুন।"}
        />
        <ApplyForm profile={profile} onSubmitted={refresh} />
      </div>
    );
  }

  // pending
  if (profile?.submitted_at) {
    return (
      <StatusCard
        icon={<Clock className="h-7 w-7" />}
        tone="warning"
        title="ভেরিফিকেশন পর্যালোচনাধীন"
        msg="আপনার তথ্য সুপার এডমিনের কাছে পাঠানো হয়েছে। অনুমোদনের জন্য অপেক্ষা করুন।"
      />
    );
  }

  return <ApplyForm profile={profile} onSubmitted={refresh} />;
}

function StatusCard({
  icon,
  title,
  msg,
  tone,
}: {
  icon: React.ReactNode;
  title: string;
  msg: string;
  tone: "warning" | "destructive";
}) {
  const c =
    tone === "destructive"
      ? "border-destructive/40 bg-destructive/10 text-destructive"
      : "border-warning/40 bg-warning/10 text-warning";
  return (
    <div className={`mx-auto max-w-md rounded-2xl border ${c} p-6 text-center shadow-card`}>
      <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-background/60">
        {icon}
      </div>
      <h2 className="text-lg font-bold">{title}</h2>
      <p className="mt-1 text-sm opacity-90">{msg}</p>
    </div>
  );
}
