import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, BookOpen, Upload, Search, Keyboard, BabyIcon, Users, Sparkles, HelpCircle, ChevronRight, Settings as SettingsIcon, LogIn, Wallet, ClipboardList, ScanLine, Receipt, HandHeart, Store, Layers } from "lucide-react";
import { FeedbackSection } from "@/components/FeedbackForm";
import { DownloadManualButton } from "@/components/DownloadManualButton";
import { TutorialVideos } from "@/components/TutorialVideos";

export const Route = createFileRoute("/help")({
  head: () => ({
    meta: [
      { title: "সহায়তা — কিভাবে ব্যবহার করবেন | উদ্যোক্তা ব্যবস্থাপনা" },
      { name: "description", content: "ধাপে ধাপে গাইড: জন্ম নিবন্ধন ও ভোটার তালিকা আপলোড, অনুসন্ধান, ফিল্টার, এক্সপোর্ট ও কীবোর্ড শর্টকাট।" },
    ],
  }),
  component: HelpPage,
});

const steps = [
  { icon: LogIn, title: "১. লগইন করুন", desc: "ফোন/ইমেইল ও পাসওয়ার্ড দিয়ে অ্যাকাউন্টে প্রবেশ করুন। নতুন হলে সাইনআপ করুন।" },
  { icon: Upload, title: "২. ফাইল আপলোড করুন", desc: "জন্ম নিবন্ধনের জন্য Excel (.xlsx/.xls) এবং ভোটার তালিকার জন্য PDF আপলোড করুন।" },
  { icon: Search, title: "৩. অনুসন্ধান করুন", desc: "নাম, NID, জন্ম নিবন্ধন নম্বর বা পিতা/মাতার নাম দিয়ে সরাসরি খুঁজুন।" },
  { icon: Sparkles, title: "৪. ফিল্টার ও এক্সপোর্ট", desc: "ফলাফল ফিল্টার করুন এবং প্রয়োজনে এক্সপোর্ট/প্রিন্ট করুন।" },
];

const features = [
  {
    icon: BabyIcon,
    title: "জন্ম নিবন্ধন সার্চ",
    to: "/birth",
    points: [
      "Excel ফাইল আপলোড — একাধিক ফাইল সাপোর্ট",
      "নাম, পিতা/মাতা, জন্ম নিবন্ধন নম্বর দিয়ে অনুসন্ধান",
      "ফাজি ম্যাচিং — বানান ভুল হলেও খুঁজে পাবে",
    ],
  },
  {
    icon: Users,
    title: "ভোটার তালিকা সার্চ",
    to: "/voters",
    points: [
      "PDF ভোটার তালিকা আপলোড করুন",
      "OCR সাপোর্ট — স্ক্যান করা PDF থেকেও পড়তে পারে",
      "NID, নাম, পিতা/স্বামীর নাম দিয়ে খুঁজুন",
    ],
  },
];

const shortcuts: { keys: string[]; label: string }[] = [
  { keys: ["Ctrl", "K"], label: "কমান্ড প্যালেট খুলুন" },
  { keys: ["⌘", "K"], label: "কমান্ড প্যালেট (Mac)" },
  { keys: ["G", "H"], label: "হোম পেজে যান" },
  { keys: ["G", "B"], label: "জন্ম নিবন্ধন পেজ" },
  { keys: ["G", "V"], label: "ভোটার তালিকা পেজ" },
  { keys: ["G", "D"], label: "ড্যাশবোর্ড" },
  { keys: ["G", "S"], label: "সেটিংস" },
  { keys: ["Esc"], label: "ডায়ালগ/মেনু বন্ধ করুন" },
];

