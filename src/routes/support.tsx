import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, LifeBuoy, Bug, Lightbulb, Mail, MessageCircle, BookOpen } from "lucide-react";
import { FeedbackSection } from "@/components/FeedbackForm";

export const Route = createFileRoute("/support")({
  head: () => ({
    meta: [
      { title: "সাপোর্ট পান — সমস্যা রিপোর্ট ও পরামর্শ | উদ্যোক্তা ব্যবস্থাপনা" },
      { name: "description", content: "যেকোনো বাগ, প্রশ্ন বা ফিচার রিকোয়েস্ট সরাসরি পাঠান। আমাদের টিম দ্রুত আপনাকে সাহায্য করবে।" },
      { property: "og:title", content: "সাপোর্ট — উদ্যোক্তা ব্যবস্থাপনা" },
      { property: "og:description", content: "সমস্যা রিপোর্ট বা পরামর্শ পাঠান — আমরা সাহায্য করতে প্রস্তুত।" },
    ],
  }),
  component: SupportPage,
});

const tiles = [
  { icon: Bug, title: "বাগ রিপোর্ট", desc: "কোনো সমস্যা পেলে নিচের ফর্মে জানান", grad: "from-rose-500 to-red-600" },
  { icon: Lightbulb, title: "ফিচার পরামর্শ", desc: "নতুন আইডিয়া বা উন্নয়নের প্রস্তাব দিন", grad: "from-amber-500 to-orange-600" },
  { icon: MessageCircle, title: "সাধারণ প্রশ্ন", desc: "ব্যবহারের যেকোনো প্রশ্ন করুন", grad: "from-sky-500 to-blue-600" },
];

function SupportPage() {
  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-10">
      <Link to="/" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> হোমে ফিরুন
      </Link>

      <header className="mt-6 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-glow">
          <LifeBuoy className="h-7 w-7" />
        </div>
        <h1 className="mt-4 text-3xl font-bold sm:text-4xl">সাপোর্ট পান</h1>
        <p className="mt-2 text-sm text-muted-foreground sm:text-base">
          সমস্যা রিপোর্ট, পরামর্শ বা সাহায্যের জন্য নিচের ফর্মে মেসেজ পাঠান।
        </p>
      </header>

      <div className="mt-10 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {tiles.map((t) => (
          <div key={t.title} className="rounded-2xl border border-border bg-card p-5 shadow-card">
            <div className={`mb-3 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br ${t.grad} text-white`}>
              <t.icon className="h-6 w-6" />
            </div>
            <div className="text-sm font-bold">{t.title}</div>
            <p className="mt-1 text-xs text-muted-foreground">{t.desc}</p>
          </div>
        ))}
      </div>

      <div className="mt-8">
        <FeedbackSection />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Link to="/contact" className="card-premium group flex items-center gap-3 p-5">
          <div className="icon-tile h-11 w-11"><Mail className="h-5 w-5" /></div>
          <div className="flex-1">
            <div className="text-sm font-bold">ইমেইলে যোগাযোগ</div>
            <div className="text-xs text-muted-foreground">কাস্টম সমাধানের জন্য সরাসরি ইমেইল করুন</div>
          </div>
        </Link>
        <Link to="/help" className="card-premium group flex items-center gap-3 p-5">
          <div className="icon-tile h-11 w-11"><BookOpen className="h-5 w-5" /></div>
          <div className="flex-1">
            <div className="text-sm font-bold">সহায়তা গাইড</div>
            <div className="text-xs text-muted-foreground">প্রথমে গাইড দেখে নিন — অনেক প্রশ্নের উত্তর পাবেন</div>
          </div>
        </Link>
      </div>
    </div>
  );
}
