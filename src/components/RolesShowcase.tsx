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
  tile: string; // --tile-color for icon-tile
  image: string;
  bullets: string[];
};

const ROLES: Role[] = [
  {
    key: "udyokta",
    chip: "উদ্যোক্তা / UDC",
    title: "নাগরিক সেবা কেন্দ্র পরিচালনা",
    desc: "ইউনিয়ন পরিষদ, পৌরসভা, উপজেলা ও সিটি কর্পোরেশন — জন্ম নিবন্ধন, NID OCR, ভোটার সার্চ, ভি.জি.এফ ও আবেদন ট্র্যাকিং।",
    cta: "উদ্যোক্তা হিসেবে শুরু",
    href: "/auth",
    Icon: Users,
    tile: "#6366f1",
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
    tile: "#0ea5e9",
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
    tile: "#db2777",
    image: freelancerImg,
    bullets: ["USD/BDT ইনভয়েস", "টাইম ট্র্যাকিং", "মাসিক আয় রিপোর্ট"],
  },
];

export function RolesShowcase() {
  return (
    <section className="relative mx-auto max-w-6xl px-4 py-16 sm:py-20">
      <div className="mx-auto max-w-2xl text-center animate-fade-in">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/5 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-primary">
          <Sparkles className="h-3.5 w-3.5" /> ৩ ভূমিকা · এক প্ল্যাটফর্ম
        </span>
        <h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
          আপনার কাজের ক্ষেত্র কোনটি?
        </h2>
        <p className="mt-3 text-sm text-muted-foreground sm:text-base">
          উদ্যোক্তা, কম্পিউটার দোকানের মালিক কিংবা ফ্রিল্যান্সার— সবার প্রয়োজনের কথা মাথায় রেখে আমাদের প্ল্যাটফর্মে রয়েছে সম্পূর্ণ ভিন্ন ভিন্ন ড্যাশবোর্ড ও বিশেষায়িত ফিচার।
        </p>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-4 stagger md:grid-cols-3">
        {ROLES.map((r, i) => (
          <article
            key={r.key}
            style={{ animationDelay: `${i * 120}ms` }}
            className="card-premium group flex flex-col overflow-hidden p-0"
          >
            {/* image header */}
            <div className="relative overflow-hidden">
              <img
                src={r.image}
                alt={`${r.chip} illustration`}
                loading="lazy"
                width={1024}
                height={640}
                className="block aspect-[16/9] w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
              />
              <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full border border-border/60 bg-background/85 px-2.5 py-1 text-[11px] font-semibold text-foreground backdrop-blur">
                {r.chip}
              </span>
            </div>

            {/* body */}
            <div className="flex flex-1 flex-col p-5 sm:p-6">
              <h3 className="text-xl font-bold sm:text-2xl">{r.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{r.desc}</p>

              <ul className="mt-3 space-y-1.5 text-sm">

                {r.bullets.map((b) => (
                  <li key={b} className="flex items-center gap-2">
                    <CheckCircle2
                      className="h-4 w-4 shrink-0"
                      style={{ color: r.tile }}
                    />
                    <span className="text-foreground/90">{b}</span>
                  </li>
                ))}
              </ul>

              <Link
                to={r.href}
                className="btn-shine mt-4 inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold shadow-elegant"
              >
                {r.cta}
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Link>

            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
