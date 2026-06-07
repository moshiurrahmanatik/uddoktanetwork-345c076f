import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { FileSpreadsheet, FileText, ArrowRight, Database, Users, BabyIcon, BookOpen, Sparkles, HandHeart, ScanLine, Wallet, ClipboardList, Receipt, Globe, IdCard, Plane, Landmark, ShieldCheck, Zap, HeartPulse, Store, LogIn, CheckCircle2, ShoppingCart, MessageCircle, LifeBuoy, Mail, PlayCircle, Video, BarChart3 } from "lucide-react";
import { TutorialVideos, useTutorials } from "@/components/TutorialVideos";
import { useBranding } from "@/lib/branding";
import { useBirthStore } from "@/lib/birth-store";
import { useVoterStore } from "@/lib/voter-store";
import { HomeDeliveryAlerts } from "@/components/HomeDeliveryAlerts";
import { AnalyticsDashboard } from "@/components/AnalyticsDashboard";
import { useAuth } from "@/hooks/use-auth";
import { useProfile } from "@/hooks/use-profile";
import { PageSpinner } from "@/components/RouteLoader";
import { DailyChargeNotice } from "@/components/DailyChargeNotice";
import { AnimatedRoleHero } from "@/components/AnimatedRoleHero";
import { RolesShowcase } from "@/components/RolesShowcase";
import { Briefcase } from "lucide-react";
import testimonial1 from "@/assets/testimonial-1.jpg";
import testimonial2 from "@/assets/testimonial-2.jpg";
import testimonial3 from "@/assets/testimonial-3.jpg";
import testimonial4 from "@/assets/testimonial-4.jpg";
import testimonial5 from "@/assets/testimonial-5.jpg";
import testimonial6 from "@/assets/testimonial-6.jpg";
import faqIllustration from "@/assets/faq-illustration.jpg";
import faqOrb from "@/assets/faq-orb.png";


const SITE_URL = "https://uddoktanetwork.com";
const OG_IMAGE = `${SITE_URL}/og-landing.jpg`;
const PAGE_TITLE = "উদ্যোক্তা নেটওয়ার্ক — ডিজিটাল ব্যবস্থাপনা প্ল্যাটফর্ম";
const PAGE_DESC = "জন্ম নিবন্ধন, ভোটার তালিকা ও NID OCR সার্চ; দৈনিক হিসাব, আবেদন ট্র্যাকিং, ভি.জি.এফ, ট্যাক্স, গ্রাহক CRM এবং দোকানের POS — উদ্যোক্তার পুরো ব্যবসা একটাই অ্যাপে, সম্পূর্ণ বাংলায়।";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: PAGE_TITLE },
      { name: "description", content: PAGE_DESC },
      { name: "keywords", content: "উদ্যোক্তা, UDC, ইউনিয়ন ডিজিটাল সেন্টার, পৌরসভা, উপজেলা, সিটি কর্পোরেশন, নাগরিক সেবা কেন্দ্র, জন্ম নিবন্ধন, ভোটার তালিকা, NID OCR, ভি.জি.এফ, কম্পিউটার দোকান, POS, বাংলা" },
      { property: "og:type", content: "website" },
      { property: "og:title", content: PAGE_TITLE },
      { property: "og:description", content: PAGE_DESC },
      { property: "og:image", content: OG_IMAGE },
      { property: "og:image:width", content: "1216" },
      { property: "og:image:height", content: "640" },
      { property: "og:url", content: SITE_URL },
      { property: "og:locale", content: "bn_BD" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: PAGE_TITLE },
      { name: "twitter:description", content: PAGE_DESC },
      { name: "twitter:image", content: OG_IMAGE },
    ],
    links: [{ rel: "canonical", href: SITE_URL + "/" }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "Organization",
              name: "উদ্যোক্তা নেটওয়ার্ক",
              alternateName: "Uddokta Network",
              url: SITE_URL,
              logo: `${SITE_URL}/icon-512.png`,
            },
            {
              "@type": "WebSite",
              name: "উদ্যোক্তা নেটওয়ার্ক",
              url: SITE_URL,
              inLanguage: "bn-BD",
              potentialAction: {
                "@type": "SearchAction",
                target: `${SITE_URL}/voters?q={search_term_string}`,
                "query-input": "required name=search_term_string",
              },
            },
          ],
        }),
      },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  // The home page (/) ALWAYS shows the public guest landing — regardless of
  // login state. Role-specific dashboards live on their own routes
  // (/dashboard, /shop, /freelancer) and are reachable from the sidebar/nav
  // after login. This prevents any flash of a role dashboard on "/".
  return <GuestLanding />;
}

// Kept for reference / not exported. The previous logged-in home view is now
// reachable only through the dedicated dashboard routes.
function _UnusedLoggedInHome() {
  const birthCount = useBirthStore((s) => s.records.length);
  const birthFiles = useBirthStore((s) => s.uploads.length);
  const voterCount = useVoterStore((s) => s.voters.length);
  const voterFiles = useVoterStore((s) => s.uploads.length);
  const { user, loading: authLoading } = useAuth();
  const { profile, loading: profileLoading } = useProfile();

  if (!authLoading && !user) {
    return <GuestLanding />;
  }

  if (authLoading || (user && profileLoading)) {
    return <PageSpinner label="লোড হচ্ছে…" />;
  }

  if (user && profile?.account_type === "shop") {
    return <Navigate to="/dashboard" replace />;
  }
  if (user && profile?.account_type === "freelancer") {
    return <Navigate to="/freelancer" replace />;
  }

  return (
    <div className="space-y-8">
      {/* Hero */}
      <section className="hero-mesh relative rounded-3xl px-6 py-10 shadow-glow sm:px-10 sm:py-14">
        <div className="relative z-10 max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary-foreground/20 bg-primary-foreground/10 px-3 py-1 text-xs font-medium backdrop-blur">
            <Sparkles className="h-3.5 w-3.5" /> উদ্যোক্তা নেটওয়ার্ক
          </span>
          <h1 className="mt-4 text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
            উদ্যোক্তার পুরো ব্যবসা — একটাই অ্যাপে
          </h1>
          <p className="mt-2 text-sm opacity-90 sm:text-base">
            জন্ম নিবন্ধন ও ভোটার সার্চ, NID OCR, দৈনিক আয়-ব্যয়, আবেদন ট্র্যাকিং, ভি.জি.এফ কর্মসূচি, ট্যাক্স আদায়, গ্রাহক CRM এবং কম্পিউটার দোকানের POS — সব কাজ এক জায়গায়, সম্পূর্ণ বাংলায়।
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <Link to="/birth" className="btn-shine inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold shadow-elegant">
              শুরু করুন <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to="/help" className="inline-flex items-center gap-2 rounded-xl border border-primary-foreground/30 bg-primary-foreground/10 px-4 py-2.5 text-sm font-semibold backdrop-blur hover:bg-primary-foreground/20">
              <BookOpen className="h-4 w-4" /> সহায়তা গাইড
            </Link>
          </div>
        </div>
      </section>

      <AnimatedRoleHero role="udyokta" />
      <RolesShowcase />

      {/* Quick stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <MiniStat label="জন্ম রেকর্ড" value={birthCount} icon={<BabyIcon className="h-4 w-4" />} />
        <MiniStat label="জন্ম ফাইল" value={birthFiles} icon={<FileSpreadsheet className="h-4 w-4" />} />
        <MiniStat label="ভোটার" value={voterCount} icon={<Users className="h-4 w-4" />} />
        <MiniStat label="ভোটার ফাইল" value={voterFiles} icon={<FileText className="h-4 w-4" />} />
      </div>

      <HomeDeliveryAlerts />

      {/* Govt services — glassy quick access */}
      <GovServicesQuickAccess />


      <div>
        <h2 className="mb-3 text-base font-bold sm:text-lg">প্রধান সেবাসমূহ</h2>
        <div className="grid grid-cols-1 gap-4 stagger md:grid-cols-2">
          {/* জন্ম নিবন্ধন */}
          <Link to="/birth" className="card-premium group block p-6 sm:p-7">
            <div className="icon-tile mb-4 h-14 w-14"><BabyIcon className="h-7 w-7" /></div>
            <h2 className="text-xl font-bold sm:text-2xl">জন্ম নিবন্ধন সার্চ</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Excel ফাইল আপলোড করে জন্ম নিবন্ধনের তথ্য অনুসন্ধান করুন
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 font-medium text-primary">
                <FileSpreadsheet className="h-3 w-3" /> .xlsx / .xls
              </span>
              {birthCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-success/10 px-2.5 py-1 font-medium text-success">
                  <Database className="h-3 w-3" />
                  {birthCount.toLocaleString("bn-BD")} রেকর্ড · {birthFiles} ফাইল
                </span>
              )}
            </div>
            <div className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-primary">
              শুরু করুন <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </div>
          </Link>

          {/* ভোটার */}
          <Link to="/voters" className="card-premium group block p-6 sm:p-7">
            <div className="icon-tile mb-4 h-14 w-14"><Users className="h-7 w-7" /></div>
            <h2 className="text-xl font-bold sm:text-2xl">ভোটার তালিকা সার্চ</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              PDF ভোটার তালিকা আপলোড করে NID ও নাম দিয়ে খুঁজুন
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 font-medium text-primary">
                <FileText className="h-3 w-3" /> .pdf
              </span>
              {voterCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-success/10 px-2.5 py-1 font-medium text-success">
                  <Database className="h-3 w-3" />
                  {voterCount.toLocaleString("bn-BD")} ভোটার · {voterFiles} ফাইল
                </span>
              )}
            </div>
            <div className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-primary">
              শুরু করুন <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </div>
          </Link>
        </div>
      </div>

      <div>
        <h2 className="mb-3 text-base font-bold sm:text-lg">উদ্যোক্তার দৈনন্দিন কাজ</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Link to="/ledger" className="card-premium group block p-6 sm:p-7">
            <div className="icon-tile mb-4 h-14 w-14"><Wallet className="h-7 w-7" /></div>
            <h3 className="text-xl font-bold sm:text-2xl">দৈনিক হিসাব</h3>
            <p className="mt-1.5 text-sm text-muted-foreground">
              সেবা, ফি, খরচ ও বকেয়া এক জায়গায় — দিনশেষে নিট আয় দেখুন
            </p>
            <div className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-primary">
              খুলুন <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </div>
          </Link>

          <Link to="/applications" className="card-premium group block p-6 sm:p-7">
            <div className="icon-tile mb-4 h-14 w-14"><ClipboardList className="h-7 w-7" /></div>
            <h3 className="text-xl font-bold sm:text-2xl">আবেদন ট্র্যাকিং</h3>
            <p className="mt-1.5 text-sm text-muted-foreground">
              জন্মনিবন্ধন, NID, সনদ — সব আবেদনের ৬ ধাপের অগ্রগতি দেখুন
            </p>
            <div className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-primary">
              খুলুন <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </div>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Link to="/vgf" className="card-premium group flex items-center gap-4 p-5 sm:p-6">
          <div className="icon-tile h-12 w-12 sm:h-14 sm:w-14"><HandHeart className="h-6 w-6 sm:h-7 sm:w-7" /></div>
          <div className="flex-1">
            <h2 className="text-lg font-bold sm:text-xl">ভি.জি.এফ কর্মসূচি</h2>
            <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
              ত্রাণ বিতরণ ও সুবিধাভোগী ব্যবস্থাপনা
            </p>
          </div>
          <ArrowRight className="h-5 w-5 text-primary transition-transform group-hover:translate-x-1" />
        </Link>

        <Link to="/nid-scan" className="card-premium group flex items-center gap-4 p-5 sm:p-6">
          <div className="icon-tile h-12 w-12 sm:h-14 sm:w-14"><ScanLine className="h-6 w-6 sm:h-7 sm:w-7" /></div>
          <div className="flex-1">
            <h2 className="text-lg font-bold sm:text-xl">NID OCR স্ক্যানার</h2>
            <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
              ছবি থেকে অটোমেটিক NID তথ্য
            </p>
          </div>
          <ArrowRight className="h-5 w-5 text-primary transition-transform group-hover:translate-x-1" />
        </Link>

        <Link to="/birth-ocr" className="card-premium group flex items-center gap-4 p-5 sm:p-6">
          <div className="icon-tile h-12 w-12 sm:h-14 sm:w-14"><BabyIcon className="h-6 w-6 sm:h-7 sm:w-7" /></div>
          <div className="flex-1">
            <h2 className="text-lg font-bold sm:text-xl">জন্ম নিবন্ধন OCR</h2>
            <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
              জন্মসনদের ছবি থেকে অটোমেটিক তথ্য
            </p>
          </div>
          <ArrowRight className="h-5 w-5 text-primary transition-transform group-hover:translate-x-1" />
        </Link>

        <Link to="/tax" className="card-premium group flex items-center gap-4 p-5 sm:p-6">
          <div className="icon-tile h-12 w-12 sm:h-14 sm:w-14"><Receipt className="h-6 w-6 sm:h-7 sm:w-7" /></div>
          <div className="flex-1">
            <h2 className="text-lg font-bold sm:text-xl">ট্যাক্স / কর</h2>
            <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
              করদাতা ও কর আদায়ের হিসাব
            </p>
          </div>
          <ArrowRight className="h-5 w-5 text-primary transition-transform group-hover:translate-x-1" />
        </Link>

        <Link to="/lists" className="card-premium group flex items-center gap-4 p-5 sm:p-6">
          <div className="icon-tile h-12 w-12 sm:h-14 sm:w-14"><ClipboardList className="h-6 w-6 sm:h-7 sm:w-7" /></div>
          <div className="flex-1">
            <h2 className="text-lg font-bold sm:text-xl">কাস্টম তালিকা</h2>
            <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
              অটোরিকশা/খেলোয়াড় ইত্যাদি — NID স্ক্যান করে সদস্য যোগ
            </p>
          </div>
          <ArrowRight className="h-5 w-5 text-primary transition-transform group-hover:translate-x-1" />
        </Link>
      </div>

      <Link
        to="/help"
        className="group flex items-center gap-3 rounded-2xl border border-primary/30 bg-primary/5 p-4 transition-all hover:-translate-y-0.5 hover:border-primary hover:shadow-elegant"
      >
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
          <BookOpen className="h-5 w-5" />
        </div>
        <div className="flex-1">
          <div className="flex items-center gap-1.5 text-sm font-semibold">
            প্রথমবার ব্যবহার করছেন? <Sparkles className="h-3.5 w-3.5 text-primary" />
          </div>
          <div className="text-xs text-muted-foreground">সহায়তা গাইড দেখুন — ধাপে ধাপে কিভাবে ব্যবহার করবেন</div>
        </div>
        <ArrowRight className="h-4 w-4 text-primary transition-transform group-hover:translate-x-1" />
      </Link>

      {user && (
        <div>
          <h2 className="mb-3 text-base font-bold sm:text-lg">পরিসংখ্যান ও বিশ্লেষণ</h2>
          <AnalyticsDashboard />
        </div>
      )}
    </div>
  );
}

