import { useEffect, useState } from "react";
import { Sparkles, ChevronRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";

const KEY = "udn_onboarding_tour_v1";

type Step = { title: string; body: string };

const STEPS: Step[] = [
  {
    title: "স্বাগতম! 🎉",
    body: "উদ্যোক্তা নেটওয়ার্ক-এ আপনাকে স্বাগতম। ৫টি ছোট ধাপে অ্যাপটির মূল ফিচার পরিচয় করিয়ে দিচ্ছি।",
  },
  {
    title: "১. সার্চ — সবকিছু এক জায়গায়",
    body: "উপরের সার্চ বক্স (বা Ctrl+K) দিয়ে গ্রাহক, জন্ম নিবন্ধন, ভোটার, ট্যাক্স, পেজ — সবকিছু খুঁজতে পারবেন। এখন বাংলা ভয়েস সার্চও আছে 🎤।",
  },
  {
    title: "২. সাইডবার — সব সেবা",
    body: "বাঁ পাশের মেনু থেকে জন্ম নিবন্ধন, ভোটার, ট্যাক্স, ভি.জি.এফ., দোকান POS — সব ফিচার অ্যাক্সেস করুন।",
  },
  {
    title: "৩. AI সহায়ক ✨",
    body: "ডানে নিচের ✨ বাটনে ক্লিক করলে AI সহায়ক খুলবে। বাংলায় যেকোনো প্রশ্ন করুন — যেমন \"ট্যাক্স রিপোর্ট কিভাবে এক্সপোর্ট করব?\"",
  },
  {
    title: "৪. ব্যালেন্স ও রিচার্জ",
    body: "উপরে ডানে আপনার ব্যালেন্স দেখা যায়। দৈনিক মাত্র ২ টাকায় ব্যবহার চলবে। বিকাশ/নগদে রিচার্জ করুন।",
  },
];

export function OnboardingTour() {
  const { user, loading } = useAuth();
  const [idx, setIdx] = useState(0);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (loading || !user) return;
    try {
      if (!localStorage.getItem(KEY)) {
        const t = setTimeout(() => setOpen(true), 1200);
        return () => clearTimeout(t);
      }
    } catch {}
  }, [user, loading]);

  if (!open) return null;

  const finish = () => {
    try { localStorage.setItem(KEY, "1"); } catch {}
    setOpen(false);
  };

  const step = STEPS[idx];
  const isLast = idx === STEPS.length - 1;

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-md overflow-hidden rounded-2xl border border-border bg-background shadow-elegant">
        <button
          onClick={finish}
          aria-label="বন্ধ"
          className="absolute right-2 top-2 z-10 rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="bg-gradient-to-br from-primary/15 via-emerald-500/10 to-transparent p-6 pb-4">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-primary/15 text-primary">
            <Sparkles className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-bold">{step.title}</h2>
          <p className="mt-2 text-sm text-muted-foreground">{step.body}</p>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-border bg-muted/30 px-4 py-3">
          <div className="flex gap-1">
            {STEPS.map((_, i) => (
              <span
                key={i}
                className={`h-1.5 rounded-full transition-all ${i === idx ? "w-6 bg-primary" : "w-1.5 bg-muted-foreground/30"}`}
              />
            ))}
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={finish}>
              এড়িয়ে যান
            </Button>
            <Button
              size="sm"
              onClick={() => (isLast ? finish() : setIdx(idx + 1))}
            >
              {isLast ? "শেষ" : "পরবর্তী"}
              {!isLast && <ChevronRight className="ml-1 h-4 w-4" />}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
