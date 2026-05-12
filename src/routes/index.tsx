import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { FileSpreadsheet, FileText, ArrowRight, Database, Users, BabyIcon, BookOpen, Sparkles, HandHeart, ScanLine, Wallet, ClipboardList, Receipt, Globe, IdCard, Plane, Landmark, ShieldCheck, Zap, HeartPulse, Store, LogIn, CheckCircle2, ShoppingCart, ChevronLeft, ChevronRight, MessageCircle, LifeBuoy, Mail } from "lucide-react";
import { useBranding } from "@/lib/branding";
import { useBirthStore } from "@/lib/birth-store";
import { useVoterStore } from "@/lib/voter-store";
import { HomeDeliveryAlerts } from "@/components/HomeDeliveryAlerts";
import { AnalyticsDashboard } from "@/components/AnalyticsDashboard";
import { useAuth } from "@/hooks/use-auth";
import { useProfile } from "@/hooks/use-profile";
import { useEffect, useState } from "react";

const SITE_URL = "https://uddoktamanagement.lovable.app";
const OG_IMAGE = `${SITE_URL}/og-landing.jpg`;
const PAGE_TITLE = "উদ্যোক্তা ব্যবস্থাপনা — UDC ও কম্পিউটার দোকানের সম্পূর্ণ প্ল্যাটফর্ম";
const PAGE_DESC = "জন্ম নিবন্ধন, ভোটার তালিকা, ভি.জি.এফ, NID OCR, দৈনিক হিসাব ও কম্পিউটার দোকান POS — সবকিছু এক প্ল্যাটফর্মে, বাংলায়।";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: PAGE_TITLE },
      { name: "description", content: PAGE_DESC },
      { name: "keywords", content: "উদ্যোক্তা, UDC, ইউনিয়ন ডিজিটাল সেন্টার, জন্ম নিবন্ধন, ভোটার তালিকা, NID OCR, ভি.জি.এফ, কম্পিউটার দোকান, POS, বাংলা" },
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
  }),
  component: HomePage,
});

