import { Link } from "@tanstack/react-router";
import { Briefcase, Store, Users, Sparkles, ArrowRight } from "lucide-react";

type Role = {
  key: "udyokta" | "shop" | "freelancer";
  chip: string;
  title: string;
  desc: string;
  cta: string;
  href: string;
  Icon: typeof Briefcase;
  grad: string; // tailwind gradient
  bullets: string[];
};

const ROLES: Role[] = [
  {
    key: "udyokta",
    chip: "উদ্যোক্তা / UDC",
    title: "ডিজিটাল সেন্টার পরিচালনা",
    desc: "জন্ম নিবন্ধন, NID OCR, ভোটার সার্চ, ভি.জি.এফ ও আবেদন ট্র্যাকিং।",
    cta: "উদ্যোক্তা হিসেবে শুরু",
    href: "/auth",
    Icon: Users,
    grad: "from-blue-500 via-indigo-500 to-violet-600",
    bullets: ["৭০+ সরকারি সেবা", "OCR ৯৯% সঠিক", "দৈনিক হিসাব"],
  },
  {
    key: "shop",
    chip: "কম্পিউটার দোকান",
    title: "POS ও স্টক ম্যানেজমেন্ট",
    desc: "ফটোকপি, প্রিন্ট, সেবা-ভিত্তিক বেচাকেনা, সাপ্লায়ার ও বাকি গ্রাহক।",
    cta: "দোকান হিসেবে শুরু",
    href: "/auth",
    Icon: Store,
    grad: "from-cyan-500 via-sky-500 to-blue-600",
    bullets: ["POS রিসিপ্ট", "লো-স্টক অ্যালার্ট", "বকেয়া ট্র্যাকিং"],
  },
  {
    key: "freelancer",
    chip: "ফ্রিল্যান্সার",
    title: "ক্লায়েন্ট, প্রজেক্ট ও ইনভয়েস",
    desc: "USD/BDT ইনভয়েস, টাইম ট্র্যাকিং, প্রজেক্ট স্ট্যাটাস ও আয়ের হিসাব।",
    cta: "ফ্রিল্যান্সার হিসেবে শুরু",
    href: "/auth",
    Icon: Briefcase,
    grad: "from-fuchsia-500 via-purple-500 to-indigo-600",
    bullets: ["USD/BDT ইনভয়েস", "টাইম ট্র্যাকিং", "মাসিক আয় রিপোর্ট"],
  },
];

export function RolesShowcase() {
  return (
    <section className="relative mx-auto max-w-6xl px-4 py-16 sm:py-20">
      <div className="mx-auto max-w-2xl text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-primary">
          <Sparkles className="h-3.5 w-3.5" /> ৩ ভূমিকা · এক প্ল্যাটফর্ম
        </span>
        <h2 className="mt-4 text-3xl font-bold sm:text-4xl">
          আপনি কোন ভূমিকায় কাজ করেন?
        </h2>
        <p className="mt-3 text-sm text-muted-foreground sm:text-base">
          উদ্যোক্তা, কম্পিউটার দোকান কিংবা ফ্রিল্যান্সার — প্রত্যেকের জন্য আলাদা ড্যাশবোর্ড ও ফিচার।
        </p>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-5 stagger md:grid-cols-3">
        {ROLES.map((r) => (
          <article
            key={r.key}
            className="card-premium group relative overflow-hidden p-6 sm:p-7"
          >
            <div
              aria-hidden
              className={`pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-gradient-to-br ${r.grad} opacity-20 blur-2xl transition-opacity duration-500 group-hover:opacity-40`}
            />
            <div
              aria-hidden
              className={`absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r ${r.grad}`}
            />

            <div className={`icon-tile mb-4 h-14 w-14 bg-gradient-to-br ${r.grad} text-white`}>
              <r.Icon className="h-7 w-7" />
            </div>

            <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">
              {r.chip}
            </span>
            <h3 className="mt-2 text-xl font-bold sm:text-2xl">{r.title}</h3>
            <p className="mt-1.5 text-sm text-muted-foreground">{r.desc}</p>

            <ul className="mt-4 space-y-1.5 text-xs">
              {r.bullets.map((b) => (
                <li key={b} className="flex items-center gap-2">
                  <span className={`h-1.5 w-1.5 rounded-full bg-gradient-to-r ${r.grad}`} />
                  {b}
                </li>
              ))}
            </ul>

            <Link
              to={r.href}
              className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-primary"
            >
              {r.cta}
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </article>
        ))}
      </div>
    </section>
  );
}
