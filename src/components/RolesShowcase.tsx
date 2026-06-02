import { Link } from "@tanstack/react-router";
import { Briefcase, Store, Users, Sparkles, ArrowRight, CheckCircle2 } from "lucide-react";
import udyoktaImg from "@/assets/role-udyokta.jpg";
import shopImg from "@/assets/role-shop.jpg";
import freelancerImg from "@/assets/role-freelancer.jpg";

type Role = {
  key: "udyokta" | "shop" | "freelancer";
  chip: string;
  title: string;
  desc: string;
  cta: string;
  href: string;
  Icon: typeof Briefcase;
  grad: string;
  ring: string;
  glow: string;
  image: string;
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
    grad: "from-indigo-500 via-violet-500 to-fuchsia-500",
    ring: "ring-indigo-400/40",
    glow: "shadow-[0_20px_70px_-20px_rgba(99,102,241,0.55)]",
    image: udyoktaImg,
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
    grad: "from-cyan-400 via-sky-500 to-blue-600",
    ring: "ring-sky-400/40",
    glow: "shadow-[0_20px_70px_-20px_rgba(14,165,233,0.55)]",
    image: shopImg,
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
    grad: "from-fuchsia-500 via-pink-500 to-rose-500",
    ring: "ring-fuchsia-400/40",
    glow: "shadow-[0_20px_70px_-20px_rgba(217,70,239,0.55)]",
    image: freelancerImg,
    bullets: ["USD/BDT ইনভয়েস", "টাইম ট্র্যাকিং", "মাসিক আয় রিপোর্ট"],
  },
];

export function RolesShowcase() {
  return (
    <section className="relative mx-auto max-w-6xl overflow-hidden px-4 py-20 sm:py-24">
      {/* ambient animated background */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -left-24 top-10 h-72 w-72 rounded-full bg-indigo-500/20 blur-3xl animate-orb" />
        <div className="absolute right-0 top-40 h-80 w-80 rounded-full bg-fuchsia-500/20 blur-3xl animate-orb" style={{ animationDelay: "2s" }} />
        <div className="absolute bottom-0 left-1/3 h-72 w-72 rounded-full bg-sky-500/20 blur-3xl animate-orb" style={{ animationDelay: "4s" }} />
        {/* subtle dotted grid */}
        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "radial-gradient(currentColor 1px, transparent 1px)",
            backgroundSize: "22px 22px",
          }}
        />
      </div>

      <div className="mx-auto max-w-2xl text-center animate-fade-in">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-background/60 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-primary backdrop-blur-md">
          <Sparkles className="h-3.5 w-3.5 animate-pulse" /> ৩ ভূমিকা · এক প্ল্যাটফর্ম
        </span>
        <h2 className="mt-4 bg-gradient-to-r from-foreground via-foreground to-foreground/70 bg-clip-text text-3xl font-bold tracking-tight text-transparent sm:text-4xl md:text-5xl">
          আপনি কোন ভূমিকায় কাজ করেন?
        </h2>
        <p className="mt-3 text-sm text-muted-foreground sm:text-base">
          উদ্যোক্তা, কম্পিউটার দোকান কিংবা ফ্রিল্যান্সার — প্রত্যেকের জন্য আলাদা ড্যাশবোর্ড ও ফিচার।
        </p>
      </div>

      <div className="mt-12 grid grid-cols-1 gap-6 stagger md:grid-cols-3">
        {ROLES.map((r, i) => (
          <article
            key={r.key}
            style={{ animationDelay: `${i * 120}ms` }}
            className={`group relative overflow-hidden rounded-3xl border border-white/20 bg-white/40 p-[1.5px] backdrop-blur-xl transition-all duration-500 hover:-translate-y-2 hover:scale-[1.02] dark:border-white/10 dark:bg-white/5 ${r.glow}`}
          >
            {/* gradient border shimmer */}
            <div
              aria-hidden
              className={`absolute inset-0 -z-10 rounded-3xl bg-gradient-to-br ${r.grad} opacity-60 blur-sm transition-opacity duration-500 group-hover:opacity-100`}
            />

            <div className="relative h-full rounded-[calc(1.5rem-1.5px)] bg-card/80 p-6 backdrop-blur-xl sm:p-7">
              {/* image header */}
              <div className="relative -mx-2 -mt-2 mb-5 overflow-hidden rounded-2xl">
                <div className={`absolute inset-0 bg-gradient-to-br ${r.grad} opacity-30 mix-blend-overlay`} />
                <img
                  src={r.image}
                  alt={`${r.chip} illustration`}
                  loading="lazy"
                  width={1024}
                  height={1024}
                  className="block aspect-[16/10] w-full object-cover transition-transform duration-700 ease-out group-hover:scale-110"
                />
                {/* floating glass icon */}
                <div className={`absolute -bottom-5 right-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/40 bg-white/30 text-white shadow-xl backdrop-blur-md ring-2 ${r.ring}`}>
                  <div className={`absolute inset-0 rounded-2xl bg-gradient-to-br ${r.grad}`} />
                  <r.Icon className="relative h-7 w-7 drop-shadow" />
                </div>
                {/* live chip */}
                <div className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-white/40 bg-white/30 px-2.5 py-1 text-[11px] font-medium text-white shadow-sm backdrop-blur-md">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" /> Live
                </div>
              </div>

              <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">
                {r.chip}
              </span>
              <h3 className="mt-2 text-xl font-bold sm:text-2xl">{r.title}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{r.desc}</p>

              <ul className="mt-4 space-y-2 text-sm">
                {r.bullets.map((b) => (
                  <li key={b} className="flex items-center gap-2">
                    <CheckCircle2 className={`h-4 w-4 bg-gradient-to-r ${r.grad} bg-clip-text text-transparent`} style={{ stroke: "url(#)" }} />
                    <span className={`bg-gradient-to-r ${r.grad} bg-clip-text font-medium text-transparent`}>
                      {b}
                    </span>
                  </li>
                ))}
              </ul>

              <Link
                to={r.href}
                className={`mt-6 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r ${r.grad} px-4 py-2.5 text-sm font-semibold text-white shadow-lg transition-all hover:shadow-xl group-hover:gap-3`}
              >
                {r.cta}
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Link>

              {/* shine sweep */}
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/20 to-transparent transition-transform duration-1000 group-hover:translate-x-full"
              />
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
