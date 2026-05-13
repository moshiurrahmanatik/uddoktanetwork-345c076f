import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Mail, Copy, MessageSquare, Phone, Clock, ExternalLink, LifeBuoy } from "lucide-react";
import { toast } from "sonner";
import { FeedbackSection } from "@/components/FeedbackForm";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "যোগাযোগ করুন — ইমেইলে কাস্টম সমাধান | উদ্যোক্তা ব্যবস্থাপনা" },
      { name: "description", content: "ইমেইল, ফোন বা মেসেজে আমাদের সাথে যোগাযোগ করুন। কাস্টম সমাধান, পার্টনারশিপ ও বিজনেস ইনকোয়েরির জন্য।" },
      { property: "og:title", content: "যোগাযোগ করুন — উদ্যোক্তা ব্যবস্থাপনা" },
      { property: "og:description", content: "ইমেইলে কাস্টম সমাধান পান — দ্রুত উত্তর গ্যারান্টি।" },
    ],
  }),
  component: ContactPage,
});

const SUPPORT_EMAIL = "support@uddoktamanagement.app";
const SUPPORT_PHONE = "01336633277";

function ContactPage() {
  const copy = (txt: string, label: string) => {
    navigator.clipboard?.writeText(txt).then(() => toast.success(`${label} কপি হয়েছে`, { id: "copy" }));
  };
  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-10">
      <Link to="/" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> হোমে ফিরুন
      </Link>

      <header className="mt-6 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-glow">
          <Mail className="h-7 w-7" />
        </div>
        <h1 className="mt-4 text-3xl font-bold sm:text-4xl">যোগাযোগ করুন</h1>
        <p className="mt-2 text-sm text-muted-foreground sm:text-base">
          ইমেইলে কাস্টম সমাধান পান — সাধারণত ২৪ ঘণ্টার মধ্যে উত্তর দেওয়া হয়।
        </p>
      </header>

      <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-3xl border border-border bg-gradient-to-br from-primary/10 via-card to-card p-6 shadow-card">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground"><Mail className="h-6 w-6" /></div>
            <div>
              <div className="text-xs uppercase tracking-wider text-muted-foreground">ইমেইল</div>
              <div className="font-bold">{SUPPORT_EMAIL}</div>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <a
              href={`mailto:${SUPPORT_EMAIL}?subject=সহায়তা প্রয়োজন`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-card hover:opacity-90"
            >
              <ExternalLink className="h-4 w-4" /> ইমেইল করুন
            </a>
            <button
              onClick={() => copy(SUPPORT_EMAIL, "ইমেইল")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-4 py-2 text-sm font-semibold hover:bg-muted"
            >
              <Copy className="h-4 w-4" /> কপি করুন
            </button>
          </div>
        </div>

        <div className="rounded-3xl border border-border bg-gradient-to-br from-success/10 via-card to-card p-6 shadow-card">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-success text-success-foreground"><Phone className="h-6 w-6" /></div>
            <div>
              <div className="text-xs uppercase tracking-wider text-muted-foreground">ফোন / WhatsApp</div>
              <div className="font-bold">{SUPPORT_PHONE}</div>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <a
              href={`tel:${SUPPORT_PHONE}`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-success px-4 py-2 text-sm font-semibold text-success-foreground shadow-card hover:opacity-90"
            >
              <Phone className="h-4 w-4" /> কল করুন
            </a>
            <button
              onClick={() => copy(SUPPORT_PHONE, "নাম্বার")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-4 py-2 text-sm font-semibold hover:bg-muted"
            >
              <Copy className="h-4 w-4" /> কপি করুন
            </button>
          </div>
        </div>
      </div>

      <div className="mt-6 flex items-center justify-center gap-2 rounded-2xl border border-border bg-muted/30 px-4 py-3 text-xs text-muted-foreground">
        <Clock className="h-4 w-4" /> উত্তরের সময়: শনি–বৃহস্পতি, সকাল ৯টা — রাত ৯টা
      </div>

      <div className="mt-8">
        <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-muted-foreground">
          <MessageSquare className="h-4 w-4" /> অথবা সরাসরি মেসেজ পাঠান
        </div>
        <FeedbackSection />
      </div>

      <div className="mt-6">
        <Link to="/support" className="card-premium group flex items-center gap-3 p-5">
          <div className="icon-tile h-11 w-11"><LifeBuoy className="h-5 w-5" /></div>
          <div className="flex-1">
            <div className="text-sm font-bold">সাপোর্ট পেজে যান</div>
            <div className="text-xs text-muted-foreground">বাগ রিপোর্ট ও কাস্টমার সার্ভিস</div>
          </div>
        </Link>
      </div>
    </div>
  );
}
