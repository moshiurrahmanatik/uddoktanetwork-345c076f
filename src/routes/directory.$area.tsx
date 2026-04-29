import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo } from "react";
import { ChevronLeft, MapPin, Users, ChevronRight } from "lucide-react";
import { useVoterStore } from "@/lib/voter-store";

export const Route = createFileRoute("/directory/$area")({
  component: AreaWardsPage,
});

function AreaWardsPage() {
  const { area: areaParam } = Route.useParams();
  const area = decodeURIComponent(areaParam);
  const navigate = useNavigate();
  const voters = useVoterStore((s) => s.voters);

  const areaVoters = useMemo(() => voters.filter((v) => v.area === area), [voters, area]);
  const areaBn = areaVoters[0]?.areaBn ?? area;

  const wards = useMemo(() => {
    const map = new Map<string, { ward: string; wardBn: string; count: number; male: number; female: number }>();
    for (const v of areaVoters) {
      const g = map.get(v.ward) ?? { ward: v.ward, wardBn: v.wardBn, count: 0, male: 0, female: 0 };
      g.count++;
      if (v.gender === "Male") g.male++;
      else g.female++;
      map.set(v.ward, g);
    }
    return Array.from(map.values()).sort((a, b) => a.ward.localeCompare(b.ward));
  }, [areaVoters]);

  return (
    <div className="mx-auto max-w-5xl space-y-5 pb-24">
      <button
        onClick={() => navigate({ to: "/" })}
        className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
      >
        <ChevronLeft className="h-4 w-4" /> ফিরে যান
      </button>

      <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-primary to-ai p-6 text-primary-foreground shadow-elegant">
        <div className="flex items-center gap-2 text-xs opacity-90">
          <MapPin className="h-4 w-4" /> এলাকা
        </div>
        <h1 className="mt-1 text-2xl font-bold">{areaBn}</h1>
        <p className="text-sm opacity-90">{area}</p>
        <div className="mt-3 inline-flex items-center gap-2 rounded-full bg-white/20 px-3 py-1 text-sm backdrop-blur">
          <Users className="h-4 w-4" /> মোট {areaVoters.length} ভোটার
        </div>
      </div>

      <div>
        <h2 className="mb-3 px-1 text-lg font-bold">ওয়ার্ড / গ্রাম তালিকা</h2>
        <div className="space-y-3">
          {wards.map((w) => (
            <Link
              key={w.ward}
              to="/directory/$area/$ward"
              params={{ area: encodeURIComponent(area), ward: encodeURIComponent(w.ward) }}
              className="block overflow-hidden rounded-2xl border border-border bg-card shadow-card transition-all hover:shadow-elegant"
            >
              {/* Green ward header */}
              <div className="bg-success px-4 py-2.5 text-success-foreground">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold">{w.wardBn}</h3>
                  <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-semibold backdrop-blur">
                    {w.count} জন
                  </span>
                </div>
              </div>
              <div className="flex items-center justify-between px-4 py-3">
                <div className="flex gap-3 text-xs">
                  <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 font-medium text-primary">
                    পুরুষ {w.male}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-destructive/10 px-2.5 py-1 font-medium text-destructive">
                    মহিলা {w.female}
                  </span>
                </div>
                <ChevronRight className="h-5 w-5 text-muted-foreground" />
              </div>
            </Link>
          ))}
          {wards.length === 0 && (
            <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
              কোনো তথ্য পাওয়া যায়নি।
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
