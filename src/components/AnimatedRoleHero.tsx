import { Link } from "@tanstack/react-router";
import { Sparkles, Store, Briefcase, Users } from "lucide-react";
import heroImg from "@/assets/role-hero.jpg";

type Role = "udyokta" | "shop" | "freelancer";

const ROLE_CONTENT: Record<Role, { title: string; subtitle: string; cta: string; href: string; icon: React.ReactNode; chip: string }> = {
  udyokta: {
    chip: "উদ্যোক্তা",
    title: "আপনার নাগরিক সেবা কেন্দ্রের সব কাজ এক জায়গায়",
    subtitle: "ইউনিয়ন পরিষদ, পৌরসভা, উপজেলা ও সিটি কর্পোরেশন — জন্ম নিবন্ধন, ভোটার সার্চ, ভি.জি.এফ ও আবেদন ট্র্যাকিং, দ্রুত ও নির্ভুল।",
    cta: "ওয়ার্কস্পেসে যান",
    href: "/workspace",
    icon: <Users className="h-4 w-4" />,
  },
  shop: {
    chip: "কম্পিউটার দোকান",
    title: "POS, স্টক ও বকেয়া — সহজ হিসাব",
    subtitle: "বিক্রয়, খরচ, সাপ্লায়ার ও রিপোর্ট — দোকানের পুরো ব্যবস্থাপনা।",
    cta: "দোকান ড্যাশবোর্ড",
    href: "/dashboard",
    icon: <Store className="h-4 w-4" />,
  },
  freelancer: {
    chip: "ফ্রিল্যান্সার",
    title: "ক্লায়েন্ট, প্রজেক্ট ও ইনভয়েস — এক ড্যাশবোর্ডে",
    subtitle: "টাইম ট্র্যাকিং, USD/BDT ইনভয়েস ও মাসিক আয়ের হিসাব।",
    cta: "ফ্রিল্যান্সার হাব",
    href: "/freelancer",
    icon: <Briefcase className="h-4 w-4" />,
  },
};

export function AnimatedRoleHero({ role = "udyokta" }: { role?: Role }) {
  const c = ROLE_CONTENT[role];
  return (
    <section className="relative overflow-hidden rounded-3xl border border-border/60 bg-gradient-to-br from-primary/10 via-background to-accent/10 shadow-elegant">
      {/* animated blobs */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -top-20 -left-16 h-72 w-72 rounded-full bg-primary/30 blur-3xl animate-orb" />
        <div className="absolute -bottom-24 -right-10 h-80 w-80 rounded-full bg-accent/30 blur-3xl animate-orb" style={{ animationDelay: "1.5s" }} />
        <div className="absolute top-1/3 right-1/3 h-40 w-40 rounded-full bg-secondary/30 blur-3xl animate-orb" style={{ animationDelay: "3s" }} />
      </div>

      <div className="relative z-10 grid items-center gap-6 p-6 sm:p-8 md:grid-cols-2 md:gap-8 md:p-10">
        <div className="animate-fade-in space-y-4">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary backdrop-blur">
            <Sparkles className="h-3.5 w-3.5" /> {c.chip}
          </span>
          <h2 className="text-2xl font-bold leading-tight tracking-tight sm:text-3xl md:text-4xl">
            {c.title}
          </h2>
          <p className="text-sm text-muted-foreground sm:text-base">{c.subtitle}</p>
          <div className="flex flex-wrap gap-2 pt-2">
            <Link
              to={c.href}
              className="group inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-glow transition-all hover:-translate-y-0.5 hover:shadow-elegant"
            >
              {c.icon} {c.cta}
            </Link>
            <Link
              to="/help"
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-card/60 px-4 py-2.5 text-sm font-semibold backdrop-blur transition-all hover:border-primary/50 hover:text-primary"
            >
              ভিডিও গাইড
            </Link>
          </div>
        </div>

        <div className="relative animate-scale-in">
          <div className="absolute inset-0 rounded-2xl bg-gradient-to-tr from-primary/30 to-accent/30 blur-2xl" aria-hidden />
          <div className="relative overflow-hidden rounded-2xl border border-border/60 bg-card/40 shadow-glow backdrop-blur">
            <img
              src={heroImg}
              alt="উদ্যোক্তা, দোকানদার ও ফ্রিল্যান্সারদের জন্য ডিজিটাল প্ল্যাটফর্ম"
              loading="lazy"
              width={1536}
              height={768}
              className="block w-full transition-transform duration-700 ease-out hover:scale-[1.03]"
            />
            {/* floating chips */}
            <div className="pointer-events-none absolute left-3 top-3 hidden items-center gap-1.5 rounded-full bg-background/80 px-2.5 py-1 text-[11px] font-medium shadow-sm backdrop-blur sm:inline-flex animate-fade-in">
              <span className="h-1.5 w-1.5 rounded-full bg-success animate-pulse" /> লাইভ
            </div>
            <div className="pointer-events-none absolute bottom-3 right-3 hidden rounded-full bg-background/80 px-2.5 py-1 text-[11px] font-medium shadow-sm backdrop-blur sm:inline-flex animate-fade-in" style={{ animationDelay: "0.3s" }}>
              এক প্ল্যাটফর্মে সব সেবা
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
