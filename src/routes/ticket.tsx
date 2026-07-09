import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { ArrowLeft, Ticket, Search, Clock, CheckCircle2, AlertCircle, MessageSquare, Loader2, RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

import { formatBnDateTime } from "@/lib/utils";
const searchSchema = z.object({ id: z.string().optional() });

export const Route = createFileRoute("/ticket")({
  head: () => ({
    meta: [
      { title: "টিকেট স্ট্যাটাস চেক করুন | উদ্যোক্তা নেটওয়ার্ক" },
      { name: "description", content: "আপনার সাপোর্ট টিকেট আইডি দিয়ে সরাসরি স্ট্যাটাস দেখুন।" },
      { name: "robots", content: "noindex" },
    ],
  }),
  validateSearch: (s) => searchSchema.parse(s),
  component: TicketPage,
});

type TicketInfo = {
  id: string;
  subject: string;
  category: string;
  status: string;
  admin_notes: string | null;
  created_at: string;
  updated_at: string;
};

const STATUS_MAP: Record<string, { label: string; tone: string; icon: typeof Clock }> = {
  open: { label: "নতুন / অপেক্ষমাণ", tone: "bg-amber-500/15 text-amber-600 border-amber-500/30", icon: Clock },
  in_progress: { label: "প্রক্রিয়াধীন", tone: "bg-blue-500/15 text-blue-600 border-blue-500/30", icon: Loader2 },
  resolved: { label: "সমাধান হয়েছে", tone: "bg-success/15 text-success border-success/30", icon: CheckCircle2 },
  closed: { label: "বন্ধ করা হয়েছে", tone: "bg-muted text-muted-foreground border-border", icon: CheckCircle2 },
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function TicketPage() {
  const { id: initialId } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [input, setInput] = useState(initialId ?? "");
  const [loading, setLoading] = useState(false);
  const [ticket, setTicket] = useState<TicketInfo | null>(null);
  const [notFound, setNotFound] = useState(false);

  const lookup = async (rawId: string) => {
    const id = rawId.trim();
    if (!UUID_RE.test(id)) {
      toast.error("সঠিক টিকেট আইডি দিন");
      return;
    }
    setLoading(true);
    setNotFound(false);
    setTicket(null);
    const { data, error } = await supabase.rpc("get_feedback_status", { p_id: id });
    setLoading(false);
    if (error) {
      toast.error("লোড করতে সমস্যা হয়েছে");
      return;
    }
    if (!data) { setNotFound(true); return; }
    setTicket(data as TicketInfo);
  };

  useEffect(() => {
    if (initialId && UUID_RE.test(initialId)) lookup(initialId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialId]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    navigate({ search: { id: input.trim() } });
    lookup(input);
  };

  const status = ticket ? STATUS_MAP[ticket.status] || STATUS_MAP.open : null;
  const StatusIcon = status?.icon ?? Clock;

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-10">
      <Link to="/" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> হোমে ফিরুন
      </Link>

      <header className="mt-6 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-glow">
          <Ticket className="h-7 w-7" />
        </div>
        <h1 className="mt-4 text-3xl font-bold sm:text-4xl">টিকেট স্ট্যাটাস</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          আপনার টিকেট আইডি দিয়ে স্ট্যাটাস ও আপডেট দেখুন।
        </p>
      </header>

      <form onSubmit={submit} className="mt-8 flex flex-col gap-2 sm:flex-row">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="টিকেট আইডি (UUID) পেস্ট করুন"
          className="h-11 flex-1 rounded-xl border border-input bg-background px-4 font-mono text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-card hover:opacity-90 disabled:opacity-60"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
          খুঁজুন
        </button>
      </form>

      {notFound && (
        <div className="mt-6 flex items-start gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-4 text-sm">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
          <div>
            <div className="font-semibold">টিকেট পাওয়া যায়নি</div>
            <div className="text-xs text-muted-foreground">
              আইডিটি ভালোভাবে চেক করুন বা <Link to="/support" className="text-primary underline">নতুন টিকেট খুলুন</Link>।
            </div>
          </div>
        </div>
      )}

      {ticket && status && (
        <div className="mt-6 overflow-hidden rounded-3xl border border-border bg-card shadow-card">
          <div className="border-b border-border bg-gradient-to-br from-primary/10 to-transparent p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs uppercase tracking-wider text-muted-foreground">টিকেট</div>
                <div className="font-mono text-xl font-extrabold text-primary">#{ticket.id.slice(0, 8).toUpperCase()}</div>
              </div>
              <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold ${status.tone}`}>
                <StatusIcon className={`h-3.5 w-3.5 ${ticket.status === "in_progress" ? "animate-spin" : ""}`} />
                {status.label}
              </span>
            </div>
          </div>

          <div className="space-y-4 p-5">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">বিষয়</div>
              <div className="mt-1 text-base font-bold">{ticket.subject}</div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border border-border bg-background p-3">
                <div className="text-muted-foreground">ধরন</div>
                <div className="mt-0.5 font-semibold">{ticket.category}</div>
              </div>
              <div className="rounded-xl border border-border bg-background p-3">
                <div className="text-muted-foreground">তৈরির তারিখ</div>
                <div className="mt-0.5 font-semibold">{formatBnDateTime(ticket.created_at)}</div>
              </div>
            </div>

            {ticket.admin_notes ? (
              <div className="rounded-2xl border border-primary/30 bg-primary/5 p-4">
                <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-primary">
                  <MessageSquare className="h-3.5 w-3.5" /> এডমিনের উত্তর
                </div>
                <p className="whitespace-pre-wrap text-sm">{ticket.admin_notes}</p>
                <div className="mt-2 text-[10px] text-muted-foreground">
                  সর্বশেষ আপডেট: {formatBnDateTime(ticket.updated_at)}
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-border bg-muted/20 p-4 text-center text-xs text-muted-foreground">
                এডমিন এখনো কোনো উত্তর দেননি — দ্রুতই উত্তর পাবেন।
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => lookup(ticket.id)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-4 py-2 text-xs font-semibold hover:bg-muted"
              >
                <RefreshCw className="h-3.5 w-3.5" /> রিফ্রেশ
              </button>
              <Link
                to="/support"
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90"
              >
                নতুন টিকেট খুলুন
              </Link>
            </div>
          </div>
        </div>
      )}

      {!ticket && !notFound && !loading && (
        <p className="mt-6 text-center text-xs text-muted-foreground">
          টিকেট আইডি না জানলে — সাবমিট করার পর প্রাপ্ত আইডি কপি করে এখানে পেস্ট করুন।
        </p>
      )}
    </div>
  );
}
