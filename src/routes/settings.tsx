import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ScanText, Keyboard, BookOpen, User } from "lucide-react";
import { ShortcutGrid } from "@/routes/help";
import { settingsStore, useSettings } from "@/lib/settings-store";
import { RequireAuth } from "@/components/RequireAuth";
import { OrgInfoSection } from "@/components/settings/OrgInfoSection";
import { StaffSection } from "@/components/settings/StaffSection";
import { AuditLogSection } from "@/components/settings/AuditLogSection";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "সেটিংস — উদ্যোক্তা ব্যবস্থাপনা" },
      { name: "description", content: "প্রতিষ্ঠান, উদ্যোক্তা ও PDF কনফিগারেশন — উদ্যোক্তা ব্যবস্থাপনা।" },
    ],
  }),
  component: () => <RequireAuth><SettingsPage /></RequireAuth>,
});

function SettingsPage() {
  const s = useSettings();
  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/"
          className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-primary"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> হোম
        </Link>
        <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">সেটিংস — উদ্যোক্তা ব্যবস্থাপনা</h1>
        <p className="text-sm text-muted-foreground">প্রতিষ্ঠান, উদ্যোক্তা ও PDF কনফিগারেশন</p>
      </div>

      {/* প্রতিষ্ঠানের তথ্য — প্রিন্টে ব্যবহৃত */}
      <OrgInfoSection />

      {/* কর্মচারী ব্যবস্থাপনা — শুধু মালিক */}
      <StaffSection />

      {/* অডিট লগ — সবাই দেখতে পারে */}
      <AuditLogSection />

      {/* উদ্যোক্তার তথ্য — প্রোফাইলে */}
      <Link
        to="/profile"
        className="flex items-center justify-between rounded-2xl border border-border bg-card p-5 shadow-card transition-all hover:-translate-y-0.5 hover:border-primary hover:shadow-elegant"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <User className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold">উদ্যোক্তার তথ্য</h2>
            <p className="text-xs text-muted-foreground">আপনার নাম, ফোন, ইমেইল, ছবি — অ্যাকাউন্ট প্রোফাইলে সম্পাদনা করুন</p>
          </div>
        </div>
        <span className="text-xs font-semibold text-primary">দেখুন →</span>
      </Link>

      <section className="rounded-2xl border border-border bg-card p-5 shadow-card">
        <div className="mb-4 flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <ScanText className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold">OCR (স্ক্যান করা PDF)</h2>
            <p className="text-xs text-muted-foreground">
              টেক্সট লেয়ার না থাকলে Tesseract.js দিয়ে ছবি থেকে লেখা পড়ুন
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <Toggle
            label="OCR fallback চালু"
            desc="টেক্সট এক্সট্র্যাকশন ব্যর্থ হলে স্বয়ংক্রিয়ভাবে OCR ব্যবহার করুন"
            checked={s.ocrEnabled}
            onChange={(v) => settingsStore.set({ ocrEnabled: v })}
          />
          <Toggle
            label="সবসময় OCR (টেক্সট লেয়ার বাদ)"
            desc="ধীর হবে — শুধু পুরোপুরি স্ক্যান করা ফাইলের জন্য"
            checked={s.ocrAlwaysOn}
            onChange={(v) => settingsStore.set({ ocrAlwaysOn: v })}
            disabled={!s.ocrEnabled}
          />

          <div className={s.ocrEnabled ? "" : "opacity-50"}>
            <label className="text-sm font-medium">ভাষা</label>
            <select
              value={s.ocrLang}
              disabled={!s.ocrEnabled}
              onChange={(e) => settingsStore.set({ ocrLang: e.target.value })}
              className="mt-1 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm focus:border-primary focus:ring-2 focus:ring-primary/20"
            >
              <option value="ben+eng">বাংলা + ইংরেজি</option>
              <option value="ben">শুধু বাংলা</option>
              <option value="eng">শুধু ইংরেজি</option>
            </select>
          </div>

          <div className={s.ocrEnabled ? "" : "opacity-50"}>
            <label className="text-sm font-medium">
              Low-confidence threshold: {s.lowConfidenceThreshold} অক্ষর/পেজ
            </label>
            <input
              type="range"
              min={0}
              max={500}
              step={10}
              value={s.lowConfidenceThreshold}
              disabled={!s.ocrEnabled}
              onChange={(e) =>
                settingsStore.set({ lowConfidenceThreshold: Number(e.target.value) })
              }
              className="mt-2 w-full"
            />
            <p className="mt-1 text-xs text-muted-foreground">
              এর কম টেক্সট পেলে স্ক্যান PDF ধরে OCR চালানো হবে
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-card p-5 shadow-card">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Keyboard className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold">কীবোর্ড শর্টকাট</h2>
              <p className="text-xs text-muted-foreground">দ্রুত নেভিগেট করুন কীবোর্ড দিয়ে</p>
            </div>
          </div>
        </div>
        <ShortcutGrid />
        <p className="mt-3 text-xs text-muted-foreground">
          <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono">G</kbd> চাপার পর ০.৮ সেকেন্ডের মধ্যে দ্বিতীয় কী চাপুন।
        </p>
      </section>

      <Link
        to="/help"
        className="flex items-center justify-between rounded-2xl border border-primary/30 bg-primary/5 p-5 transition-all hover:-translate-y-0.5 hover:border-primary hover:shadow-elegant"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-semibold">সম্পূর্ণ ব্যবহারিক গাইড দেখুন</div>
            <div className="text-xs text-muted-foreground">কিভাবে ওয়েবসাইট ব্যবহার করবেন — ধাপে ধাপে</div>
          </div>
        </div>
        <span className="text-xs font-semibold text-primary">দেখুন →</span>
      </Link>
    </div>
  );
}

function Toggle({
  label,
  desc,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  desc: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label
      className={`flex items-start justify-between gap-3 ${
        disabled ? "opacity-50" : "cursor-pointer"
      }`}
    >
      <div className="flex-1">
        <div className="text-sm font-medium">{label}</div>
        <div className="text-xs text-muted-foreground">{desc}</div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => !disabled && onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
          checked ? "bg-primary" : "bg-muted"
        }`}
      >
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
            checked ? "left-[22px]" : "left-0.5"
          }`}
        />
      </button>
    </label>
  );
}
