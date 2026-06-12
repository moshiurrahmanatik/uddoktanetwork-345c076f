import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ShoppingCart, Package, Boxes, Users, Wallet, BarChart3, Printer, ScanLine } from "lucide-react";
import { AccountGuard } from "@/components/AccountGuard";
import { FeedbackSection } from "@/components/FeedbackForm";

export const Route = createFileRoute("/shop/help")({
  head: () => ({ meta: [{ title: "দোকান সহায়তা গাইড" }] }),
  component: () => <AccountGuard allow="shop"><ShopHelp /></AccountGuard>,
});

const sections = [
  { icon: ShoppingCart, title: "বেচাকেনা", to: "/shop/sales", desc: "নতুন বিক্রয় যোগ করুন, কাস্টম আইটেম/বারকোড দিয়ে রসিদ তৈরি ও A5 প্রিন্ট দিন।" },
  { icon: Package, title: "পণ্য ও সেবা", to: "/shop/products", desc: "পণ্য, দাম, স্টক ও সেবা যুক্ত করুন। প্রিন্ট-সেবার সাথে কাগজ/কালি ম্যাপ করুন।" },
  { icon: Boxes, title: "মূলধন ও সম্পদ", to: "/shop/assets", desc: "যন্ত্রপাতির হিসাব, কাগজ-কালির স্টক ও পুরানো বিক্রয় সিঙ্ক করুন।" },
  { icon: Users, title: "গ্রাহক", to: "/shop/customers", desc: "NID/জন্ম নিবন্ধন স্ক্যান করে গ্রাহক যোগ, বাকি পরিশোধ ও প্রোফাইল প্রিন্ট।" },
  { icon: Wallet, title: "বাকি ও খরচ", to: "/shop/dues", desc: "বিদ্যুৎ/ওয়াইফাই/স্টেশনারি খরচ ও বাকির হিসাব রাখুন।" },
  { icon: BarChart3, title: "লাভ-ক্ষতি রিপোর্ট", to: "/shop/reports", desc: "মাসিক বিক্রয়, কাগজ-কালি COGS বাদ দিয়ে নিট লাভ দেখুন এবং Excel/PDF এক্সপোর্ট করুন।" },
];

function ShopHelp() {
  return (
    <div className="space-y-6">
      <Link to="/dashboard" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-primary">
        <ArrowLeft className="h-3.5 w-3.5" /> দোকান ড্যাশবোর্ড
      </Link>
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">দোকান সহায়তা গাইড</h1>
        <p className="text-sm text-muted-foreground">দোকান অ্যাকাউন্টের প্রতিটি ফিচার ব্যবহারের সংক্ষিপ্ত নির্দেশিকা।</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {sections.map((s) => (
          <Link key={s.to} to={s.to}
            className="rounded-2xl border border-border bg-card p-4 shadow-card transition hover:-translate-y-0.5 hover:border-primary hover:shadow-elegant">
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><s.icon className="h-5 w-5" /></div>
              <h2 className="text-sm font-semibold">{s.title}</h2>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">{s.desc}</p>
          </Link>
        ))}
      </div>

      <section className="rounded-2xl border border-border bg-card p-5 shadow-card">
        <h2 className="mb-2 flex items-center gap-2 text-base font-semibold"><Printer className="h-5 w-5 text-primary" /> A5 রসিদ প্রিন্ট</h2>
        <p className="text-sm text-muted-foreground">বিক্রয় সংরক্ষণ করলে রসিদ প্রিভিউ আসবে। A4 কাগজের উপরের অংশে একটি রসিদ ছাপাবেন, কাগজ উল্টিয়ে নিচের গ্রাহকের রসিদ ছাপাবেন — একই কাগজে দুই রসিদ।</p>
      </section>

      <section className="rounded-2xl border border-border bg-card p-5 shadow-card">
        <h2 className="mb-2 flex items-center gap-2 text-base font-semibold"><ScanLine className="h-5 w-5 text-primary" /> NID/জন্ম নিবন্ধন স্ক্যান</h2>
        <p className="text-sm text-muted-foreground">"গ্রাহক → নতুন গ্রাহক → NID স্ক্যান" দিয়ে নাম, পিতা, ঠিকানা স্বয়ংক্রিয়ভাবে পূরণ হবে। ১৬+ অঙ্ক হলে জন্ম নিবন্ধন হিসেবে যোগ হবে।</p>
      </section>

      <FeedbackSection />
    </div>
  );
}