const faqs = [
  { q: "OCR কখন প্রয়োজন হয়?", a: "যদি আপনার PDF স্ক্যান করা ছবি হয় (টেক্সট লেয়ার না থাকে), তখন সেটিংস থেকে OCR চালু করলে ছবি থেকে লেখা পড়া যাবে।" },
  { q: "একসাথে কতগুলো ফাইল আপলোড করা যাবে?", a: "একাধিক ফাইল আপলোড সাপোর্ট আছে। বড় ফাইলের ক্ষেত্রে প্রসেসিং কিছুটা সময় নিতে পারে।" },
  { q: "আমার ডেটা কি সুরক্ষিত?", a: "হ্যাঁ — সব ডেটা আপনার অ্যাকাউন্টের সাথে যুক্ত এবং Row Level Security দিয়ে সুরক্ষিত। শুধু আপনিই দেখতে পাবেন।" },
  { q: "বানান ভুল হলেও কি খুঁজে পাবে?", a: "হ্যাঁ — ফাজি ম্যাচিং চালু আছে। তবে যত নির্ভুল লিখবেন, ফলাফল তত ভালো হবে।" },
];

function HelpPage() {
  return (
    <>
      <div id="manual-screen" className="space-y-8 animate-fade-in">
      <div>
        <Link to="/" className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-primary">
          <ArrowLeft className="h-3.5 w-3.5" /> হোম
        </Link>
        <div className="mt-2 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <BookOpen className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">সহায়তা গাইড</h1>
              <p className="text-sm text-muted-foreground">কিভাবে এই ওয়েবসাইট ব্যবহার করবেন</p>
            </div>
          </div>
          <DownloadManualButton />
        </div>
      </div>

      {/* Quick start */}
      <section className="rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6">
        <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold">
          <Sparkles className="h-5 w-5 text-primary" /> দ্রুত শুরু করুন
        </h2>
        <ol className="grid gap-3 stagger sm:grid-cols-2">
          {steps.map((s) => (
            <li key={s.title} className="flex items-start gap-3 rounded-xl border border-border/60 bg-background/50 p-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <s.icon className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-semibold">{s.title}</div>
                <div className="mt-0.5 text-xs text-muted-foreground">{s.desc}</div>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* Video Tutorials */}
      <TutorialVideos />

      {/* Feature Manuals (per-feature step by step) */}
      <section className="rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6">
        <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold">
          <BookOpen className="h-5 w-5 text-primary" /> ফিচার ম্যানুয়াল — কীভাবে কাজ করে
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {FEATURE_MANUALS.map((m) => (
            <details key={m.title} className="group rounded-xl border border-border bg-background/50 p-3 open:bg-background">
              <summary className="flex cursor-pointer items-center gap-3">
                <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br ${m.color} text-white`}>
                  <m.icon className="h-4 w-4" />
                </div>
                <div className="flex-1">
                  <div className="text-sm font-semibold">{m.title}</div>
                  <div className="text-[11px] text-muted-foreground">{m.subtitle}</div>
                </div>
                <ChevronRight className="h-4 w-4 transition-transform group-open:rotate-90" />
              </summary>
              <ol className="mt-3 space-y-1.5 border-t border-border pt-3 pl-1 text-xs text-muted-foreground">
                {m.steps.map((s, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="font-bold text-primary">{i + 1}.</span> <span>{s}</span>
                  </li>
                ))}
              </ol>
              <Link to={m.to} className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline">
                এখনই ব্যবহার করুন <ChevronRight className="h-3 w-3" />
              </Link>
            </details>
          ))}
        </div>
      </section>

      {/* Quick feature shortcuts */}
      <section className="grid gap-4 md:grid-cols-2">
        {features.map((f) => (
          <Link
            key={f.title}
            to={f.to}
            className="group rounded-2xl border border-border bg-card p-5 shadow-card transition-all hover:-translate-y-0.5 hover:border-primary/60 hover:shadow-elegant"
          >
            <div className="mb-3 flex items-center gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <f.icon className="h-5 w-5" />
              </div>
              <h3 className="text-base font-semibold">{f.title}</h3>
            </div>
            <ul className="space-y-1.5 text-sm text-muted-foreground">
              {f.points.map((p) => (
                <li key={p} className="flex gap-2">
                  <span className="text-primary">•</span> {p}
                </li>
              ))}
            </ul>
            <div className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-primary">
              এখনই ব্যবহার করুন <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
            </div>
          </Link>
        ))}
      </section>

      {/* Shortcuts */}
      <section className="rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6">
        <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold">
          <Keyboard className="h-5 w-5 text-primary" /> কীবোর্ড শর্টকাট
        </h2>
        <ShortcutGrid />
        <p className="mt-3 text-xs text-muted-foreground">
          <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono">G</kbd> চাপার পর ০.৮ সেকেন্ডের মধ্যে দ্বিতীয় কী চাপুন।
        </p>
      </section>

      {/* FAQ */}
      <section className="rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6">
        <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold">
          <HelpCircle className="h-5 w-5 text-primary" /> সাধারণ প্রশ্ন
        </h2>
        <div className="divide-y divide-border">
          {faqs.map((f, i) => (
            <details key={i} className="group py-3">
              <summary className="flex cursor-pointer items-center justify-between text-sm font-medium">
                {f.q}
                <ChevronRight className="h-4 w-4 transition-transform group-open:rotate-90" />
              </summary>
              <p className="mt-2 text-sm text-muted-foreground">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Feedback */}
      <FeedbackSection />


      <section className="rounded-2xl border border-primary/30 bg-primary/5 p-5 text-center sm:p-6">
        <h2 className="text-base font-semibold">আরও সাহায্য দরকার?</h2>
        <p className="mt-1 text-sm text-muted-foreground">সেটিংস থেকে OCR কনফিগার করুন বা অ্যাডমিনের সাথে যোগাযোগ করুন।</p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <Link to="/settings" className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90">
            <SettingsIcon className="h-4 w-4" /> সেটিংসে যান
          </Link>
          <Link to="/" className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-4 py-2 text-sm font-medium hover:bg-accent">
            হোমে ফিরে যান
          </Link>
        </div>
      </section>
      </div>

      {/* Printable PDF manual — hidden on screen, shown only when printing */}
      <PrintableManual />
    </>
  );
}

function PrintableManual() {
  return (
    <div id="manual-print" className="text-black" style={{ fontFamily: '"Bornomala", system-ui, sans-serif', lineHeight: 1.6 }}>
      <div style={{ textAlign: "center", borderBottom: "2px solid #1a7a3f", paddingBottom: "16px", marginBottom: "24px" }}>
        <h1 style={{ fontSize: "28px", fontWeight: 700, color: "#1a7a3f", margin: 0 }}>উদ্যোক্তা ব্যবস্থাপনা</h1>
        <p style={{ fontSize: "16px", margin: "8px 0 0", color: "#444" }}>ব্যবহারিক গাইড / User Manual</p>
        <p style={{ fontSize: "11px", margin: "4px 0 0", color: "#888" }}>{new Date().toLocaleDateString("bn-BD")}</p>
      </div>

      <h2 style={h2Style}>১. পরিচিতি</h2>
      <p style={pStyle}>
        এই সিস্টেমটি জন্ম নিবন্ধন (Excel) এবং ভোটার তালিকা (PDF) আপলোড করে দ্রুত অনুসন্ধান, ফিল্টার ও এক্সপোর্ট করার জন্য তৈরি।
        নিচে ধাপে ধাপে ব্যবহারের নির্দেশনা দেওয়া হলো।
      </p>

      <h2 style={h2Style}>২. দ্রুত শুরু করুন</h2>
      <ol style={{ paddingLeft: "20px", margin: 0 }}>
        {steps.map((s) => (
          <li key={s.title} style={{ marginBottom: "10px" }}>
            <strong>{s.title}:</strong> {s.desc}
          </li>
        ))}
      </ol>

      <h2 style={h2Style}>৩. মূল ফিচারসমূহ</h2>
      {features.map((f) => (
        <div key={f.title} style={{ marginBottom: "16px" }}>
          <h3 style={{ fontSize: "14px", fontWeight: 600, margin: "0 0 6px" }}>{f.title}</h3>
          <ul style={{ paddingLeft: "20px", margin: 0 }}>
            {f.points.map((p) => <li key={p} style={{ marginBottom: "4px" }}>{p}</li>)}
          </ul>
        </div>
      ))}

      <div className="print-page-break" />

      <h2 style={h2Style}>৪. কীবোর্ড শর্টকাট</h2>
      <table style={{ width: "100%", borderCollapse: "collapse", marginTop: "8px" }}>
        <thead>
          <tr style={{ background: "#f0f7f1" }}>
            <th style={tdStyle}>কী</th>
            <th style={tdStyle}>কাজ</th>
          </tr>
        </thead>
        <tbody>
          {shortcuts.map((s) => (
            <tr key={s.label}>
              <td style={tdStyle}><strong>{s.keys.join(" + ")}</strong></td>
              <td style={tdStyle}>{s.label}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p style={{ ...pStyle, fontSize: "11px", color: "#666" }}>
        নোট: G + অন্য কী চাপার জন্য G চাপার পর ০.৮ সেকেন্ডের মধ্যে দ্বিতীয় কী চাপুন।
      </p>

      <h2 style={h2Style}>৫. সাধারণ প্রশ্নোত্তর (FAQ)</h2>
      {faqs.map((f, i) => (
        <div key={i} style={{ marginBottom: "12px" }}>
          <p style={{ ...pStyle, fontWeight: 600, marginBottom: "4px" }}>প্র: {f.q}</p>
          <p style={{ ...pStyle, color: "#444", margin: 0 }}>উ: {f.a}</p>
        </div>
      ))}

      <h2 style={h2Style}>৬. সহায়তা ও যোগাযোগ</h2>
      <p style={pStyle}>
        কোনো সমস্যা বা পরামর্শ থাকলে ওয়েবসাইটের <strong>সহায়তা</strong> পেজ থেকে ফিডব্যাক ফর্ম পূরণ করুন।
        OCR বা অন্যান্য কনফিগারেশন <strong>সেটিংস</strong> পেজ থেকে পরিবর্তন করা যাবে।
      </p>

      <div style={{ marginTop: "32px", paddingTop: "12px", borderTop: "1px solid #ccc", textAlign: "center", fontSize: "10px", color: "#888" }}>
        © উদ্যোক্তা ব্যবস্থাপনা — User Manual
      </div>
    </div>
  );
}

const h2Style: React.CSSProperties = {
  fontSize: "18px",
  fontWeight: 700,
  color: "#1a7a3f",
  borderBottom: "1px solid #d4e6dc",
  paddingBottom: "4px",
  marginTop: "20px",
  marginBottom: "10px",
};

const pStyle: React.CSSProperties = {
  fontSize: "13px",
  margin: "0 0 8px",
};

const tdStyle: React.CSSProperties = {
  border: "1px solid #ccc",
  padding: "6px 10px",
  fontSize: "12px",
  textAlign: "left",
};

export function ShortcutGrid() {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {shortcuts.map((s) => (
        <div key={s.label} className="flex items-center justify-between rounded-lg border border-border/60 bg-background/50 px-3 py-2">
          <span className="text-sm">{s.label}</span>
          <span className="flex items-center gap-1">
            {s.keys.map((k, i) => (
              <span key={i} className="flex items-center gap-1">
                {i > 0 && <span className="text-xs text-muted-foreground">+</span>}
                <kbd className="rounded border border-border bg-muted px-2 py-0.5 font-mono text-[11px]">{k}</kbd>
              </span>
            ))}
          </span>
        </div>
      ))}
    </div>
  );
}
