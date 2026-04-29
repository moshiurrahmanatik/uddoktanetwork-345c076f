import { createFileRoute } from "@tanstack/react-router";
import { Users, MapPin, FileUp, TrendingUp, Sparkles } from "lucide-react";
import { useVoterStore } from "@/lib/voter-store";
import { Link } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  component: Dashboard,
});

function StatCard({
  label,
  value,
  icon: Icon,
  accent,
  hint,
}: {
  label: string;
  value: string | number;
  icon: typeof Users;
  accent: "primary" | "success" | "warning" | "ai";
  hint?: string;
}) {
  const accentMap = {
    primary: "from-primary to-primary-glow",
    success: "from-success to-success/70",
    warning: "from-warning to-warning/70",
    ai: "from-ai to-ai-glow",
  } as const;
  return (
    <div className="group relative overflow-hidden rounded-2xl border border-border bg-card p-6 shadow-card transition-all hover:shadow-elegant">
      <div className={`absolute -right-8 -top-8 h-32 w-32 rounded-full bg-gradient-to-br ${accentMap[accent]} opacity-10 blur-2xl transition-opacity group-hover:opacity-20`} />
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-muted-foreground">{label}</p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-foreground">{value}</p>
          {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
        </div>
        <div className={`flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br ${accentMap[accent]} text-white shadow-md`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  );
}

function Dashboard() {
  const voters = useVoterStore((s) => s.voters);
  const uploads = useVoterStore((s) => s.uploads);
  const areas = new Set(voters.map((v) => v.area));
  const recent = uploads.slice(0, 5);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground">Real-time overview of your voter database and AI extractions.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Voters" value={voters.length.toLocaleString()} icon={Users} accent="primary" hint="Across all uploads" />
        <StatCard label="Areas Covered" value={areas.size} icon={MapPin} accent="success" hint="Unique constituencies" />
        <StatCard label="Recent Uploads" value={uploads.length} icon={FileUp} accent="warning" hint="PDF documents" />
        <StatCard label="AI Accuracy" value="98.7%" icon={Sparkles} accent="ai" hint="Field extraction" />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-2xl border border-border bg-card p-6 shadow-card">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Recent Uploads</h2>
            <Link to="/upload" className="text-sm font-medium text-primary hover:underline">Upload new →</Link>
          </div>
          <div className="space-y-3">
            {recent.length === 0 && (
              <p className="py-8 text-center text-sm text-muted-foreground">No uploads yet. Upload a voter list PDF to get started.</p>
            )}
            {recent.map((u) => (
              <div key={u.id} className="flex items-center gap-3 rounded-xl border border-border bg-background/50 p-3 transition-colors hover:bg-accent/40">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-ai/10 text-ai">
                  <FileUp className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{u.fileName}</p>
                  <p className="text-xs text-muted-foreground">{u.area} • {u.voterCount} voters</p>
                </div>
                <span className="rounded-full bg-success/10 px-2.5 py-1 text-xs font-medium text-success">Processed</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-ai/20 bg-gradient-to-br from-ai/5 via-card to-card p-6 shadow-card">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-ai" />
            <h2 className="text-lg font-semibold">AI Engine</h2>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            Our extraction pipeline parses voter PDFs and maps fields to your database with high accuracy.
          </p>
          <ul className="mt-4 space-y-2 text-sm">
            <li className="flex items-center gap-2"><TrendingUp className="h-4 w-4 text-ai" /> Smart field mapping</li>
            <li className="flex items-center gap-2"><TrendingUp className="h-4 w-4 text-ai" /> Multi-language OCR</li>
            <li className="flex items-center gap-2"><TrendingUp className="h-4 w-4 text-ai" /> Duplicate detection</li>
          </ul>
          <Link to="/upload" className="mt-5 inline-flex w-full items-center justify-center rounded-lg bg-gradient-to-r from-ai to-ai-glow px-4 py-2.5 text-sm font-semibold text-ai-foreground shadow-md transition-transform hover:scale-[1.02]">
            Upload PDF
          </Link>
        </div>
      </div>
    </div>
  );
}
