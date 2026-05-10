import { createFileRoute, Link } from "@tanstack/react-router";
import { FileSpreadsheet, FileText, ArrowRight, Database, Users, BabyIcon, BookOpen, Sparkles, HandHeart, ScanLine, Wallet, ClipboardList, Receipt, Globe } from "lucide-react";
import { useBirthStore } from "@/lib/birth-store";
import { useVoterStore } from "@/lib/voter-store";
import { HomeDeliveryAlerts } from "@/components/HomeDeliveryAlerts";
import { AnalyticsDashboard } from "@/components/AnalyticsDashboard";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "উদ্যোক্তা ব্যবস্থাপনা — UDC Management" },
      {
        name: "description",
        content:
          "জন্ম নিবন্ধন (Excel) এবং ভোটার তালিকা (PDF) আপলোড করে অনুসন্ধান, ফিল্টার ও এক্সপোর্ট করুন।",
      },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  const birthCount = useBirthStore((s) => s.records.length);
  const birthFiles = useBirthStore((s) => s.uploads.length);
  const voterCount = useVoterStore((s) => s.voters.length);
  const voterFiles = useVoterStore((s) => s.uploads.length);
  const { user } = useAuth();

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

      {/* Govt services quick access — glassy modern */}
      <Link
        to="/services"
        className="group relative block overflow-hidden rounded-3xl border border-white/20 bg-gradient-to-br from-primary/15 via-background/50 to-accent/10 p-5 shadow-lg backdrop-blur-xl transition-all hover:-translate-y-1 hover:shadow-2xl hover:shadow-primary/20 sm:p-6"
      >
        {/* Decorative blobs */}
        <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-primary/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-16 -left-10 h-44 w-44 rounded-full bg-accent/30 blur-3xl" />

        <div className="relative flex items-start gap-4">
          <div className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-primary/60 text-primary-foreground shadow-lg ring-1 ring-white/30 sm:h-16 sm:w-16">
            <Globe className="h-7 w-7 sm:h-8 sm:w-8" />
            <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-amber-400 text-[9px] font-bold text-amber-950 shadow ring-2 ring-background">
              ★
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold tracking-tight sm:text-xl">সরকারি সেবা হাব</h2>
              <span className="rounded-full bg-primary/20 px-2 py-0.5 text-[10px] font-bold text-primary backdrop-blur">A → Z</span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
              NID • জন্ম নিবন্ধন • পাসপোর্ট • ভূমি • কর • পুলিশ • শিক্ষা • স্বাস্থ্য
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {["NID", "জন্ম", "পাসপোর্ট", "ভূমি", "কর", "বিদ্যুৎ"].map((t) => (
                <span key={t} className="rounded-lg border border-border/50 bg-background/60 px-2 py-0.5 text-[10px] font-medium backdrop-blur">
                  {t}
                </span>
              ))}
            </div>
          </div>
          <ArrowRight className="mt-1 h-5 w-5 shrink-0 text-primary transition-transform group-hover:translate-x-1" />
        </div>
      </Link>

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
