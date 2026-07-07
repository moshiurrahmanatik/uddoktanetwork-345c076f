import { useState } from "react";
import { z } from "zod";
import { Link } from "@tanstack/react-router";
import { MessageSquare, Send, CheckCircle2, Bug, Lightbulb, HelpCircle, MessageCircle, Copy, ExternalLink, Ticket } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { sendAdminAlert } from "@/lib/admin-alerts.functions";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

const schema = z.object({
  category: z.enum(["bug", "feature", "question", "general", "other"]),
  subject: z.string().trim().min(3, "অন্তত ৩ অক্ষর দিন").max(200),
  message: z.string().trim().min(10, "অন্তত ১০ অক্ষর লিখুন").max(5000),
  email: z.string().trim().email("সঠিক ইমেইল দিন").max(255).optional().or(z.literal("")),
});

const categories = [
  { value: "bug", label: "বাগ রিপোর্ট", icon: Bug },
  { value: "feature", label: "নতুন ফিচার", icon: Lightbulb },
  { value: "question", label: "প্রশ্ন", icon: HelpCircle },
  { value: "general", label: "সাধারণ মতামত", icon: MessageCircle },
] as const;

export function FeedbackForm() {
  const { user } = useAuth();
  const [category, setCategory] = useState<typeof categories[number]["value"] | "other">("general");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [ticketId, setTicketId] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = schema.safeParse({ category, subject, message, email });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message || "ভুল ইনপুট");
      return;
    }
    setSubmitting(true);
    const { data, error } = await supabase.from("feedback").insert({
      category: parsed.data.category,
      subject: parsed.data.subject,
      message: parsed.data.message,
      email: user?.email || parsed.data.email || null,
      user_id: user?.id ?? null,
      page_url: typeof window !== "undefined" ? window.location.href : null,
      user_agent: typeof navigator !== "undefined" ? navigator.userAgent.slice(0, 500) : null,
    }).select("id").single();
    setSubmitting(false);
    if (error) {
      toast.error("পাঠাতে সমস্যা হয়েছে — আবার চেষ্টা করুন");
      return;
    }
    setTicketId(data?.id ?? null);
    setDone(true);
    setSubject(""); setMessage(""); setEmail("");
    toast.success("ধন্যবাদ! আপনার মতামত গ্রহণ করা হয়েছে।");
    sendAdminAlert({ data: {
      kind: "feedback",
      title: "নতুন ফিডব্যাক",
      body: `ধরন: ${parsed.data.category}\nবিষয়: ${parsed.data.subject}\n\n${parsed.data.message.slice(0, 500)}${user?.email ? `\n\nইউজার: ${user.email}` : parsed.data.email ? `\n\nইমেইল: ${parsed.data.email}` : ""}`,
      link: "/admin",
    }}).catch(() => {});
  };

  const shortId = (id: string) => id.slice(0, 8).toUpperCase();
  const copyTicket = () => {
    if (!ticketId) return;
    navigator.clipboard?.writeText(ticketId).then(() =>
      toast.success("টিকেট আইডি কপি হয়েছে", { id: "copy-ticket" })
    );
  };

  if (done) {
    return (
      <div className="flex flex-col items-center rounded-2xl border border-success/30 bg-success/5 px-6 py-8 text-center animate-fade-in">
        <CheckCircle2 className="h-12 w-12 text-success" />
        <h3 className="mt-3 text-lg font-semibold">ধন্যবাদ!</h3>
        <p className="mt-1 text-sm text-muted-foreground">আপনার মতামত পাঠানো হয়েছে। আমরা শীঘ্রই পর্যালোচনা করব।</p>

        {ticketId && (
          <div className="mt-5 w-full max-w-md rounded-2xl border border-primary/30 bg-card p-4 shadow-card">
            <div className="flex items-center justify-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <Ticket className="h-3.5 w-3.5 text-primary" /> আপনার টিকেট আইডি
            </div>
            <div className="mt-2 font-mono text-2xl font-extrabold tracking-wider text-primary">
              #{shortId(ticketId)}
            </div>
            <div className="mt-1 break-all font-mono text-[10px] text-muted-foreground">{ticketId}</div>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={copyTicket}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-semibold hover:bg-muted"
              >
                <Copy className="h-3.5 w-3.5" /> কপি করুন
              </button>
              <Link
                to="/ticket"
                search={{ id: ticketId }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90"
              >
                <ExternalLink className="h-3.5 w-3.5" /> স্ট্যাটাস চেক করুন
              </Link>
            </div>
            <p className="mt-3 text-[11px] text-muted-foreground">
              এই আইডিটি সংরক্ষণ করুন — পরে যেকোনো সময় স্ট্যাটাস দেখতে পারবেন।
            </p>
          </div>
        )}

        <Button variant="outline" className="mt-5" onClick={() => { setDone(false); setTicketId(null); }}>আরেকটি পাঠান</Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <label className="mb-2 block text-sm font-medium">ধরন নির্বাচন করুন</label>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {categories.map((c) => {
            const active = category === c.value;
            return (
              <button
                key={c.value}
                type="button"
                onClick={() => setCategory(c.value)}
                className={`flex flex-col items-center gap-1 rounded-lg border p-3 text-xs font-medium transition-all ${
                  active
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-background hover:border-primary/40 hover:bg-accent"
                }`}
              >
                <c.icon className="h-5 w-5" />
                {c.label}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <label htmlFor="fb-subject" className="mb-1 block text-sm font-medium">বিষয় <span className="text-destructive">*</span></label>
        <input
          id="fb-subject"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          maxLength={200}
          required
          placeholder="সংক্ষেপে বলুন কী বিষয়ে"
          className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
        />
      </div>

      <div>
        <label htmlFor="fb-message" className="mb-1 block text-sm font-medium">বিস্তারিত <span className="text-destructive">*</span></label>
        <textarea
          id="fb-message"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          maxLength={5000}
          required
          rows={5}
          placeholder="সমস্যা বা পরামর্শটি বিস্তারিত লিখুন..."
          className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
        />
        <div className="mt-1 text-right text-xs text-muted-foreground">{message.length}/5000</div>
      </div>

      {!user && (
        <div>
          <label htmlFor="fb-email" className="mb-1 block text-sm font-medium">ইমেইল <span className="text-muted-foreground">(ঐচ্ছিক)</span></label>
          <input
            id="fb-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            maxLength={255}
            placeholder="আমরা যোগাযোগ করতে চাইলে"
            className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>
      )}

      <Button type="submit" disabled={submitting} className="w-full sm:w-auto">
        <Send className="h-4 w-4" />
        {submitting ? "পাঠানো হচ্ছে..." : "মতামত পাঠান"}
      </Button>
    </form>
  );
}

export function FeedbackSection() {
  return (
    <section id="feedback" className="rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6">
      <div className="mb-4 flex items-center gap-2">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <MessageSquare className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-lg font-semibold">সমস্যা রিপোর্ট / মতামত</h2>
          <p className="text-xs text-muted-foreground">কোনো বাগ, পরামর্শ বা প্রশ্ন থাকলে জানান</p>
        </div>
      </div>
      <FeedbackForm />
    </section>
  );
}