function HomePage() {
  const birthCount = useBirthStore((s) => s.records.length);
  const birthFiles = useBirthStore((s) => s.uploads.length);
  const voterCount = useVoterStore((s) => s.voters.length);
  const voterFiles = useVoterStore((s) => s.uploads.length);
  const { user, loading: authLoading } = useAuth();
  const { profile, loading: profileLoading } = useProfile();

  if (!authLoading && !user) {
    return <GuestLanding />;
  }

  if (user && !profileLoading && profile?.account_type === "shop") {
    return <Navigate to="/shop" replace />;
  }

  return (
    <div className="space-y-8">
      {/* Hero */}
      <section className="hero-mesh relative rounded-3xl px-6 py-10 shadow-glow sm:px-10 sm:py-14">
        <div className="relative z-10 max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary-foreground/20 bg-primary-foreground/10 px-3 py-1 text-xs font-medium backdrop-blur">
            <Sparkles className="h-3.5 w-3.5" /> উদ্যোক্তা ব্যবস্থাপনা
          </span>
          <h1 className="mt-4 text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
            একটি প্ল্যাটফর্মে উদ্যোক্তার সকল ব্যবস্থাপনা
          </h1>
          <p className="mt-2 text-sm opacity-90 sm:text-base">
            ইউনিয়ন ডিজিটাল সেন্টারের সকল হিসাব, জন্ম নিবন্ধন, ভোটার তালিকা, ভি.জি.এফ কর্মসূচি ও NID OCR — সবকিছু এক জায়গায়।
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
  const features = [
    { icon: Wallet, title: "দৈনিক হিসাব", desc: "আয়, খরচ, বকেয়া ও নিট আয় — দিনশেষে স্বয়ংক্রিয় হিসাব।" },
    { icon: ClipboardList, title: "আবেদন ট্র্যাকিং", desc: "জন্মনিবন্ধন, NID, সনদ — ৬ ধাপের অগ্রগতি এক জায়গায়।" },
    { icon: BabyIcon, title: "জন্ম নিবন্ধন", desc: "Excel আপলোড করে দ্রুত অনুসন্ধান, OCR ও ব্যাচ স্ক্যান।" },
    { icon: Users, title: "ভোটার তালিকা", desc: "PDF থেকে নাম, NID, পিতা-মাতা ও ঠিকানা খুঁজুন।" },
    { icon: HandHeart, title: "ভি.জি.এফ কর্মসূচি", desc: "ত্রাণ বিতরণ, সুবিধাভোগী ও QR বিতরণ ব্যবস্থাপনা।" },
    { icon: Globe, title: "৭০+ সরকারি সেবা", desc: "NID, পাসপোর্ট, ভূমি, কর — এক ক্লিকে অফিসিয়াল পোর্টাল।" },
    { icon: ScanLine, title: "NID OCR স্ক্যানার", desc: "ছবি থেকে অটোমেটিক NID তথ্য — ৯৯% সঠিকতা।" },
    { icon: Store, title: "কম্পিউটার দোকান POS", desc: "ফটোকপি, প্রিন্ট, NID আবেদন — সেবাভিত্তিক বেচাকেনা।" },
  ];

  const audience = [
    { icon: Sparkles, label: "উদ্যোক্তা / UDC", desc: "ইউনিয়ন ডিজিটাল সেন্টারের সম্পূর্ণ ব্যবস্থাপনা" },
    { icon: Store, label: "কম্পিউটার দোকান", desc: "সেবা ও পণ্যভিত্তিক বেচাকেনা ও স্টক" },
  ];

  return (
    <div className="w-full">
      {/* Hero */}
      <section className="hero-mesh relative overflow-hidden">
        <div className="relative z-10 mx-auto flex max-w-5xl flex-col items-center gap-6 px-4 py-16 text-center sm:py-24">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary-foreground/20 bg-primary-foreground/10 px-3 py-1 text-xs font-medium backdrop-blur">
            <Sparkles className="h-3.5 w-3.5" /> {branding.siteName}
          </span>
          <h1 className="max-w-3xl text-3xl font-bold leading-tight tracking-tight sm:text-5xl">
            উদ্যোক্তা ও কম্পিউটার দোকানের সম্পূর্ণ ব্যবস্থাপনা
          </h1>
          <p className="max-w-2xl text-sm opacity-90 sm:text-lg">
            হিসাব, আবেদন, জন্ম নিবন্ধন, ভোটার তালিকা, ভি.জি.এফ, NID OCR ও বেচাকেনা — সবকিছু এক প্ল্যাটফর্মে, বাংলায়।
          </p>
          <div className="mt-2 flex flex-wrap justify-center gap-2">
            <Link to="/auth" className="btn-shine inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold shadow-elegant">
              <LogIn className="h-4 w-4" /> বিনামূল্যে শুরু করুন
            </Link>
            <a href="#features" className="inline-flex items-center gap-2 rounded-xl border border-primary-foreground/30 bg-primary-foreground/10 px-5 py-3 text-sm font-semibold backdrop-blur hover:bg-primary-foreground/20">
              <BookOpen className="h-4 w-4" /> কী কী আছে দেখুন
            </a>
            <a href="#demo" className="inline-flex items-center gap-2 rounded-xl border border-primary-foreground/30 bg-primary-foreground/10 px-5 py-3 text-sm font-semibold backdrop-blur hover:bg-primary-foreground/20">
              <Sparkles className="h-4 w-4" /> লাইভ ডেমো
            </a>
            <a href="#faq" className="inline-flex items-center gap-2 rounded-xl border border-primary-foreground/30 bg-primary-foreground/10 px-5 py-3 text-sm font-semibold backdrop-blur hover:bg-primary-foreground/20">
              প্রশ্নোত্তর
            </a>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs opacity-90">
            <span className="inline-flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5" /> সম্পূর্ণ বাংলায়</span>
            <span className="inline-flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5" /> মোবাইল ফ্রেন্ডলি</span>
            <span className="inline-flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5" /> নিরাপদ ক্লাউড ব্যাকআপ</span>
          </div>
        </div>
      </section>

      {/* Audience */}
      <section className="mx-auto max-w-5xl px-4 py-12">
        <h2 className="mb-2 text-center text-2xl font-bold sm:text-3xl">কার জন্য?</h2>
        <p className="mb-8 text-center text-sm text-muted-foreground">আপনার অ্যাকাউন্টের ধরন অনুযায়ী মেনু ও ফিচার স্বয়ংক্রিয়ভাবে সাজানো হবে</p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {audience.map((a) => (
            <div key={a.label} className="card-premium p-6 text-center">
              <div className="icon-tile mx-auto mb-3 h-14 w-14"><a.icon className="h-7 w-7" /></div>
              <div className="text-lg font-bold">{a.label}</div>
              <p className="mt-1 text-sm text-muted-foreground">{a.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-5xl px-4 py-12">
        <h2 className="mb-2 text-center text-2xl font-bold sm:text-3xl">প্ল্যাটফর্মে কী কী আছে?</h2>
        <p className="mb-8 text-center text-sm text-muted-foreground">দৈনন্দিন প্রয়োজনের সব সেবা — এক জায়গায়</p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <div key={f.title} className="card-premium p-5">
              <div className="icon-tile mb-3 h-12 w-12"><f.icon className="h-6 w-6" /></div>
              <div className="text-base font-bold">{f.title}</div>
              <p className="mt-1 text-sm text-muted-foreground">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Interactive Demo Slider */}
      <FeatureDemoSlider />

      {/* Support / Contact CTA */}
      <section id="support" className="mx-auto max-w-5xl px-4 py-12">
        <h2 className="mb-2 text-center text-2xl font-bold sm:text-3xl">সাহায্য ও যোগাযোগ</h2>
        <p className="mb-8 text-center text-sm text-muted-foreground">যেকোনো প্রশ্ন বা সমস্যায় আমরা পাশে আছি</p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Link to="/help" className="card-premium group flex flex-col items-center p-6 text-center">
            <div className="icon-tile mb-3 h-14 w-14"><BookOpen className="h-7 w-7" /></div>
            <div className="text-base font-bold">সহায়তা গাইড</div>
            <p className="mt-1 text-xs text-muted-foreground">ধাপে ধাপে কিভাবে ব্যবহার করবেন — ভিডিও ও স্ক্রিনশটসহ</p>
            <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-primary">
              খুলুন <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </span>
          </Link>
          <a
            href="/help#feedback"
            className="card-premium group flex flex-col items-center p-6 text-center"
          >
            <div className="icon-tile mb-3 h-14 w-14"><LifeBuoy className="h-7 w-7" /></div>
            <div className="text-base font-bold">সাপোর্ট পান</div>
            <p className="mt-1 text-xs text-muted-foreground">সমস্যা রিপোর্ট করুন বা পরামর্শ পাঠান — দ্রুত উত্তর দেব</p>
            <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-primary">
              ফিডব্যাক দিন <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </span>
          </a>
          <a
            href="mailto:support@uddoktamanagement.app"
            className="card-premium group flex flex-col items-center p-6 text-center"
          >
            <div className="icon-tile mb-3 h-14 w-14"><Mail className="h-7 w-7" /></div>
            <div className="text-base font-bold">যোগাযোগ করুন</div>
            <p className="mt-1 text-xs text-muted-foreground">ইমেইলে যোগাযোগ — কাস্টম সমাধান বা ব্যবসায়িক জিজ্ঞাসা</p>
            <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-primary">
              ইমেইল করুন <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </span>
          </a>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="mx-auto max-w-3xl px-4 py-12">
        <h2 className="mb-2 text-center text-2xl font-bold sm:text-3xl">সাধারণ প্রশ্নোত্তর</h2>
        <p className="mb-8 text-center text-sm text-muted-foreground">দ্রুত উত্তর পেতে নিচের প্রশ্নগুলো দেখুন</p>
        <div className="divide-y divide-border rounded-2xl border border-border bg-card shadow-card">
          {[
            { q: "এটি কি বিনামূল্যে ব্যবহার করা যাবে?", a: "অ্যাকাউন্ট খোলা ও মূল ফিচার ব্যবহার বিনামূল্যে। কিছু প্রিমিয়াম সেবার জন্য ওয়ালেট রিচার্জ প্রয়োজন হতে পারে।" },
            { q: "আমার তথ্য কি সুরক্ষিত?", a: "হ্যাঁ — সব ডেটা আপনার অ্যাকাউন্টের সাথে যুক্ত এবং Row Level Security দিয়ে সুরক্ষিত। শুধু আপনিই দেখতে পাবেন।" },
            { q: "কোন ধরনের অ্যাকাউন্ট আমি খুলতে পারব?", a: "দুই ধরনের — উদ্যোক্তা / UDC এবং কম্পিউটার দোকান। অ্যাকাউন্টের ধরন অনুযায়ী মেনু ও ফিচার স্বয়ংক্রিয়ভাবে সাজানো হবে।" },
            { q: "মোবাইল থেকে ব্যবহার করা যাবে?", a: "হ্যাঁ — সম্পূর্ণ মোবাইল ফ্রেন্ডলি। ফোন, ট্যাবলেট ও কম্পিউটার — সব জায়গায় চলবে।" },
            { q: "জন্ম নিবন্ধন বা ভোটার ফাইল আপলোড কিভাবে কাজ করে?", a: "Excel (.xlsx) বা PDF আপলোড করলেই স্বয়ংক্রিয়ভাবে ডেটা পার্স হয়ে অনুসন্ধানযোগ্য হয়ে যায়। স্ক্যান করা PDF-এর জন্য OCR সাপোর্ট আছে।" },
            { q: "সাইনআপ করার পর কতক্ষণে ব্যবহার শুরু করতে পারব?", a: "ইমেইল ভেরিফিকেশনের পরই সাথে সাথে ব্যবহার শুরু করতে পারবেন। কিছু ফিচার অ্যাডমিন অনুমোদন সাপেক্ষ হতে পারে।" },
          ].map((f, i) => (
            <details key={i} className="group p-5">
              <summary className="flex cursor-pointer items-center justify-between gap-3 text-sm font-semibold sm:text-base">
                {f.q}
                <ArrowRight className="h-4 w-4 shrink-0 text-primary transition-transform group-open:rotate-90" />
              </summary>
              <p className="mt-3 text-sm text-muted-foreground">{f.a}</p>
            </details>
          ))}
        </div>
        <p className="mt-4 text-center text-xs text-muted-foreground">
          আরও প্রশ্ন? <Link to="/help" className="font-semibold text-primary hover:underline">সহায়তা গাইডে</Link> দেখুন।
        </p>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-5xl px-4 py-12">
        <div className="hero-mesh relative overflow-hidden rounded-3xl px-6 py-10 text-center shadow-glow sm:px-10 sm:py-14">
          <div className="relative z-10 mx-auto max-w-2xl">
            <h2 className="text-2xl font-bold sm:text-3xl">আজই শুরু করুন</h2>
            <p className="mt-2 text-sm opacity-90 sm:text-base">
              অ্যাকাউন্ট খুলুন — অনুমোদনের পর সম্পূর্ণ প্ল্যাটফর্ম ব্যবহার করুন।
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <Link to="/auth" className="btn-shine inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold shadow-elegant">
                <LogIn className="h-4 w-4" /> লগইন / সাইন-আপ
              </Link>
              <Link to="/help" className="inline-flex items-center gap-2 rounded-xl border border-primary-foreground/30 bg-primary-foreground/10 px-5 py-3 text-sm font-semibold backdrop-blur hover:bg-primary-foreground/20">
                <BookOpen className="h-4 w-4" /> সহায়তা গাইড
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function FeatureDemoSlider() {
  const slides = [
    {
      tag: "ড্যাশবোর্ড",
      title: "এক নজরে সবকিছু",
      desc: "আজকের আয়, খরচ, বকেয়া ও আবেদনের অগ্রগতি — সব এক স্ক্রিনে।",
      icon: Wallet,
      grad: "from-emerald-500 to-teal-600",
      mock: (
        <div className="grid h-full grid-cols-2 gap-3 p-4">
          <div className="col-span-2 rounded-xl bg-gradient-to-br from-emerald-500/20 to-teal-500/20 p-3">
            <div className="text-[10px] text-muted-foreground">আজকের নিট আয়</div>
            <div className="font-mono text-2xl font-bold text-emerald-600">৳ ৪,২৫০</div>
          </div>
          {[
            ["আবেদন", "১২"],
            ["সেবা", "২৮"],
            ["বকেয়া", "৳ ৮২০"],
            ["গ্রাহক", "৪৫"],
          ].map(([k, v]) => (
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
      mock: (
        <div className="space-y-2 p-4">
          <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-xs">
            <ScanLine className="h-3.5 w-3.5 text-primary" /> "মোঃ রহিম" খুঁজছি...
          </div>
          {[
            ["মোঃ রহিম উদ্দিন", "২০০২৫৪১১২৩"],
            ["মোঃ রহিমা বেগম", "২০০৩৫৪১১৫৬"],
            ["মোঃ রহিম মিয়া", "২০০১৫৪১৭৮৯"],
          ].map(([n, b]) => (
            <div key={b} className="flex items-center justify-between rounded-lg bg-card px-3 py-2 text-xs">
              <span className="font-medium">{n}</span>
              <span className="font-mono text-muted-foreground">{b}</span>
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
      mock: (
        <div className="flex items-center gap-3 p-4">
          <div className="flex h-20 w-28 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500/30 to-indigo-500/30 text-xs">
            📇 NID
          </div>
          <div className="flex-1 space-y-1.5 text-xs">
            <div className="flex justify-between"><span className="text-muted-foreground">নাম</span><span className="font-medium">মোঃ করিম</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">NID</span><span className="font-mono">১৯৮৫১২৩৪৫৬৭</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">পিতা</span><span className="font-medium">মোঃ আলী</span></div>
            <div className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-600">
              <CheckCircle2 className="h-3 w-3" /> ৯৯% সঠিক
            </div>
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
      mock: (
        <div className="space-y-2 p-4">
          {[
            ["ফটোকপি (২০ পেজ)", "৪০"],
            ["A4 প্রিন্ট রঙিন", "১২০"],
            ["NID আবেদন", "৩০০"],
          ].map(([s, p]) => (
            <div key={s} className="flex items-center justify-between rounded-lg bg-card px-3 py-2 text-xs">
              <span className="font-medium">{s}</span>
              <span className="font-mono">৳ {p}</span>
            </div>
          ))}
          <div className="flex items-center justify-between rounded-lg bg-gradient-to-r from-amber-500/20 to-orange-500/20 px-3 py-2 text-sm font-bold">
            <span>মোট</span><span className="font-mono">৳ ৪৬০</span>
          </div>
        </div>
      ),
    },
  ];

  const [idx, setIdx] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const t = setInterval(() => setIdx((i) => (i + 1) % slides.length), 4500);
    return () => clearInterval(t);
  }, [paused, slides.length]);

  const go = (n: number) => setIdx((n + slides.length) % slides.length);
  const active = slides[idx];

  return (
    <section id="demo" className="mx-auto max-w-5xl px-4 py-12">
      <h2 className="mb-2 text-center text-2xl font-bold sm:text-3xl">লাইভ ফিচার ডেমো</h2>
      <p className="mb-8 text-center text-sm text-muted-foreground">প্ল্যাটফর্মের মূল ফিচারগুলো ঝলক দেখুন</p>

      <div
        className="card-premium relative overflow-hidden p-0"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        <div className="grid grid-cols-1 gap-0 md:grid-cols-2">
          {/* Left: description */}
          <div className="flex flex-col justify-center gap-4 p-6 sm:p-8">
            <div className={`inline-flex w-fit items-center gap-1.5 rounded-full bg-gradient-to-r ${active.grad} px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-white shadow`}>
              <active.icon className="h-3.5 w-3.5" /> {active.tag}
            </div>
            <h3 className="text-xl font-bold sm:text-2xl">{active.title}</h3>
            <p className="text-sm text-muted-foreground">{active.desc}</p>
            <Link to="/auth" className="btn-shine inline-flex w-fit items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-primary-foreground shadow-elegant">
              <LogIn className="h-4 w-4" /> এখনই চেষ্টা করুন
            </Link>
          </div>

          {/* Right: mock device */}
          <div className="relative flex items-center justify-center bg-gradient-to-br from-muted/40 to-muted/10 p-6 sm:p-8">
            <div className="w-full max-w-sm overflow-hidden rounded-2xl border border-border bg-background shadow-elegant">
              <div className="flex items-center gap-1.5 border-b border-border bg-muted/40 px-3 py-2">
                <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
                <span className="h-2.5 w-2.5 rounded-full bg-yellow-400" />
                <span className="h-2.5 w-2.5 rounded-full bg-green-400" />
                <span className="ml-2 truncate text-[10px] text-muted-foreground">{active.tag}</span>
              </div>
              <div key={idx} className="min-h-[220px] animate-fade-in">{active.mock}</div>
            </div>
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center justify-between border-t border-border bg-card/50 px-4 py-3">
          <button
            type="button"
            onClick={() => go(idx - 1)}
            className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-semibold hover:bg-accent"
            aria-label="আগের"
          >
            <ChevronLeft className="h-4 w-4" /> আগের
          </button>
          <div className="flex items-center gap-1.5">
            {slides.map((_, i) => (
              <button
                key={i}
                type="button"
                aria-label={`স্লাইড ${i + 1}`}
                onClick={() => go(i)}
                className={`h-2 rounded-full transition-all ${i === idx ? "w-6 bg-primary" : "w-2 bg-muted-foreground/30 hover:bg-muted-foreground/50"}`}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => go(idx + 1)}
            className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-semibold hover:bg-accent"
            aria-label="পরের"
          >
            পরের <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </section>
  );
}
