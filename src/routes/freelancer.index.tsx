import { createFileRoute, Link } from "@tanstack/react-router";
import { Briefcase, Users, FileText, Clock, DollarSign, TrendingUp, AlertCircle, Sparkles } from "lucide-react";
import { AccountGuard } from "@/components/AccountGuard";
import { useFreelancerData, invoiceTotal } from "@/lib/freelancer-store";

export const Route = createFileRoute("/freelancer/")({
  head: () => ({
    meta: [
      { title: "ফ্রিল্যান্সার ড্যাশবোর্ড — উদ্যোক্তা নেটওয়ার্ক" },
      { name: "description", content: "ফ্রিল্যান্সারদের জন্য প্রজেক্ট, ক্লায়েন্ট, ইনভয়েস ও টাইম ট্র্যাকিং।" },
    ],
  }),
  component: () => (
    <AccountGuard allow="freelancer">
      <FreelancerDashboard />
    </AccountGuard>
  ),
});

function FreelancerDashboard() {
  const { clients, projects, invoices, time } = useFreelancerData();

  const activeProjects = projects.filter((p) => p.status === "active").length;
  const unpaid = invoices.filter((i) => i.status === "sent" || i.status === "overdue");
  const unpaidUSD = unpaid
    .filter((i) => i.currency === "USD")
    .reduce((s, i) => s + invoiceTotal(i).total, 0);
  const unpaidBDT = unpaid
    .filter((i) => i.currency === "BDT")
    .reduce((s, i) => s + invoiceTotal(i).total, 0);
  const paidThisMonth = invoices
    .filter((i) => i.status === "paid" && i.paid_at && new Date(i.paid_at).getMonth() === new Date().getMonth())
    .reduce((s, i) => s + invoiceTotal(i).total, 0);
  const todayMin = time
    .filter((t) => new Date(t.created_at).toDateString() === new Date().toDateString())
    .reduce((s, t) => s + (Number(t.minutes) || 0), 0);

  const overdue = invoices.filter(
    (i) => i.status === "sent" && i.due_date && new Date(i.due_date) < new Date()
  );

  return (
    <div className="space-y-6">
      {/* Bold hero */}
      <section className="hero-mesh relative overflow-hidden rounded-3xl px-6 py-8 shadow-glow sm:px-10 sm:py-12">
        <div aria-hidden className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full bg-accent/40 blur-3xl animate-orb" />
        <div aria-hidden className="pointer-events-none absolute -bottom-20 -left-10 h-56 w-56 rounded-full bg-primary/30 blur-3xl animate-orb-rev" />
        <div className="relative z-10 max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary-foreground/20 bg-primary-foreground/10 px-3 py-1 text-xs font-medium backdrop-blur">
            <Sparkles className="h-3.5 w-3.5" /> ফ্রিল্যান্সার ওয়ার্কস্পেস
          </span>
          <h1 className="mt-3 text-2xl font-bold leading-tight sm:text-4xl">
            আপনার ফ্রিল্যান্স ব্যবসা — এক জায়গায়
          </h1>
          <p className="mt-2 text-sm opacity-90">
            প্রজেক্ট, ক্লায়েন্ট, ইনভয়েস, টাইম ট্র্যাকিং ও আয়ের হিসাব — সব কিছু সম্পূর্ণ বাংলায়।
          </p>
        </div>
      </section>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="চলমান প্রজেক্ট" value={activeProjects} icon={<Briefcase className="h-4 w-4" />} color="#2563eb" />
        <Stat label="ক্লায়েন্ট" value={clients.length} icon={<Users className="h-4 w-4" />} color="#8b5cf6" />
        <Stat label="বকেয়া (USD)" value={`$${unpaidUSD.toLocaleString("en-US")}`} icon={<DollarSign className="h-4 w-4" />} color="#dc2626" />
        <Stat label="আজকের কাজ" value={`${Math.floor(todayMin / 60)}h ${todayMin % 60}m`} icon={<Clock className="h-4 w-4" />} color="#16a34a" />
      </div>

      {overdue.length > 0 && (
        <div className="flex items-start gap-3 rounded-2xl border border-destructive/30 bg-destructive/10 p-4 animate-fade-in">
          <AlertCircle className="mt-0.5 h-5 w-5 text-destructive" />
          <div className="flex-1">
            <div className="text-sm font-semibold text-destructive">{overdue.length}টি ইনভয়েসের পেমেন্ট ওভারডিউ</div>
            <Link to="/freelancer/invoices" className="text-xs underline">ইনভয়েস দেখুন →</Link>
          </div>
        </div>
      )}

      {/* Cards */}
      <div className="grid grid-cols-1 gap-4 stagger sm:grid-cols-2">
        <NavCard to="/freelancer/projects" icon={<Briefcase className="h-6 w-6" />} title="প্রজেক্ট ট্র্যাকিং" desc="স্ট্যাটাস, ডেডলাইন ও বাজেট ম্যানেজ করুন" />
        <NavCard to="/freelancer/clients" icon={<Users className="h-6 w-6" />} title="ক্লায়েন্ট ডিরেক্টরি" desc="যোগাযোগের তথ্য ও নোটস" />
        <NavCard to="/freelancer/invoices" icon={<FileText className="h-6 w-6" />} title="ইনভয়েস ও পেমেন্ট" desc="USD / BDT ইনভয়েস তৈরি ও ট্র্যাক" />
        <NavCard to="/freelancer/time" icon={<Clock className="h-6 w-6" />} title="টাইম ট্র্যাকিং" desc="ঘণ্টা-ভিত্তিক কাজের হিসাব" />
      </div>

      <div className="rounded-2xl border border-border bg-card p-5">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-success" />
          <h2 className="font-semibold">এই মাসের আয়</h2>
        </div>
        <p className="mt-2 text-2xl font-bold text-success">
          ৳ {paidThisMonth.toLocaleString("bn-BD")}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">পেইড ইনভয়েস থেকে গণনা করা হয়েছে।</p>
      </div>
    </div>
  );
}

function Stat({ label, value, icon, color }: { label: string; value: number | string; icon: React.ReactNode; color: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow-card transition-transform hover:-translate-y-0.5">
      <div className="flex items-center gap-2">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg" style={{ backgroundColor: `${color}22`, color }}>
          {icon}
        </span>
        <span className="text-[11px] font-medium text-muted-foreground">{label}</span>
      </div>
      <div className="mt-2 text-lg font-bold">{value}</div>
    </div>
  );
}

function NavCard({ to, icon, title, desc }: { to: string; icon: React.ReactNode; title: string; desc: string }) {
  return (
    <Link to={to} className="card-premium group block p-5">
      <div className="icon-tile mb-3 h-12 w-12">{icon}</div>
      <div className="text-lg font-bold">{title}</div>
      <p className="mt-1 text-xs text-muted-foreground">{desc}</p>
    </Link>
  );
}
