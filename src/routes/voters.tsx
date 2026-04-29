import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Search, MapPin, Calendar, Filter, Database } from "lucide-react";
import { useVoterStore } from "@/lib/voter-store";
import { z } from "zod";

const searchSchema = z.object({
  q: z.string().optional().catch(""),
});

export const Route = createFileRoute("/voters")({
  validateSearch: searchSchema,
  component: VotersPage,
});

function VotersPage() {
  const { q: initialQ } = Route.useSearch();
  const voters = useVoterStore((s) => s.voters);
  const [query, setQuery] = useState(initialQ ?? "");
  const [areaFilter, setAreaFilter] = useState<string>("all");

  const areas = useMemo(() => Array.from(new Set(voters.map((v) => v.area))).sort(), [voters]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return voters.filter((v) => {
      if (areaFilter !== "all" && v.area !== areaFilter) return false;
      if (!q) return true;
      return (
        v.name.toLowerCase().includes(q) ||
        v.nid.includes(q) ||
        v.fatherHusbandName.toLowerCase().includes(q) ||
        v.address.toLowerCase().includes(q) ||
        v.area.toLowerCase().includes(q) ||
        v.dateOfBirth.includes(q)
      );
    });
  }, [voters, query, areaFilter]);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Voter Database</h1>
          <p className="text-muted-foreground">{filtered.length.toLocaleString()} of {voters.length.toLocaleString()} voters</p>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2 shadow-card">
          <Database className="h-4 w-4 text-primary" />
          <span className="text-sm font-medium">{areas.length} areas indexed</span>
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-card sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, NID, father/husband, address…"
            className="h-10 w-full rounded-lg border border-input bg-background pl-9 pr-3 text-sm outline-none transition-all focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
        </div>
        <div className="relative">
          <Filter className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <select
            value={areaFilter}
            onChange={(e) => setAreaFilter(e.target.value)}
            className="h-10 rounded-lg border border-input bg-background pl-9 pr-8 text-sm outline-none transition-all focus:border-primary focus:ring-2 focus:ring-primary/20"
          >
            <option value="all">All Areas</option>
            {areas.map((a) => (
              <option key={a} value={a}>{a}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-success/5 text-left">
                <th className="px-4 py-3 font-semibold text-success">Name</th>
                <th className="px-4 py-3 font-semibold text-success">NID</th>
                <th className="px-4 py-3 font-semibold text-success">Father / Husband</th>
                <th className="px-4 py-3 font-semibold text-success">Date of Birth</th>
                <th className="px-4 py-3 font-semibold text-success">Address</th>
                <th className="px-4 py-3 font-semibold text-success">Area</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-muted-foreground">
                    No voters match your search.
                  </td>
                </tr>
              )}
              {filtered.slice(0, 200).map((v, idx) => (
                <tr key={v.id} className={`border-b border-border/50 transition-colors hover:bg-accent/30 ${idx % 2 === 0 ? "bg-background/40" : ""}`}>
                  <td className="px-4 py-3 font-medium">{v.name}</td>
                  <td className="px-4 py-3 font-mono text-xs">{v.nid}</td>
                  <td className="px-4 py-3 text-muted-foreground">{v.fatherHusbandName}</td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                      <Calendar className="h-3.5 w-3.5" /> {v.dateOfBirth}
                    </span>
                  </td>
                  <td className="max-w-xs truncate px-4 py-3 text-muted-foreground">{v.address}</td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-1 rounded-full bg-warning/15 px-2.5 py-0.5 text-xs font-medium text-warning-foreground">
                      <MapPin className="h-3 w-3" /> {v.area}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {filtered.length > 200 && (
          <div className="border-t border-border bg-muted/30 px-4 py-2 text-center text-xs text-muted-foreground">
            Showing first 200 of {filtered.length.toLocaleString()} results — refine search to narrow down.
          </div>
        )}
      </div>
    </div>
  );
}
