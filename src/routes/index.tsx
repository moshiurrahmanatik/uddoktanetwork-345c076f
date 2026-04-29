import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { MapPin, Users, FileUp, Sparkles, ChevronRight, Vote } from "lucide-react";
import { useVoterStore } from "@/lib/voter-store";

export const Route = createFileRoute("/")({
  component: DirectoryHome,
});

function DirectoryHome() {
  const voters = useVoterStore((s) => s.voters);
  const uploads = useVoterStore((s) => s.uploads);

  const areaGroups = useMemo(() => {
    const map = new Map<string, { area: string; areaBn: string; count: number; male: number; female: number }>();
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
    <div className="mx-auto max-w-5xl space-y-6 pb-24">
      {/* Hero */}
      <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-primary via-primary to-ai p-6 text-primary-foreground shadow-elegant">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 backdrop-blur">
            <Vote className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold leading-tight">ভোটার তথ্য ডিরেক্টরি</h1>
            <p className="text-sm opacity-90">Smart Voter Information System</p>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-3 gap-3">
          <Stat icon={<Users className="h-4 w-4" />} label="মোট ভোটার" value={voters.length.toLocaleString()} />
          <Stat icon={<MapPin className="h-4 w-4" />} label="এলাকা" value={areaGroups.length.toString()} />
          <Stat icon={<FileUp className="h-4 w-4" />} label="আপলোড" value={uploads.length.toString()} />
        </div>
      </div>

      {/* AI status */}
      <Link
        to="/upload"
        className="flex items-center gap-3 rounded-2xl border border-ai/30 bg-gradient-to-r from-ai/10 to-ai/5 p-4 transition-all hover:scale-[1.01]"
      >
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-ai to-ai-glow text-ai-foreground shadow-ai">
          <Sparkles className="h-5 w-5" />
        </div>
        <div className="flex-1">
          <p className="text-sm font-semibold text-ai">PDF আপলোড করুন</p>
          <p className="text-xs text-muted-foreground">AI স্বয়ংক্রিয়ভাবে ভোটার তথ্য বের করবে</p>
        </div>
        <ChevronRight className="h-5 w-5 text-ai" />
      </Link>

      {/* Areas grid */}
      <div>
        <h2 className="mb-3 px-1 text-lg font-bold tracking-tight">এলাকা / উপজেলা নির্বাচন করুন</h2>
        {areaGroups.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center">
            <p className="text-sm text-muted-foreground">কোনো ভোটার নেই। PDF আপলোড করে শুরু করুন।</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {areaGroups.map((g, idx) => {
              // Alternate red and purple per reference design
              const isRed = idx % 2 === 0;
              return (
                <Link
                  key={g.area}
                  to="/directory/$area"
                  params={{ area: encodeURIComponent(g.area) }}
                  className={`group relative overflow-hidden rounded-2xl p-5 text-white shadow-card transition-all hover:scale-[1.02] hover:shadow-elegant ${
                    isRed
                      ? "bg-gradient-to-br from-destructive to-[#a30000]"
                      : "bg-gradient-to-br from-primary to-[#5a2776]"
                  }`}
                >
                  <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-white/10 blur-xl" />
                  <div className="relative flex items-start justify-between">
                    <div>
                      <p className="text-xs font-medium opacity-80">এলাকা</p>
                      <h3 className="mt-0.5 text-xl font-bold leading-tight">{g.areaBn}</h3>
                      <p className="mt-0.5 text-xs opacity-80">{g.area}</p>
                    </div>
                    <MapPin className="h-5 w-5 opacity-80" />
                  </div>
                  <div className="relative mt-4 flex items-center justify-between text-xs">
                    <span className="rounded-full bg-white/20 px-2.5 py-1 font-medium backdrop-blur">
                      {g.count} ভোটার
                    </span>
                    <span className="inline-flex items-center gap-1 opacity-90 group-hover:translate-x-1 transition-transform">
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
    <div className="rounded-xl bg-white/15 p-3 backdrop-blur">
      <div className="flex items-center gap-1.5 text-xs opacity-90">{icon} {label}</div>
      <div className="mt-1 text-xl font-bold">{value}</div>
    </div>
  );
}