function GovServicesQuickAccess() {
  const quick = [
    { icon: IdCard, label: "NID", grad: "from-blue-500 to-indigo-600" },
    { icon: BabyIcon, label: "জন্ম নিবন্ধন", grad: "from-pink-500 to-rose-600" },
    { icon: Plane, label: "পাসপোর্ট", grad: "from-sky-500 to-cyan-600" },
    { icon: Landmark, label: "ভূমি", grad: "from-amber-500 to-orange-600" },
    { icon: Receipt, label: "কর / NBR", grad: "from-emerald-500 to-teal-600" },
    { icon: ShieldCheck, label: "পুলিশ", grad: "from-slate-600 to-zinc-700" },
    { icon: HeartPulse, label: "স্বাস্থ্য", grad: "from-red-500 to-rose-600" },
    { icon: Zap, label: "বিদ্যুৎ বিল", grad: "from-yellow-500 to-amber-600" },
  ];
  return (
    <section className="relative overflow-hidden rounded-3xl border border-white/20 bg-gradient-to-br from-primary/20 via-primary/5 to-transparent p-5 shadow-elegant backdrop-blur-xl sm:p-6">
      {/* decorative blobs */}
      <div aria-hidden className="pointer-events-none absolute -top-16 -right-10 h-48 w-48 rounded-full bg-primary/30 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-20 -left-10 h-52 w-52 rounded-full bg-accent/30 blur-3xl" />

      <div className="relative z-10 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-background/60 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-primary backdrop-blur">
            <Globe className="h-3 w-3" /> A → Z সরকারি সেবা
          </div>
          <h2 className="mt-2 text-lg font-bold leading-tight sm:text-xl">এক ক্লিকে সকল সরকারি সেবা</h2>
          <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
            ৭০+ অফিসিয়াল পোর্টাল — খুঁজুন, বুকমার্ক করুন, দ্রুত খুলুন।
          </p>
        </div>
        <Link
          to="/services"
          className="hidden shrink-0 items-center gap-1.5 rounded-xl border border-primary/30 bg-background/70 px-3 py-1.5 text-xs font-semibold text-primary backdrop-blur transition hover:bg-primary hover:text-primary-foreground sm:inline-flex"
        >
          সব দেখুন <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="relative z-10 mt-4 grid grid-cols-4 gap-2 sm:grid-cols-8 sm:gap-2.5">
        {quick.map(({ icon: Icon, label, grad }) => (
          <Link
            key={label}
            to="/services"
            className="group/chip flex flex-col items-center gap-1.5 rounded-2xl border border-white/30 bg-background/50 p-2.5 text-center shadow-sm backdrop-blur-md transition hover:-translate-y-0.5 hover:border-primary/50 hover:bg-background/80 hover:shadow-md"
          >
            <span className={`flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br ${grad} text-white shadow-md transition group-hover/chip:scale-110 sm:h-10 sm:w-10`}>
              <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
            </span>
            <span className="line-clamp-1 text-[10px] font-semibold sm:text-[11px]">{label}</span>
          </Link>
        ))}
      </div>

      <Link
        to="/services"
        className="relative z-10 mt-3 flex items-center justify-center gap-1.5 rounded-xl border border-primary/30 bg-background/70 px-3 py-2 text-xs font-semibold text-primary backdrop-blur transition hover:bg-primary hover:text-primary-foreground sm:hidden"
      >
        সব সেবা দেখুন <ArrowRight className="h-3.5 w-3.5" />
      </Link>
    </section>
  );
}

function MiniStat({ label, value, icon }: { label: string; value: number; icon: React.ReactNode }) {
  return (
    <div className="stat-tile">
      <div className="relative z-10 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-[11px] text-muted-foreground">{label}</div>
          <div className="mt-0.5 font-mono text-xl font-bold sm:text-2xl">{value.toLocaleString("bn-BD")}</div>
        </div>
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">{icon}</div>
      </div>
    </div>
  );
}

