import { createFileRoute, Link } from "@tanstack/react-router";
import { FileSpreadsheet, FileText, ArrowRight, Database, Users, BabyIcon, BookOpen, Sparkles, HandHeart, ScanLine } from "lucide-react";
import { useBirthStore } from "@/lib/birth-store";
import { useVoterStore } from "@/lib/voter-store";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "তথ্য ব্যবস্থাপনা সিস্টেম — জন্ম নিবন্ধন ও ভোটার সার্চ" },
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

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">কোন সেবাটি ব্যবহার করবেন?</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          নিচ থেকে একটি সেকশন নির্বাচন করুন
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* জন্ম নিবন্ধন */}
        <Link
          to="/birth"
          className="group relative overflow-hidden rounded-2xl border border-border bg-card p-6 shadow-card transition-all hover:-translate-y-0.5 hover:border-primary/60 hover:shadow-elegant sm:p-8"
        >
          <div className="absolute right-0 top-0 h-32 w-32 -translate-y-12 translate-x-12 rounded-full bg-primary/10 blur-2xl transition-all group-hover:bg-primary/20" />
          <div className="relative">
            <div className="mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <BabyIcon className="h-7 w-7" />
            </div>
            <h2 className="text-xl font-bold sm:text-2xl">জন্ম নিবন্ধন সার্চ</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Excel ফাইল আপলোড করে জন্ম নিবন্ধনের তথ্য অনুসন্ধান করুন
            </p>
            <div className="mt-4 flex items-center gap-2 text-xs">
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
          </div>
        </Link>

        {/* ভোটার */}
        <Link
          to="/voters"
          className="group relative overflow-hidden rounded-2xl border border-border bg-card p-6 shadow-card transition-all hover:-translate-y-0.5 hover:border-primary/60 hover:shadow-elegant sm:p-8"
        >
          <div className="absolute right-0 top-0 h-32 w-32 -translate-y-12 translate-x-12 rounded-full bg-primary/10 blur-2xl transition-all group-hover:bg-primary/20" />
          <div className="relative">
            <div className="mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Users className="h-7 w-7" />
            </div>
            <h2 className="text-xl font-bold sm:text-2xl">ভোটার তালিকা সার্চ</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              PDF ভোটার তালিকা আপলোড করে NID ও নাম দিয়ে খুঁজুন
            </p>
            <div className="mt-4 flex items-center gap-2 text-xs">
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
          </div>
        </Link>
      </div>

      {/* VGF কর্মসূচি */}
      <Link
        to="/vgf"
        className="group relative block overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-primary/5 to-primary/10 p-5 shadow-card transition-all hover:-translate-y-0.5 hover:border-primary/60 hover:shadow-elegant sm:p-6"
      >
        <div className="absolute right-0 top-0 h-32 w-32 -translate-y-12 translate-x-12 rounded-full bg-primary/15 blur-2xl transition-all group-hover:bg-primary/25" />
        <div className="relative flex items-center gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground sm:h-14 sm:w-14">
            <HandHeart className="h-6 w-6 sm:h-7 sm:w-7" />
          </div>
          <div className="flex-1">
            <h2 className="text-lg font-bold sm:text-xl">ভি.জি.এফ (VGF) কর্মসূচি</h2>
            <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
              ত্রাণ বিতরণ কর্মসূচি — সুবিধাভোগী তালিকা, NID OCR, এক্সপোর্ট
            </p>
          </div>
          <ArrowRight className="h-5 w-5 text-primary transition-transform group-hover:translate-x-1" />
        </div>
      </Link>

      {/* NID OCR Scanner */}
      <Link
        to="/nid-scan"
        className="group relative block overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-success/5 to-success/15 p-5 shadow-card transition-all hover:-translate-y-0.5 hover:border-success/60 hover:shadow-elegant sm:p-6"
      >
        <div className="relative flex items-center gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-success text-white sm:h-14 sm:w-14">
            <ScanLine className="h-6 w-6 sm:h-7 sm:w-7" />
          </div>
          <div className="flex-1">
            <h2 className="text-lg font-bold sm:text-xl">NID OCR স্ক্যানার</h2>
            <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
              এনআইডি কার্ডের ছবি থেকে অটোমেটিক তথ্য বের করুন
            </p>
          </div>
          <ArrowRight className="h-5 w-5 text-success transition-transform group-hover:translate-x-1" />
        </div>
      </Link>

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
    </div>
  );
}
