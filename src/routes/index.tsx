import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { MapPin, Users, FileUp, Sparkles, ChevronRight, Vote, Database } from "lucide-react";
import { useVoterStore } from "@/lib/voter-store";

export const Route = createFileRoute("/")({
  component: DirectoryHome,
});

function DirectoryHome() {
  const voters = useVoterStore((s) => s.voters);
  const uploads = useVoterStore((s) => s.uploads);

  const areaGroups = useMemo(() => {
    const map = new Map<
      string,
      { area: string; areaBn: string; count: number; male: number; female: number }
    >();
    for (const v of voters) {
      const g = map.get(v.area) ?? { area: v.area, areaBn: v.areaBn, count: 0, male: 0, female: 0 };
      g.count++;
      if (v.gender === "Male") g.male++;
      else g.female++;
      map.set(v.area, g);
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [voters]);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5 pb-12 sm:space-y-6">
      {/* Hero */}
      <div className="overflow-hidden rounded-2xl bg-gradient-to-br from-primary via-primary to-ai p-5 text-primary-foreground shadow-elegant sm:rounded-3xl sm:p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/15 backdrop-blur sm:h-12 sm:w-12">
            <Vote className="h-5 w-5 sm:h-6 sm:w-6" />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl font-bold leading-tight sm:text-2xl">ভোটার তথ্য ডিরেক্টরি</h1>
            <p className="text-xs opacity-90 sm:text-sm">Smart Voter Information System</p>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2 sm:mt-5 sm:gap-3">
          <Stat icon={<Users className="h-4 w-4" />} label="মোট ভোটার" value={voters.length.toLocaleString()} />
          <Stat icon={<MapPin className="h-4 w-4" />} label="এলাকা" value={areaGroups.length.toString()} />
          <Stat icon={<FileUp className="h-4 w-4" />} label="আপলোড" value={uploads.length.toString()} />
        </div>
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Link
          to="/upload"
          className="flex items-center gap-3 rounded-2xl border border-ai/30 bg-gradient-to-r from-ai/10 to-ai/5 p-4 transition-all hover:scale-[1.01]"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-ai to-ai-glow text-ai-foreground shadow-ai">
            <Sparkles className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-ai">PDF আপলোড করুন</p>
            <p className="truncate text-xs text-muted-foreground">AI স্বয়ংক্রিয়ভাবে তথ্য বের করবে</p>
          </div>
          <ChevronRight className="h-5 w-5 shrink-0 text-ai" />
        </Link>
        <Link
          to="/voters"
          className="flex items-center gap-3 rounded-2xl border border-primary/30 bg-gradient-to-r from-primary/10 to-primary/5 p-4 transition-all hover:scale-[1.01]"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-primary-glow text-primary-foreground shadow-elegant">
            <Database className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-primary">ভোটার ডাটাবেস</p>
            <p className="truncate text-xs text-muted-foreground">খুঁজুন, ফিল্টার করুন, এক্সপোর্ট করুন</p>
          </div>
          <ChevronRight className="h-5 w-5 shrink-0 text-primary" />
        </Link>
      </div>

      {/* Areas grid */}
      <div>
        <h2 className="mb-3 px-1 text-base font-bold tracking-tight sm:text-lg">
          এলাকা / উপজেলা নির্বাচন করুন
        </h2>
        {areaGroups.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center sm:p-10">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-muted">
              <FileUp className="h-5 w-5 text-muted-foreground" />
            </div>
            <p className="text-sm text-muted-foreground">
              এখনো কোনো ভোটার নেই। শুরু করতে একটি PDF আপলোড করুন।
            </p>
            <Link
              to="/upload"
              className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
            >
              <FileUp className="h-4 w-4" /> PDF আপলোড করুন
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {areaGroups.map((g, idx) => {
              const isRed = idx % 2 === 0;
              return (
                <Link
                  key={g.area}
                  to="/directory/$area"
                  params={{ area: encodeURIComponent(g.area) }}
                  className={`group relative overflow-hidden rounded-2xl p-4 text-white shadow-card transition-all hover:scale-[1.02] hover:shadow-elegant sm:p-5 ${
                    isRed
                      ? "bg-gradient-to-br from-destructive to-[#a30000]"
                      : "bg-gradient-to-br from-primary to-[#5a2776]"
                  }`}
                >
                  <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-white/10 blur-xl" />
                  <div className="relative flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-medium opacity-80">এলাকা</p>
                      <h3 className="mt-0.5 truncate text-lg font-bold leading-tight sm:text-xl">
                        {g.areaBn}
                      </h3>
                      <p className="mt-0.5 truncate text-xs opacity-80">{g.area}</p>
                    </div>
                    <MapPin className="h-5 w-5 shrink-0 opacity-80" />
                  </div>
                  <div className="relative mt-3 flex items-center justify-between text-xs sm:mt-4">
                    <span className="rounded-full bg-white/20 px-2.5 py-1 font-medium backdrop-blur">
                      {g.count} ভোটার
                    </span>
                    <span className="inline-flex items-center gap-1 opacity-90 transition-transform group-hover:translate-x-1">
                      বিস্তারিত <ChevronRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-xl bg-white/15 p-2.5 backdrop-blur sm:p-3">
      <div className="flex items-center gap-1 text-[11px] opacity-90 sm:text-xs">
        {icon} <span className="truncate">{label}</span>
      </div>
      <div className="mt-0.5 text-lg font-bold sm:text-xl">{value}</div>
    </div>
  );
}