function GuestLanding() {
  const branding = useBranding();

  const bento = [
    { icon: Wallet, title: "দৈনিক হিসাব", desc: "আয়, খরচ, বকেয়া ও নিট আয় — দিনশেষে স্বয়ংক্রিয় সারাংশ।", grad: "from-emerald-500 to-teal-600" },
    { icon: ScanLine, title: "NID OCR", desc: "ছবি থেকে অটোমেটিক NID তথ্য — ৯৯% সঠিকতা।", grad: "from-blue-500 to-indigo-600" },
    { icon: BabyIcon, title: "জন্ম নিবন্ধন", desc: "Excel আপলোড → তাৎক্ষণিক সার্চ ও OCR।", grad: "from-pink-500 to-rose-600" },
    { icon: Users, title: "ভোটার তালিকা", desc: "PDF থেকে নাম, NID, ঠিকানা খুঁজুন।", grad: "from-violet-500 to-fuchsia-600" },
    { icon: HandHeart, title: "ভি.জি.এফ", desc: "ত্রাণ বিতরণ ও সুবিধাভোগী QR ব্যবস্থাপনা।", grad: "from-amber-500 to-orange-600" },
    { icon: Store, title: "কম্পিউটার দোকান POS", desc: "ফটোকপি, প্রিন্ট, NID আবেদন — সেবাভিত্তিক বেচাকেনা।", grad: "from-cyan-500 to-sky-600" },
    { icon: Briefcase, title: "ফ্রিল্যান্সার ওয়ার্কস্পেস", desc: "ক্লায়েন্ট, প্রজেক্ট, USD/BDT ইনভয়েস ও টাইম ট্র্যাকিং।", grad: "from-fuchsia-500 to-purple-600" },
    { icon: Globe, title: "৭০+ সরকারি সেবা", desc: "এক ক্লিকে অফিসিয়াল পোর্টালে যান।", grad: "from-slate-600 to-zinc-700" },
    { icon: ClipboardList, title: "আবেদন ট্র্যাকিং", desc: "জন্মনিবন্ধন, NID, সনদ — ৬ ধাপের অগ্রগতি।", grad: "from-indigo-500 to-blue-600" },
    { icon: Receipt, title: "ট্যাক্স / কর", desc: "করদাতা, কর আদায় ও রসিদের পূর্ণ হিসাব।", grad: "from-emerald-500 to-green-600" },
    { icon: ShoppingCart, title: "বেচাকেনা ও স্টক", desc: "পণ্য/সেবা, লো-স্টক অ্যালার্ট, বাকি গ্রাহক।", grad: "from-orange-500 to-red-600" },
    { icon: Database, title: "কাস্টম তালিকা", desc: "অটোরিকশা, খেলোয়াড় — NID স্ক্যানে সদস্য যোগ।", grad: "from-fuchsia-500 to-pink-600" },
    { icon: HeartPulse, title: "গ্রাহক ও সরবরাহকারী", desc: "যোগাযোগ, বাকি ও লেনদেনের ইতিহাস।", grad: "from-rose-500 to-pink-600" },
    { icon: FileText, title: "নোটস ও রিমাইন্ডার", desc: "গুরুত্বপূর্ণ কাজ ও দিনক্ষণের নোটিফিকেশন।", grad: "from-yellow-500 to-amber-600" },
    { icon: BookOpen, title: "রিপোর্ট ও বিশ্লেষণ", desc: "দিন/মাস/বছরের আয়-ব্যয় চার্ট ও PDF।", grad: "from-teal-500 to-cyan-600" },
    { icon: Wallet, title: "ওয়ালেট ও রিচার্জ", desc: "ইন-অ্যাপ ব্যালেন্স, রিচার্জ ও লেনদেন লগ।", grad: "from-lime-500 to-emerald-600" },
    { icon: ShieldCheck, title: "নিরাপদ ব্যাকআপ", desc: "ক্লাউড ব্যাকআপ ও Row-Level Security।", grad: "from-slate-600 to-gray-700" },
    { icon: Sparkles, title: "রেফারাল প্রোগ্রাম", desc: "বন্ধু আনলে দু'জনের জন্যই বোনাস।", grad: "from-purple-500 to-violet-600" },
    { icon: LifeBuoy, title: "ফিডব্যাক ও সাপোর্ট", desc: "সমস্যা রিপোর্ট ও সরাসরি সাহায্য।", grad: "from-sky-500 to-blue-600" },
  ];

  const steps: {
    n: string;
    title: string;
    desc: string;
    icon: typeof Wallet;
    grad: string;
    chips: string[];
  }[] = [
    {
      n: "১",
      title: "অ্যাকাউন্ট খুলুন",
      desc: "১ মিনিটে সাইনআপ — উদ্যোক্তা / UDC, কম্পিউটার দোকান অথবা ফ্রিল্যান্সার হিসেবে। আপনার ভূমিকা অনুযায়ী মেনু ও ড্যাশবোর্ড স্বয়ংক্রিয়ভাবে সাজানো হবে।",
      icon: LogIn,
      grad: "from-blue-500 to-indigo-600",
      chips: ["৩ ধরনের অ্যাকাউন্ট", "ইমেইল ভেরিফিকেশন", "ক্রেডিট কার্ড লাগে না"],
    },
    {
      n: "২",
      title: "ডেটা ইমপোর্ট ও OCR",
      desc: "জন্ম নিবন্ধনের Excel, ভোটার তালিকার PDF আপলোড করুন; NID/জন্মসনদের ছবি থেকে এক ক্লিকে OCR — সিঙ্গেল বা ব্যাচ স্ক্যানে সেকেন্ডে ডেটা প্রস্তুত।",
      icon: ScanLine,
      grad: "from-cyan-500 to-sky-600",
      chips: ["Excel / PDF আপলোড", "NID OCR ৯৯%", "ব্যাচ OCR স্ক্যান"],
    },
    {
      n: "৩",
      title: "দৈনিক সেবা পরিচালনা",
      desc: "জন্ম নিবন্ধন ও ভোটার সার্চ, ভি.জি.এফ বিতরণ, ট্যাক্স আদায়, কাস্টম তালিকা, আবেদন ট্র্যাকিং ও গ্রাহক CRM — সব এক জায়গায়।",
      icon: HandHeart,
      grad: "from-emerald-500 to-teal-600",
      chips: ["আবেদন ট্র্যাকিং", "ভি.জি.এফ", "ট্যাক্স", "গ্রাহক CRM"],
    },
    {
      n: "৪",
      title: "ব্যবসা ও ফ্রিল্যান্স",
      desc: "কম্পিউটার দোকানের জন্য POS, পণ্য/স্টক, বাকির খাতা ও সাপ্লাইয়ার; ফ্রিল্যান্সারের জন্য ক্লায়েন্ট, প্রজেক্ট, USD/BDT ইনভয়েস ও টাইম ট্র্যাকিং।",
      icon: Store,
      grad: "from-fuchsia-500 to-purple-600",
      chips: ["POS ও স্টক", "বাকির খাতা", "ইনভয়েস", "টাইম ট্র্যাকিং"],
    },
    {
      n: "৫",
      title: "রিপোর্ট ও বিশ্লেষণ",
      desc: "দিন/মাস/বছরের আয়-ব্যয় চার্ট, লাভ-ক্ষতির বিশ্লেষণ এবং PDF/Excel রিপোর্ট — এক ক্লিকেই এক্সপোর্ট করে শেয়ার করুন।",
      icon: BarChart3,
      grad: "from-amber-500 to-orange-600",
      chips: ["চার্ট ও গ্রাফ", "PDF এক্সপোর্ট", "মাসিক রিপোর্ট"],
    },
    {
      n: "৬",
      title: "ব্যাকআপ ও বৃদ্ধি",
      desc: "নিরাপদ ক্লাউড ব্যাকআপ, নোটিফিকেশন, ক্যালেন্ডার রিমাইন্ডার এবং রেফারাল প্রোগ্রামে বন্ধু এনে দুজনেই বোনাস পান — ব্যবসা বাড়ান নিশ্চিন্তে।",
      icon: ShieldCheck,
      grad: "from-rose-500 to-pink-600",
      chips: ["ক্লাউড ব্যাকআপ", "ক্যালেন্ডার", "রেফারাল বোনাস"],
    },
  ];


  const testimonials = [
    {
      name: "মোঃ রফিকুল ইসলাম",
      role: "উদ্যোক্তা, ইউনিয়ন পরিষদ — রংপুর",
      quote: "আগে খাতায় হিসাব রাখতাম, এখন এক ক্লিকে দিনশেষের রিপোর্ট পাই। জীবন সহজ হয়ে গেছে।",
      avatar: testimonial1,
    },
    {
      name: "সাবিনা আক্তার",
      role: "UDC, কুমিল্লা",
      quote: "জন্ম নিবন্ধন সার্চ আগে ঘণ্টা লাগত — এখন ৫ সেকেন্ডে পাই। গ্রাহক খুশি।",
      avatar: testimonial2,
    },
    {
      name: "তানভীর আহমেদ",
      role: "নাগরিক সেবা কেন্দ্র — চট্টগ্রাম",
      quote: "পৌরসভা ও সিটি কর্পোরেশনের আবেদন ট্র্যাকিং একসাথে — সময় অনেক বাঁচে।",
      avatar: testimonial3,
    },
    {
      name: "জাহিদ হাসান",
      role: "কম্পিউটার দোকান, ঢাকা",
      quote: "ফটোকপি, প্রিন্ট, NID আবেদন — সব সেবার আলাদা হিসাব। মাস শেষে আয় পরিষ্কার।",
      avatar: testimonial4,
    },
    {
      name: "নুসরাত জাহান",
      role: "ফ্রিল্যান্সার, সিলেট",
      quote: "USD/BDT ইনভয়েস আর টাইম ট্র্যাকিং একসাথে — ক্লায়েন্টকে প্রফেশনাল রসিদ পাঠাতে পারি।",
      avatar: testimonial5,
    },
    {
      name: "আবদুল করিম",
      role: "পৌরসভা উদ্যোক্তা — খুলনা",
      quote: "ভি.জি.এফ বিতরণে QR স্ক্যান করেই কাজ হয়, ডুপ্লিকেট আর নেই। দারুণ কাজের সফটওয়্যার।",
      avatar: testimonial6,
    },
  ];

  const trustLogos = ["UDC", "ইউনিয়ন পরিষদ", "পৌরসভা", "উপজেলা", "সিটি কর্পোরেশন", "জন্ম নিবন্ধন", "NID সেবা", "ভূমি অফিস", "পাসপোর্ট", "NBR"];

  return (
    <div className="w-full overflow-hidden">
      {/* ========== HERO ========== */}
      <section className="relative isolate overflow-hidden">
        {/* Background layers — softer, cleaner */}
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-b from-background via-background to-primary/5" />
        <div aria-hidden className="absolute inset-0 -z-10 opacity-40 sm:opacity-100 [background-image:linear-gradient(to_right,color-mix(in_oklab,var(--foreground)_5%,transparent)_1px,transparent_1px),linear-gradient(to_bottom,color-mix(in_oklab,var(--foreground)_5%,transparent)_1px,transparent_1px)] [background-size:40px_40px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />
        {/* Soft aurora — moved farther from text, lighter on mobile */}
        <div aria-hidden className="animate-orb absolute -top-40 -left-40 -z-10 h-[360px] w-[360px] rounded-full bg-primary/15 blur-3xl sm:bg-primary/25" />
        <div aria-hidden className="animate-orb-rev absolute -top-32 right-[-160px] -z-10 h-[400px] w-[400px] rounded-full bg-fuchsia-500/10 blur-3xl sm:bg-fuchsia-500/20" />
        <div aria-hidden className="absolute bottom-[-220px] left-1/2 -z-10 h-[460px] w-[640px] -translate-x-1/2 rounded-full bg-sky-500/10 blur-3xl sm:bg-sky-500/15" />

        <div className="mx-auto grid max-w-6xl items-center gap-8 px-5 pt-4 pb-12 sm:gap-10 sm:px-8 sm:pt-8 sm:pb-20 lg:grid-cols-12 lg:gap-12 lg:px-4 lg:pt-12 lg:pb-28">
          {/* Left: copy */}
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-medium text-primary backdrop-blur">
              <Sparkles className="h-3.5 w-3.5" /> বাংলাদেশের #১ উদ্যোক্তা প্ল্যাটফর্ম
            </span>
            <h1 className="mt-4 text-[1.6rem] font-extrabold leading-[1.3] tracking-tight sm:mt-5 sm:text-[2.25rem] sm:leading-[1.25] md:text-[2.75rem] lg:text-[3.25rem] lg:leading-[1.15]">
              উদ্যোক্তা, কম্পিউটার দোকান ও ফ্রিল্যান্সারদের{" "}
              <span className="text-shine block mt-1 sm:mt-2">দৈনন্দিন কাজের সম্পূর্ণ সমাধান</span>
            </h1>
            <p className="mt-4 max-w-xl text-[0.95rem] leading-relaxed text-muted-foreground sm:mt-5 sm:text-base md:text-lg">
              হিসাব, আবেদন, জন্ম নিবন্ধন, ভোটার, ভি.জি.এফ, NID OCR, বেচাকেনা এবং ক্লায়েন্ট/প্রজেক্ট/ইনভয়েস — সব এক প্ল্যাটফর্মে, সম্পূর্ণ বাংলায়।
            </p>

            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/auth" className="btn-shine group inline-flex items-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold shadow-elegant">
                <LogIn className="h-4 w-4" /> বিনামূল্যে শুরু করুন
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Link>
              <a href="#demo" className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-6 py-3.5 text-sm font-semibold shadow-card hover:border-primary hover:text-primary">
                <Sparkles className="h-4 w-4" /> লাইভ ডেমো দেখুন
              </a>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-success" /> সম্পূর্ণ বাংলায়</span>
              <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-success" /> মোবাইল ফ্রেন্ডলি</span>
              <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-success" /> নিরাপদ ক্লাউড ব্যাকআপ</span>
              <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-success" /> ক্রেডিট কার্ড লাগে না</span>
            </div>

            {/* Mini stats */}
            <div className="mt-9 grid grid-cols-3 gap-3 sm:max-w-md">
              {[
                ["৫০০০+", "সক্রিয় ব্যবহারকারী"],
                ["৭০+", "সরকারি সেবা"],
                ["৯৯%", "OCR সঠিকতা"],
              ].map(([v, l]) => (
                <div key={l} className="rounded-xl border border-border bg-card/60 p-3 backdrop-blur">
                  <div className="font-mono text-xl font-extrabold text-primary sm:text-2xl">{v}</div>
                  <div className="mt-0.5 text-[11px] text-muted-foreground">{l}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Right: floating preview mock */}
          <div className="relative lg:col-span-5">
            <div className="animate-float-y relative mx-auto max-w-md">
              {/* Glow */}
              <div aria-hidden className="absolute -inset-6 rounded-3xl bg-gradient-to-br from-primary/40 via-primary-glow/30 to-fuchsia-500/30 opacity-60 blur-2xl" />
              {/* Window */}
              <div className="relative overflow-hidden rounded-3xl border border-border bg-card shadow-elegant">
                <div className="flex items-center gap-1.5 border-b border-border bg-muted/40 px-3 py-2.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
                  <span className="h-2.5 w-2.5 rounded-full bg-yellow-400" />
                  <span className="h-2.5 w-2.5 rounded-full bg-green-400" />
                  <span className="ml-2 truncate text-[10px] text-muted-foreground">{branding.siteName} — ড্যাশবোর্ড</span>
                </div>
                <div className="space-y-3 p-4">
                  <div className="rounded-xl bg-gradient-to-br from-emerald-500/15 to-teal-500/10 p-3.5">
                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground">আজকের নিট আয়</div>
                    <div className="mt-0.5 font-mono text-2xl font-extrabold text-emerald-600">৳ ৪,২৫০</div>
                    <div className="mt-1 text-[10px] text-emerald-600/80">▲ গতকালের চেয়ে ১২% বেশি</div>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {[["আবেদন", "১২", "from-blue-500 to-indigo-500"], ["সেবা", "২৮", "from-pink-500 to-rose-500"], ["গ্রাহক", "৪৫", "from-amber-500 to-orange-500"]].map(([k, v, g]) => (
                      <div key={k} className="rounded-lg border border-border bg-background p-2">
                        <div className={`h-1 w-full rounded-full bg-gradient-to-r ${g}`} />
                        <div className="mt-1.5 text-[10px] text-muted-foreground">{k}</div>
                        <div className="font-mono text-sm font-bold">{v}</div>
                      </div>
                    ))}
                  </div>
                  <div className="space-y-1.5">
                    {[["জন্ম নিবন্ধন সার্চ", "✓"], ["NID OCR — মোঃ করিম", "✓"], ["ফটোকপি — ৪০ পেজ", "৳ ৮০"]].map(([t, s]) => (
                      <div key={t} className="flex items-center justify-between rounded-lg bg-background px-2.5 py-1.5 text-[11px]">
                        <span className="truncate">{t}</span>
                        <span className="font-mono text-primary">{s}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Floating chips */}
              <div className="absolute -left-6 top-16 hidden rounded-xl border border-border bg-card px-3 py-2 shadow-elegant sm:block">
                <div className="flex items-center gap-2 text-xs">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-500/15 text-blue-600"><ScanLine className="h-3.5 w-3.5" /></span>
                  <div>
                    <div className="font-semibold">NID স্ক্যান হচ্ছে…</div>
                    <div className="text-[10px] text-muted-foreground">৯৯% সঠিকতা</div>
                  </div>
                </div>
              </div>
              <div className="absolute -right-6 bottom-10 hidden rounded-xl border border-border bg-card px-3 py-2 shadow-elegant sm:block">
                <div className="flex items-center gap-2 text-xs">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-600"><CheckCircle2 className="h-3.5 w-3.5" /></span>
                  <div>
                    <div className="font-semibold">নতুন সেবা যোগ</div>
                    <div className="text-[10px] text-muted-foreground">এইমাত্র সংরক্ষিত</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Trust marquee */}
        <div className="relative border-y border-border/60 bg-card/40 py-4 backdrop-blur">
          <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-background to-transparent" />
          <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-background to-transparent" />
          <div className="overflow-hidden">
            <div className="animate-marquee flex w-max gap-10 whitespace-nowrap text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {[...trustLogos, ...trustLogos].map((t, i) => (
                <span key={i} className="inline-flex items-center gap-2">
                  <ShieldCheck className="h-3.5 w-3.5 text-primary" /> {t}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ========== ROLES SHOWCASE ========== */}
      <RolesShowcase />

      {/* ========== HOW IT WORKS ========== */}
      <section className="relative mx-auto max-w-6xl px-4 py-14">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-16 -z-10 mx-auto h-56 max-w-3xl rounded-full bg-gradient-to-r from-primary/10 via-fuchsia-500/10 to-amber-500/10 blur-3xl" />

        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-primary">
            <Zap className="h-3.5 w-3.5" /> ৬ ধাপে সম্পূর্ণ ব্যবস্থাপনা
          </span>
          <h2 className="mt-4 text-3xl font-bold sm:text-4xl">কীভাবে ব্যবহার করবেন?</h2>
        </div>

        {/* Compact 3-column grid */}
        <ol className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {steps.map((s) => (
            <li
              key={s.n}
              className="group relative overflow-hidden rounded-2xl border border-border/60 bg-card/70 p-7 shadow-card backdrop-blur transition-all hover:-translate-y-1 hover:border-primary/40 hover:shadow-elegant"
            >
              <div aria-hidden className={`pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-gradient-to-br ${s.grad} opacity-10 blur-2xl transition-opacity group-hover:opacity-30`} />
              <span aria-hidden className={`pointer-events-none absolute right-4 top-2 bg-gradient-to-br ${s.grad} bg-clip-text text-7xl font-extrabold leading-none text-transparent opacity-20 select-none`}>
                {s.n}
              </span>

              <div className="flex items-center gap-4">
                <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${s.grad} text-white shadow-lg`}>
                  <s.icon className="h-7 w-7" />
                </span>
                <div className="min-w-0">
                  <div className="text-[11px] font-bold uppercase tracking-[0.22em] text-muted-foreground">ধাপ {s.n}</div>
                  <div className="text-lg font-bold leading-snug">{s.title}</div>
                </div>
              </div>
            </li>
          ))}
        </ol>

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/auth" className="btn-shine inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold text-primary-foreground shadow-elegant">
            <LogIn className="h-4 w-4" /> এখনই শুরু করুন <ArrowRight className="h-4 w-4" />
          </Link>
          <a href="#features" className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-6 py-3 text-sm font-semibold hover:border-primary hover:text-primary">
            <Sparkles className="h-4 w-4" /> সব ফিচার দেখুন
          </a>
        </div>
      </section>




      {/* ========== BENTO FEATURES ========== */}
      <section id="features" className="relative mx-auto max-w-6xl px-4 py-20">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-primary">
            <Sparkles className="h-3.5 w-3.5" /> ফিচার
          </span>
          <h2 className="mt-4 text-3xl font-bold sm:text-4xl">দৈনন্দিন প্রয়োজনের সব ফিচার</h2>
          <p className="mt-3 text-sm text-muted-foreground sm:text-base">একটিমাত্র প্ল্যাটফর্মে — আর আলাদা সফটওয়্যারের ঝামেলা নেই।</p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {bento.map((b) => (
            <div key={b.title} className="bento-tile group flex h-full flex-col p-6">
              <div className={`mb-4 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${b.grad} text-white shadow-md transition-transform group-hover:scale-110`}>
                <b.icon className="h-6 w-6" />
              </div>
              <div className="text-lg font-bold">{b.title}</div>
              <p className="mt-1.5 text-sm text-muted-foreground">{b.desc}</p>
            </div>
          ))}
        </div>
      </section>


      {/* ========== INTERACTIVE DEMO SLIDER ========== */}
      <FeatureDemoSlider />

      {/* ========== VIDEO SHOWCASE ========== */}
      <GuestVideoShowcase />

      {/* ========== TESTIMONIALS ========== */}
      <section className="relative mx-auto max-w-6xl px-4 py-20">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-primary">
            <MessageCircle className="h-3.5 w-3.5" /> ব্যবহারকারীদের কথা
          </span>
          <h2 className="mt-4 text-3xl font-bold sm:text-4xl">যাঁরা ইতিমধ্যে ব্যবহার করছেন</h2>
          <p className="mt-3 text-sm text-muted-foreground sm:text-base">সারা বাংলাদেশের উদ্যোক্তা, দোকানদার ও ফ্রিল্যান্সারদের অভিজ্ঞতা</p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {testimonials.map((t) => (
            <figure key={t.name} className="group relative flex flex-col overflow-hidden rounded-3xl border border-border/60 bg-card/80 p-6 shadow-card backdrop-blur transition-all hover:-translate-y-1 hover:border-primary/40 hover:shadow-elegant">
              <div aria-hidden className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-primary/10 blur-2xl transition-opacity group-hover:opacity-60" />
              <div className="text-5xl leading-none text-primary/40">“</div>
              <blockquote className="-mt-2 text-sm leading-relaxed text-foreground/90">{t.quote}</blockquote>
              <figcaption className="mt-6 flex items-center gap-3 border-t border-border/60 pt-4">
                <img
                  src={t.avatar}
                  alt={t.name}
                  loading="lazy"
                  width={48}
                  height={48}
                  className="h-12 w-12 shrink-0 rounded-full object-cover ring-2 ring-primary/30"
                />
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold">{t.name}</div>
                  <div className="truncate text-xs text-muted-foreground">{t.role}</div>
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>


      {/* ========== SUPPORT / CONTACT ========== */}
      <section id="support" className="mx-auto max-w-6xl px-4 py-20">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-bold sm:text-4xl">সাহায্য ও যোগাযোগ</h2>
          <p className="mt-3 text-sm text-muted-foreground sm:text-base">যেকোনো প্রশ্ন বা সমস্যায় আমরা পাশে আছি</p>
        </div>
        <div className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[
            { icon: BookOpen, title: "প্রশ্নোত্তর", desc: "সাধারণ প্রশ্নের দ্রুত উত্তর পান", href: "#faq", cta: "দেখুন", external: true },
            { icon: LifeBuoy, title: "সাপোর্ট পান", desc: "সমস্যা রিপোর্ট বা পরামর্শ পাঠান", href: "/support", cta: "মেসেজ পাঠান", external: false },
            { icon: Mail, title: "যোগাযোগ করুন", desc: "ইমেইলে কাস্টম সমাধান পান", href: "/contact", cta: "ইমেইল করুন", external: false },
          ].map((c) => {
            const inner = (
              <>
                <div className="icon-tile mb-3 h-14 w-14"><c.icon className="h-7 w-7" /></div>
                <div className="text-base font-bold">{c.title}</div>
                <p className="mt-1 text-xs text-muted-foreground">{c.desc}</p>
                <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-primary">
                  {c.cta} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </span>
              </>
            );
            return c.external ? (
              <a key={c.title} href={c.href} className="card-premium group flex flex-col items-center p-6 text-center">{inner}</a>
            ) : (
              <Link key={c.title} to={c.href} className="card-premium group flex flex-col items-center p-6 text-center">{inner}</Link>
            );
          })}
        </div>
      </section>

      {/* ========== FAQ ========== */}
      <section id="faq" className="relative mx-auto max-w-6xl px-4 py-16 sm:py-20 lg:py-24">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-10 -z-10 mx-auto h-72 max-w-3xl rounded-full bg-gradient-to-r from-primary/20 via-fuchsia-400/10 to-sky-400/20 blur-3xl" />
        <div className="grid gap-8 sm:gap-10 lg:grid-cols-[0.95fr_1.35fr] lg:items-start lg:gap-12">
          {/* Left: heading + helper card */}
          <div className="flex flex-col lg:sticky lg:top-24">
            <div className="text-center lg:text-left">
              <span className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                <span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" /> FAQ
              </span>
              <h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-[2.75rem] lg:leading-[1.1]">
                প্রশ্ন আছে?
                <br />
                <span className="bg-gradient-to-r from-primary via-fuchsia-500 to-sky-500 bg-clip-text text-transparent">এখানে দ্রুত উত্তর।</span>
              </h2>
              <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-muted-foreground sm:text-base lg:mx-0">
                সবচেয়ে বেশি জিজ্ঞাসিত প্রশ্নগুলো এক জায়গায়। উত্তর না পেলে সরাসরি যোগাযোগ করুন।
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-2 lg:justify-start">
                <Link to="/contact" className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-primary-foreground shadow-card transition-all hover:-translate-y-0.5 hover:opacity-90">
                  যোগাযোগ করুন <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link to="/help" className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-4 py-2.5 text-xs font-bold transition-all hover:-translate-y-0.5 hover:border-primary">
                  সম্পূর্ণ গাইড
                </Link>
              </div>
            </div>

            {/* Illustration card */}
            <div
              tabIndex={0}
              className="group/illu relative mt-6 overflow-hidden rounded-3xl border border-border bg-gradient-to-br from-primary/15 via-fuchsia-500/10 to-sky-500/15 p-1 shadow-elegant transition-all duration-500 hover:-translate-y-1 hover:shadow-glow focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:mt-8"
            >
              <div className="relative rounded-[1.35rem] bg-card/60 p-5 backdrop-blur sm:p-6">
                <div aria-hidden className="absolute -top-12 -right-12 h-36 w-36 rounded-full bg-fuchsia-400/30 blur-3xl transition-all duration-700 group-hover/illu:scale-125 group-focus/illu:scale-125" />
                <div aria-hidden className="absolute -bottom-12 -left-12 h-36 w-36 rounded-full bg-sky-400/30 blur-3xl transition-all duration-700 group-hover/illu:scale-125 group-focus/illu:scale-125" />
                <div className="relative mx-auto w-full max-w-[260px] sm:max-w-[300px]">
                  <img
                    src={faqIllustration}
                    alt="সহায়তা চরিত্র — প্রশ্নোত্তর"
                    width={1024}
                    height={1024}
                    loading="lazy"
                    className="relative w-full drop-shadow-2xl animate-float transition-transform duration-500 group-hover/illu:scale-[1.04] group-focus/illu:scale-[1.04]"
                  />
                </div>
                <div className="relative mt-4 grid grid-cols-2 gap-2.5 sm:gap-3">
                  <div className="rounded-2xl border border-border bg-background/70 px-3 py-3 text-center backdrop-blur transition-all group-hover/illu:border-primary/40 group-focus/illu:border-primary/40">
                    <div className="text-lg font-extrabold text-primary sm:text-xl">২৪×৭</div>
                    <div className="mt-0.5 text-[10px] font-semibold leading-tight text-muted-foreground sm:text-xs">সাপোর্ট প্রস্তুত</div>
                  </div>
                  <div className="rounded-2xl border border-border bg-background/70 px-3 py-3 text-center backdrop-blur transition-all group-hover/illu:border-fuchsia-500/40 group-focus/illu:border-fuchsia-500/40">
                    <div className="text-lg font-extrabold text-fuchsia-500 sm:text-xl">&lt; ১ মিন</div>
                    <div className="mt-0.5 text-[10px] font-semibold leading-tight text-muted-foreground sm:text-xs">গড় উত্তর</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right: question cards */}
          <div className="space-y-3 sm:space-y-3.5">
            {[
              { q: "এটি কি বিনামূল্যে ব্যবহার করা যাবে?", a: "অ্যাকাউন্ট খোলা ও মূল ফিচার ব্যবহার বিনামূল্যে। কিছু প্রিমিয়াম সেবার জন্য ওয়ালেট রিচার্জ প্রয়োজন হতে পারে।" },
              { q: "আমার তথ্য কি সুরক্ষিত?", a: "হ্যাঁ — সব ডেটা আপনার অ্যাকাউন্টের সাথে যুক্ত এবং Row Level Security দিয়ে সুরক্ষিত। শুধু আপনিই দেখতে পাবেন।" },
              { q: "কোন ধরনের অ্যাকাউন্ট আমি খুলতে পারব?", a: "তিন ধরনের — উদ্যোক্তা / UDC (ইউনিয়ন পরিষদ, পৌরসভা, উপজেলা ও সিটি কর্পোরেশনের নাগরিক সেবা কেন্দ্র), কম্পিউটার দোকান এবং ফ্রিল্যান্সার। অ্যাকাউন্টের ধরন অনুযায়ী মেনু ও ফিচার স্বয়ংক্রিয়ভাবে সাজানো হবে।" },
              { q: "মোবাইল থেকে ব্যবহার করা যাবে?", a: "হ্যাঁ — সম্পূর্ণ মোবাইল ফ্রেন্ডলি। ফোন, ট্যাবলেট ও কম্পিউটার — সব জায়গায় চলবে।" },
              { q: "জন্ম নিবন্ধন বা ভোটার ফাইল আপলোড কিভাবে কাজ করে?", a: "Excel (.xlsx) বা PDF আপলোড করলেই স্বয়ংক্রিয়ভাবে ডেটা পার্স হয়ে অনুসন্ধানযোগ্য হয়ে যায়। স্ক্যান করা PDF-এর জন্য OCR সাপোর্ট আছে।" },
              { q: "সাইনআপ করার পর কতক্ষণে ব্যবহার শুরু করতে পারব?", a: "ইমেইল ভেরিফিকেশনের পরই সাথে সাথে ব্যবহার শুরু করতে পারবেন।" },
            ].map((f, i) => (
              <details
                key={i}
                className="group relative overflow-hidden rounded-2xl border border-border bg-card/80 shadow-card backdrop-blur transition-all hover:border-primary/50 hover:shadow-elegant open:border-primary/60 open:shadow-elegant"
              >
                <span aria-hidden className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-primary via-fuchsia-500 to-sky-500 opacity-0 transition-opacity group-open:opacity-100" />
                <summary className="flex cursor-pointer list-none items-center gap-3 p-4 pr-3 sm:gap-4 sm:p-5 sm:pr-4">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-xs font-bold text-primary transition-colors group-open:bg-primary group-open:text-primary-foreground sm:h-10 sm:w-10 sm:text-sm">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="flex-1 text-left text-sm font-semibold leading-snug text-foreground sm:text-base">{f.q}</span>
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border text-primary transition-all group-open:rotate-45 group-open:border-primary group-open:bg-primary group-open:text-primary-foreground">
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
                  </span>
                </summary>
                <div className="px-4 pb-5 pl-[3.25rem] pr-4 sm:px-5 sm:pl-[4.5rem]">
                  <p className="max-w-prose text-left text-sm leading-[1.75] text-muted-foreground sm:text-[0.95rem]">{f.a}</p>
                </div>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ========== FINAL CTA ========== */}
      <section className="mx-auto max-w-6xl px-4 pb-24">
        <div className="hero-mesh relative overflow-hidden rounded-3xl px-6 py-14 text-center shadow-glow sm:px-12 sm:py-20">
          <div aria-hidden className="animate-orb absolute -top-16 -left-16 h-64 w-64 rounded-full bg-white/20 blur-3xl" />
          <div aria-hidden className="animate-orb-rev absolute -bottom-20 -right-12 h-72 w-72 rounded-full bg-fuchsia-300/30 blur-3xl" />
          <div className="relative z-10 mx-auto max-w-2xl">
            <h2 className="text-3xl font-extrabold sm:text-4xl">আজই শুরু করুন — একদম বিনামূল্যে</h2>
            <p className="mt-3 text-sm opacity-90 sm:text-base">
              ৫০০০+ উদ্যোক্তা ইতিমধ্যে আমাদের সাথে। আপনিও যুক্ত হোন — মাত্র ১ মিনিটে।
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Link to="/auth" className="group inline-flex items-center gap-2 rounded-xl bg-background px-6 py-3.5 text-sm font-bold text-foreground shadow-elegant hover:scale-[1.02] transition-transform">
                <LogIn className="h-4 w-4" /> বিনামূল্যে অ্যাকাউন্ট খুলুন
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Link>
              <a href="#faq" className="inline-flex items-center gap-2 rounded-xl border border-primary-foreground/40 bg-primary-foreground/10 px-6 py-3.5 text-sm font-semibold backdrop-blur hover:bg-primary-foreground/20">
                <BookOpen className="h-4 w-4" /> প্রশ্নোত্তর দেখুন
              </a>
            </div>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs opacity-90">
              <span className="inline-flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5" /> ক্রেডিট কার্ড লাগে না</span>
              <span className="inline-flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5" /> ১ মিনিটে সেটআপ</span>
              <span className="inline-flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5" /> যেকোনো সময় বাতিল</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

type DemoSlide = {
  tag: string;
  title: string;
  desc: string;
  icon: typeof Wallet;
  grad: string;
  href: string;
  steps: { title: string; detail: string }[];
  mock: React.ReactNode;
};

function FeatureDemoSlider() {
  const [open, setOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [active, setActive] = useState<DemoSlide | null>(null);

  const slides: DemoSlide[] = [
    {
      tag: "ড্যাশবোর্ড",
      title: "এক নজরে সবকিছু",
      desc: "আজকের আয়, খরচ, বকেয়া ও আবেদনের অগ্রগতি — সব এক স্ক্রিনে।",
      icon: Wallet,
      grad: "from-emerald-500 to-teal-600",
      href: "/workspace",
      steps: [
        { title: "লগইনের পর হোমে আসুন", detail: "ড্যাশবোর্ড স্বয়ংক্রিয়ভাবে আজকের সব পরিসংখ্যান দেখাবে।" },
        { title: "মূল মেট্রিক্স দেখুন", detail: "নিট আয়, সেবা সংখ্যা, বকেয়া ও গ্রাহক — কার্ডে এক ক্লিকে বিস্তারিত।" },
        { title: "ফিল্টার ও তারিখ পরিবর্তন", detail: "তারিখ পরিসর বদলে সাপ্তাহিক/মাসিক রিপোর্ট দেখুন।" },
      ],
      mock: (
        <div className="grid h-full grid-cols-2 gap-3 p-4">
          <div className="col-span-2 rounded-xl bg-gradient-to-br from-emerald-500/20 to-teal-500/20 p-3">
            <div className="text-[10px] text-muted-foreground">আজকের নিট আয়</div>
            <div className="font-mono text-2xl font-bold text-emerald-600">৳ ৪,২৫০</div>
          </div>
          {[["আবেদন", "১২"], ["সেবা", "২৮"], ["বকেয়া", "৳ ৮২০"], ["গ্রাহক", "৪৫"]].map(([k, v]) => (
            <div key={k} className="rounded-lg border border-border bg-card p-2">
              <div className="text-[10px] text-muted-foreground">{k}</div>
              <div className="font-mono text-sm font-bold">{v}</div>
            </div>
          ))}
        </div>
      ),
    },
    {
      tag: "জন্ম নিবন্ধন",
      title: "Excel আপলোড → তাৎক্ষণিক সার্চ",
      desc: "হাজারো রেকর্ড থেকে নাম, NID, পিতা/মাতার নামে দ্রুত খুঁজুন — ফাজি ম্যাচিংসহ।",
      icon: BabyIcon,
      grad: "from-pink-500 to-rose-600",
      href: "/birth",
      steps: [
        { title: "Excel ফাইল আপলোড", detail: ".xlsx বা .xls ফাইল ড্র্যাগ করুন বা সিলেক্ট করুন।" },
        { title: "অটো পার্সিং", detail: "সব কলাম স্বয়ংক্রিয়ভাবে চিহ্নিত হয়ে সার্চযোগ্য হয়ে যাবে।" },
        { title: "নাম/NID/পিতা দিয়ে খুঁজুন", detail: "ফাজি ম্যাচিং বানান ভুল হলেও সঠিক রেকর্ড দেখাবে।" },
      ],
      mock: (
        <div className="space-y-2 p-4">
          <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-xs">
            <ScanLine className="h-3.5 w-3.5 text-primary" /> "মোঃ রহিম" খুঁজছি...
          </div>
          {[["মোঃ রহিম উদ্দিন", "২০০২৫৪১১২৩"], ["মোঃ রহিমা বেগম", "২০০৩৫৪১১৫৬"], ["মোঃ রহিম মিয়া", "২০০১৫৪১৭৮৯"]].map(([n, b]) => (
            <div key={b} className="flex items-center justify-between rounded-lg bg-card px-3 py-2 text-xs">
              <span className="font-medium">{n}</span><span className="font-mono text-muted-foreground">{b}</span>
            </div>
          ))}
        </div>
      ),
    },
    {
      tag: "NID OCR",
      title: "ছবি থেকে অটো ডেটা",
      desc: "NID বা জন্মসনদের ছবি তুলুন — সব তথ্য স্বয়ংক্রিয়ভাবে ভরে যাবে।",
      icon: ScanLine,
      grad: "from-blue-500 to-indigo-600",
      href: "/nid-scan",
      steps: [
        { title: "ছবি তুলুন বা আপলোড", detail: "ক্যামেরা বা গ্যালারি থেকে NID-র ছবি দিন।" },
        { title: "AI OCR প্রসেসিং", detail: "নাম, NID, পিতা/মাতা, ঠিকানা সব অটো এক্সট্র্যাক্ট হবে।" },
        { title: "ফর্মে সংরক্ষণ", detail: "প্রিভিউ দেখে এক ক্লিকে গ্রাহক ডেটাবেজে সেভ করুন।" },
      ],
      mock: (
        <div className="flex items-center gap-3 p-4">
          <div className="flex h-20 w-28 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500/30 to-indigo-500/30 text-xs">📇 NID</div>
          <div className="flex-1 space-y-1.5 text-xs">
            <div className="flex justify-between"><span className="text-muted-foreground">নাম</span><span className="font-medium">মোঃ করিম</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">NID</span><span className="font-mono">১৯৮৫১২৩৪৫৬৭</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">পিতা</span><span className="font-medium">মোঃ আলী</span></div>
            <div className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-600"><CheckCircle2 className="h-3 w-3" /> ৯৯% সঠিক</div>
          </div>
        </div>
      ),
    },
    {
      tag: "POS",
      title: "কম্পিউটার দোকান বেচাকেনা",
      desc: "ফটোকপি, প্রিন্ট, NID আবেদন — সেবাভিত্তিক রসিদ ও স্টক ব্যবস্থাপনা।",
      icon: Store,
      grad: "from-amber-500 to-orange-600",
      href: "/shop/sales",
      steps: [
        { title: "পণ্য/সেবা যোগ করুন", detail: "প্রোডাক্ট লিস্ট থেকে আইটেম বাছুন বা নতুন তৈরি করুন।" },
        { title: "মূল্য ও ছাড় সেট করুন", detail: "অটো হিসাব, VAT ও ডিসকাউন্ট সাপোর্ট।" },
        { title: "রসিদ প্রিন্ট/শেয়ার", detail: "PDF/থার্মাল প্রিন্টার বা WhatsApp-এ পাঠান।" },
      ],
      mock: (
        <div className="space-y-2 p-4">
          {[["ফটোকপি (২০ পেজ)", "৪০"], ["A4 প্রিন্ট রঙিন", "১২০"], ["NID আবেদন", "৩০০"]].map(([s, p]) => (
            <div key={s} className="flex items-center justify-between rounded-lg bg-card px-3 py-2 text-xs">
              <span className="font-medium">{s}</span><span className="font-mono">৳ {p}</span>
            </div>
          ))}
          <div className="flex items-center justify-between rounded-lg bg-gradient-to-r from-amber-500/20 to-orange-500/20 px-3 py-2 text-sm font-bold"><span>মোট</span><span className="font-mono">৳ ৪৬০</span></div>
        </div>
      ),
    },
    {
      tag: "ভোটার তালিকা",
      title: "PDF ভোটার তালিকা সার্চ",
      desc: "PDF আপলোড করে NID বা নাম দিয়ে যেকোনো ভোটার মুহূর্তে খুঁজুন।",
      icon: Users,
      grad: "from-violet-500 to-purple-600",
      href: "/voters",
      steps: [
        { title: "PDF ফাইল আপলোড", detail: "ওয়ার্ড/কেন্দ্র ভিত্তিক একাধিক PDF যোগ করতে পারবেন।" },
        { title: "অটো ইনডেক্সিং", detail: "প্রতিটি ভোটারের ডেটা পার্স হয়ে সার্চযোগ্য হয়।" },
        { title: "নাম/NID দিয়ে খুঁজুন", detail: "ফলাফলে ছবি, ক্রমিক, পিতা/মাতার নাম দেখাবে।" },
      ],
      mock: (
        <div className="space-y-2 p-4 text-xs">
          <div className="rounded-lg border border-border bg-background px-3 py-2">🔍 NID: 1985... খুঁজছি</div>
          <div className="rounded-lg bg-card p-3"><div className="font-bold">মোঃ করিম উদ্দিন</div><div className="text-muted-foreground">ক্রমিক ১২৪ · ওয়ার্ড ৩</div></div>
        </div>
      ),
    },
    {
      tag: "ভি.জি.এফ",
      title: "QR দিয়ে বিতরণ",
      desc: "সুবিধাভোগীর কার্ড স্ক্যান করেই বিতরণ রেকর্ড ও ডুপ্লিকেট গার্ড।",
      icon: HandHeart,
      grad: "from-rose-500 to-red-600",
      href: "/vgf",
      steps: [
        { title: "প্রোগ্রাম তৈরি করুন", detail: "কর্মসূচির নাম, তারিখ ও ওয়ার্ড লিমিট সেট করুন।" },
        { title: "সুবিধাভোগী যোগ", detail: "NID স্ক্যান বা ম্যানুয়ালি লিস্টে যুক্ত করুন।" },
        { title: "বিতরণ ও রিপোর্ট", detail: "QR স্ক্যানে চেক-ইন; এক্সপোর্ট করে রিপোর্ট তৈরি।" },
      ],
      mock: (
        <div className="space-y-2 p-4 text-xs">
          <div className="rounded-lg bg-gradient-to-r from-rose-500/20 to-red-500/20 p-3"><div className="font-bold">৩২৫ জনকে বিতরণ সম্পন্ন</div><div className="text-muted-foreground">আজ · ওয়ার্ড ৫</div></div>
          <div className="flex items-center gap-2 rounded-lg bg-card px-3 py-2"><CheckCircle2 className="h-3 w-3 text-emerald-500" /> QR স্ক্যান → অটো রেকর্ড</div>
        </div>
      ),
    },
    {
      tag: "দৈনিক হিসাব",
      title: "আয়-ব্যয়ের লেজার",
      desc: "প্রতিদিনের সেবা ফি, খরচ ও বকেয়া এক জায়গায় — দিনশেষে নিট আয়।",
      icon: Wallet,
      grad: "from-teal-500 to-emerald-600",
      href: "/ledger",
      steps: [
        { title: "এন্ট্রি যোগ করুন", detail: "সেবা/খরচ/বকেয়া দ্রুত একটি ফর্মে।" },
        { title: "ক্যাটেগরি অনুযায়ী হিসাব", detail: "টাইপ অনুযায়ী মোট ও গড় হিসাব হয়।" },
        { title: "মাসিক রিপোর্ট", detail: "PDF/Excel-এ এক ক্লিকে এক্সপোর্ট।" },
      ],
      mock: (
        <div className="space-y-1.5 p-4 text-xs">
          {[["আয়", "৫,২০০", "text-emerald-600"], ["খরচ", "৯৫০", "text-rose-600"], ["বকেয়া", "৮২০", "text-amber-600"]].map(([k, v, c]) => (
            <div key={k} className="flex justify-between rounded bg-card px-3 py-2"><span>{k}</span><span className={`font-mono font-bold ${c}`}>৳ {v}</span></div>
          ))}
        </div>
      ),
    },
    {
      tag: "আবেদন ট্র্যাকিং",
      title: "৬ ধাপের অগ্রগতি",
      desc: "জন্মনিবন্ধন, NID, সনদ — প্রতিটি আবেদনের স্ট্যাটাস ট্র্যাক করুন।",
      icon: ClipboardList,
      grad: "from-sky-500 to-blue-600",
      href: "/applications",
      steps: [
        { title: "নতুন আবেদন", detail: "গ্রাহক ও সেবা টাইপ সিলেক্ট করুন।" },
        { title: "ধাপ আপডেট", detail: "জমা → প্রসেসিং → অনুমোদন — যেকোনো ধাপে আপডেট।" },
        { title: "গ্রাহককে SMS/কল", detail: "ডেলিভারি প্রস্তুত হলে অটো রিমাইন্ডার।" },
      ],
      mock: (
        <div className="p-4 text-xs">
          <div className="mb-2 font-bold">আবেদন #২০৪৫</div>
          <div className="flex items-center gap-1">
            {["জমা", "যাচাই", "প্রসেসিং", "অনুমোদন", "ডেলিভারি"].map((s, i) => (
              <div key={s} className={`flex-1 rounded px-1 py-1.5 text-center text-[9px] ${i < 3 ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>{s}</div>
            ))}
          </div>
        </div>
      ),
    },
    {
      tag: "ট্যাক্স",
      title: "কর আদায় ব্যবস্থাপনা",
      desc: "করদাতা তালিকা, আদায়, রসিদ ও বকেয়া রিপোর্ট।",
      icon: Receipt,
      grad: "from-indigo-500 to-purple-600",
      href: "/tax",
      steps: [
        { title: "করদাতা যোগ করুন", detail: "নাম, হোল্ডিং, ঠিকানা ও কর হার।" },
        { title: "আদায় রেকর্ড", detail: "অর্থবছর অনুযায়ী আদায় ও বকেয়া।" },
        { title: "রসিদ প্রিন্ট", detail: "সরকারি ফরম্যাটে অটো রসিদ।" },
      ],
      mock: (
        <div className="space-y-1.5 p-4 text-xs">
          <div className="rounded bg-card px-3 py-2 flex justify-between"><span>আবুল কালাম</span><span className="font-mono">৳ ১,২০০</span></div>
          <div className="rounded bg-card px-3 py-2 flex justify-between"><span>সালমা বেগম</span><span className="font-mono">৳ ৮৫০</span></div>
          <div className="rounded bg-emerald-500/10 px-3 py-2 flex justify-between font-bold"><span>মোট আদায়</span><span className="font-mono text-emerald-600">৳ ২,০৫০</span></div>
        </div>
      ),
    },
    {
      tag: "কাস্টম তালিকা",
      title: "যেকোনো সদস্য তালিকা",
      desc: "অটোরিকশা চালক, খেলোয়াড় ইত্যাদি — NID স্ক্যান করে দ্রুত যোগ।",
      icon: ClipboardList,
      grad: "from-cyan-500 to-blue-600",
      href: "/lists",
      steps: [
        { title: "নতুন তালিকা তৈরি", detail: "তালিকার নাম ও কাস্টম ফিল্ড সেট করুন।" },
        { title: "NID স্ক্যানে সদস্য যোগ", detail: "OCR থেকে অটো ডেটা ভরে যাবে।" },
        { title: "এক্সপোর্ট/প্রিন্ট", detail: "PDF/Excel ফরম্যাটে নামিয়ে নিন।" },
      ],
      mock: (
        <div className="space-y-1.5 p-4 text-xs">
          <div className="font-bold">অটোরিকশা চালক তালিকা</div>
          {["মোঃ ইব্রাহিম", "মোঃ সবুজ", "মোঃ জাহিদ"].map((n, i) => (
            <div key={n} className="flex items-center gap-2 rounded bg-card px-3 py-1.5"><span className="text-muted-foreground">#{i + 1}</span><span>{n}</span></div>
          ))}
        </div>
      ),
    },
    {
      tag: "শপ স্টক",
      title: "প্রোডাক্ট ও স্টক",
      desc: "মিনিমাম স্টক অ্যালার্ট, ক্যাটেগরি ও মূল্য ব্যবস্থাপনা।",
      icon: ShoppingCart,
      grad: "from-orange-500 to-red-600",
      href: "/shop/products",
      steps: [
        { title: "প্রোডাক্ট যোগ", detail: "নাম, ক্যাটেগরি, ক্রয়/বিক্রয় মূল্য।" },
        { title: "স্টক আপডেট", detail: "বিক্রি হলে অটো কমে, রিস্টক করলে বাড়ে।" },
        { title: "কম স্টক অ্যালার্ট", detail: "মিনিমাম লিমিটে পৌঁছালে নোটিফিকেশন।" },
      ],
      mock: (
        <div className="space-y-1.5 p-4 text-xs">
          <div className="rounded bg-card px-3 py-2 flex justify-between"><span>A4 কাগজ</span><span className="text-emerald-600">৪২ pkt</span></div>
          <div className="rounded bg-card px-3 py-2 flex justify-between"><span>কালির কার্তুজ</span><span className="text-amber-600">৩ ⚠</span></div>
          <div className="rounded bg-card px-3 py-2 flex justify-between"><span>ফাইল কভার</span><span className="text-emerald-600">১৮</span></div>
        </div>
      ),
    },
    {
      tag: "বকেয়া",
      title: "গ্রাহক বকেয়া আদায়",
      desc: "কোন গ্রাহকের কত বকেয়া — রিমাইন্ডার ও কিস্তি ব্যবস্থাপনা।",
      icon: HandHeart,
      grad: "from-yellow-500 to-amber-600",
      href: "/shop/dues",
      steps: [
        { title: "বকেয়া তালিকা", detail: "সব গ্রাহকের বকেয়া এক ভিউতে।" },
        { title: "কিস্তি যোগ", detail: "অংশ পরিশোধ রেকর্ড করুন।" },
        { title: "SMS রিমাইন্ডার", detail: "এক ক্লিকে পেমেন্ট রিমাইন্ডার পাঠান।" },
      ],
      mock: (
        <div className="space-y-1.5 p-4 text-xs">
          <div className="rounded bg-amber-500/10 px-3 py-2 flex justify-between"><span>রহিম মিয়া</span><span className="font-mono">৳ ১,২০০</span></div>
          <div className="rounded bg-amber-500/10 px-3 py-2 flex justify-between"><span>সফিক ভাই</span><span className="font-mono">৳ ৮৫০</span></div>
          <div className="rounded bg-rose-500/10 px-3 py-2 flex justify-between font-bold"><span>মোট বকেয়া</span><span className="font-mono text-rose-600">৳ ২,০৫০</span></div>
        </div>
      ),
    },
  ];

  const visible = showAll ? slides : slides.slice(0, 4);

  return (
    <section id="demo" className="mx-auto max-w-6xl px-4 py-16">
      <div className="mx-auto mb-10 max-w-2xl text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-primary">
          <Sparkles className="h-3.5 w-3.5" /> লাইভ ডেমো
        </span>
        <h2 className="mt-4 text-3xl font-bold sm:text-4xl">লাইভ ফিচার ডেমো</h2>
        <p className="mt-3 text-sm text-muted-foreground sm:text-base">কার্ডে ক্লিক করে দেখুন প্রতিটি ফিচার কীভাবে কাজ করে</p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {visible.map((s) => (
          <button
            key={s.tag}
            type="button"
            onClick={() => { setActive(s); setOpen(true); }}
            className="card-premium group flex h-full flex-col overflow-hidden p-0 text-left transition hover:-translate-y-0.5 hover:shadow-elegant"
          >
            <div className="flex flex-col gap-3 p-5 sm:p-6">
              <div className={`inline-flex w-fit items-center gap-1.5 rounded-full bg-gradient-to-r ${s.grad} px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-white shadow`}>
                <s.icon className="h-3.5 w-3.5" /> {s.tag}
              </div>
              <h3 className="text-lg font-bold sm:text-xl">{s.title}</h3>
              <p className="text-sm text-muted-foreground">{s.desc}</p>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
                কীভাবে কাজ করে দেখুন <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
              </span>
            </div>
            <div className="mt-auto flex items-center justify-center bg-gradient-to-br from-muted/40 to-muted/10 p-4 sm:p-6">
              <div className="w-full overflow-hidden rounded-2xl border border-border bg-background shadow-elegant">
                <div className="flex items-center gap-1.5 border-b border-border bg-muted/40 px-3 py-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
                  <span className="h-2.5 w-2.5 rounded-full bg-yellow-400" />
                  <span className="h-2.5 w-2.5 rounded-full bg-green-400" />
                  <span className="ml-2 truncate text-[10px] text-muted-foreground">{s.tag}</span>
                </div>
                <div className="min-h-[200px]">{s.mock}</div>
              </div>
            </div>
          </button>
        ))}
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        {!showAll && slides.length > 4 && (
          <button
            type="button"
            onClick={() => setShowAll(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-primary/40 bg-primary/10 px-6 py-3 text-sm font-semibold text-primary hover:bg-primary hover:text-primary-foreground transition"
          >
            <Sparkles className="h-4 w-4" /> সবগুলো ডেমো দেখুন ({slides.length})
          </button>
        )}
        {showAll && (
          <button
            type="button"
            onClick={() => setShowAll(false)}
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-6 py-3 text-sm font-semibold hover:border-primary hover:text-primary"
          >
            কম দেখান
          </button>
        )}
        <Link to="/auth" className="btn-shine inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold text-primary-foreground shadow-elegant">
          <LogIn className="h-4 w-4" /> এখনই চেষ্টা করুন <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          {active && (
            <>
              <DialogHeader>
                <div className={`inline-flex w-fit items-center gap-1.5 rounded-full bg-gradient-to-r ${active.grad} px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-white shadow`}>
                  <active.icon className="h-3.5 w-3.5" /> {active.tag}
                </div>
                <DialogTitle className="mt-2 text-xl">{active.title}</DialogTitle>
                <DialogDescription>{active.desc}</DialogDescription>
              </DialogHeader>

              <div className="overflow-hidden rounded-xl border border-border bg-background">
                <div className="flex items-center gap-1.5 border-b border-border bg-muted/40 px-3 py-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
                  <span className="h-2.5 w-2.5 rounded-full bg-yellow-400" />
                  <span className="h-2.5 w-2.5 rounded-full bg-green-400" />
                  <span className="ml-2 truncate text-[10px] text-muted-foreground">প্রিভিউ · {active.tag}</span>
                </div>
                <div className="min-h-[180px]">{active.mock}</div>
              </div>

              <div>
                <div className="mb-2 text-sm font-bold">কীভাবে কাজ করে</div>
                <ol className="space-y-2.5">
                  {active.steps.map((st: { title: string; detail: string }, i: number) => (
                    <li key={i} className="flex gap-3 rounded-lg border border-border bg-card p-3">
                      <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">{i + 1}</div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold">{st.title}</div>
                        <div className="mt-0.5 text-xs text-muted-foreground">{st.detail}</div>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="flex flex-wrap justify-end gap-2">
                <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-border px-4 py-2 text-sm font-semibold hover:bg-muted">বন্ধ করুন</button>
                <Link to="/auth" className="btn-shine inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold text-primary-foreground shadow-elegant">
                  <LogIn className="h-4 w-4" /> চেষ্টা করুন
                </Link>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}

function GuestVideoShowcase() {
  const videos = useTutorials();
  const featured = videos && videos.length > 0 ? videos[0] : null;
  const featuredYt = featured?.youtube_id;

  return (
    <section className="mx-auto max-w-6xl px-4 py-20">
      <div className="mx-auto max-w-2xl text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-primary">
          <PlayCircle className="h-3.5 w-3.5" /> ভিডিও ডেমো
        </span>
        <h2 className="mt-4 text-3xl font-bold sm:text-4xl">দেখুন কিভাবে কাজ করে</h2>
        <p className="mt-3 text-sm text-muted-foreground sm:text-base">
          কয়েক মিনিটের ভিডিও দেখে বুঝে নিন এই প্ল্যাটফর্মের পুরো ক্ষমতা।
        </p>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-5">
        {/* Featured player */}
        <div className="lg:col-span-3">
          <div className="relative overflow-hidden rounded-3xl border border-border bg-card shadow-elegant">
            <div className="relative aspect-video w-full bg-black">
              {featuredYt ? (
                <iframe
                  src={`https://www.youtube.com/embed/${featuredYt}?rel=0`}
                  title={featured?.title || "ডেমো ভিডিও"}
                  loading="lazy"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="absolute inset-0 h-full w-full"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-3 text-muted-foreground">
                  <Video className="h-12 w-12" />
                  <p className="text-sm">ভিডিও শীঘ্রই যোগ করা হবে</p>
                  <p className="text-xs">এডমিন প্যানেল থেকে টিউটোরিয়াল ভিডিও যুক্ত করুন</p>
                </div>
              )}
            </div>
            {featured && (
              <div className="border-t border-border p-4 sm:p-5">
                <div className="text-base font-bold sm:text-lg">{featured.title}</div>
                {featured.description && (
                  <p className="mt-1 text-xs text-muted-foreground sm:text-sm">{featured.description}</p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Side benefits / playlist preview */}
        <div className="lg:col-span-2">
          <div className="grid gap-3">
            {[
              { title: "কেন এই প্ল্যাটফর্ম?", desc: "একটি অ্যাপে সব হিসাব, সার্চ, ও OCR — সময় বাঁচান।" },
              { title: "সহজ ব্যবহার", desc: "বাংলায় তৈরি, মোবাইল-ফ্রেন্ডলি, কোডিং ছাড়াই চলে।" },
              { title: "নিরাপদ ও ব্যক্তিগত", desc: "আপনার ডেটা শুধু আপনার — RLS দিয়ে সুরক্ষিত।" },
            ].map((b) => (
              <div key={b.title} className="rounded-2xl border border-border bg-card p-4 shadow-card">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <PlayCircle className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-sm font-bold">{b.title}</div>
                    <p className="mt-0.5 text-xs text-muted-foreground">{b.desc}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* All videos */}
      {videos && videos.length > 1 && (
        <div className="mt-10">
          <TutorialVideos />
        </div>
      )}
    </section>
  );
}
