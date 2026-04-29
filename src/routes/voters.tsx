import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Search, MapPin, Calendar, Filter, Database, Download, ChevronLeft, ChevronRight, X, User, IdCard, Users, Briefcase, FileText } from "lucide-react";
import { useVoterStore, type Voter } from "@/lib/voter-store";
import { z } from "zod";
import * as XLSX from "xlsx";

const searchSchema = z.object({
  q: z.string().optional().catch(""),
});

export const Route = createFileRoute("/voters")({
  validateSearch: searchSchema,
  component: VotersPage,
});

const PAGE_SIZE = 15;

function VotersPage() {
  const { q: initialQ } = Route.useSearch();
  const voters = useVoterStore((s) => s.voters);
  const [query, setQuery] = useState(initialQ ?? "");
  const [areaFilter, setAreaFilter] = useState<string>("all");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Voter | null>(null);

  const areas = useMemo(() => Array.from(new Set(voters.map((v) => v.area))).sort(), [voters]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return voters.filter((v) => {
      if (areaFilter !== "all" && v.area !== areaFilter) return false;
      if (!q) return true;
      return (
        v.name.toLowerCase().includes(q) ||
        v.nameBn.includes(query.trim()) ||
        v.nid.includes(q) ||
        v.fatherHusbandName.toLowerCase().includes(q) ||
        v.fatherHusbandNameBn.includes(query.trim()) ||
        v.address.toLowerCase().includes(q) ||
        v.addressBn.includes(query.trim()) ||
        v.area.toLowerCase().includes(q) ||
        v.dateOfBirth.includes(q)
      );
    });
  }, [voters, query, areaFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const resetPage = () => setPage(1);

  const exportToExcel = () => {
    const rows = filtered.map((v) => ({
      Serial: v.serial,
      "Name (English)": v.name,
      "Name (Bengali)": v.nameBn,
      NID: v.nid,
      "Father/Husband (EN)": v.fatherHusbandName,
      "Father/Husband (BN)": v.fatherHusbandNameBn,
      "Mother (EN)": v.motherName,
      "Mother (BN)": v.motherNameBn,
      "Date of Birth": v.dateOfBirth,
      Gender: v.gender,
      Occupation: v.occupation,
      "Address (EN)": v.address,
      "Address (BN)": v.addressBn,
      Area: v.area,
      "Source File": v.sourceFile,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Voters");
    const stamp = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, `voters-export-${stamp}.xlsx`);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Voter Database</h1>
          <p className="text-muted-foreground">{filtered.length.toLocaleString()} of {voters.length.toLocaleString()} voters</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2 shadow-card">
            <Database className="h-4 w-4 text-primary" />
            <span className="text-sm font-medium">{areas.length} areas</span>
          </div>
          <button
            onClick={exportToExcel}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-success px-4 py-2 text-sm font-semibold text-success-foreground shadow-card transition-all hover:opacity-90 disabled:opacity-50"
            style={{ backgroundColor: "#008e48", color: "white" }}
          >
            <Download className="h-4 w-4" />
            Export to Excel
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-card sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => { setQuery(e.target.value); resetPage(); }}
            placeholder="Search by name (EN/BN), NID, father/husband, address…"
            className="h-10 w-full rounded-lg border border-input bg-background pl-9 pr-3 text-sm outline-none transition-all focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
        </div>
        <div className="relative">
          <Filter className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <select
            value={areaFilter}
            onChange={(e) => { setAreaFilter(e.target.value); resetPage(); }}
            className="h-10 rounded-lg border border-input bg-background pl-9 pr-8 text-sm outline-none transition-all focus:border-primary focus:ring-2 focus:ring-primary/20"
          >
            <option value="all">Filter by Area — All</option>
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
                <th className="px-4 py-3 font-semibold text-success">#</th>
                <th className="px-4 py-3 font-semibold text-success">Name</th>
                <th className="px-4 py-3 font-semibold text-success">NID</th>
                <th className="px-4 py-3 font-semibold text-success">Father / Husband</th>
                <th className="px-4 py-3 font-semibold text-success">Date of Birth</th>
                <th className="px-4 py-3 font-semibold text-success">Address</th>
                <th className="px-4 py-3 font-semibold text-success">Area</th>
              </tr>
            </thead>
            <tbody>
              {pageItems.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-muted-foreground">
                    No voters match your search.
                  </td>
                </tr>
              )}
              {pageItems.map((v, idx) => (
                <tr key={v.id} className={`border-b border-border/50 transition-colors hover:bg-accent/30 ${idx % 2 === 0 ? "bg-background/40" : ""}`}>
                  <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{v.serial}</td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => setSelected(v)}
                      className="text-left font-medium text-primary hover:underline"
                    >
                      {v.name}
                      <div className="text-xs font-normal text-muted-foreground">{v.nameBn}</div>
                    </button>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">{v.nid}</td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {v.fatherHusbandName}
                    <div className="text-xs">{v.fatherHusbandNameBn}</div>
                  </td>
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

        {filtered.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-muted/20 px-4 py-3 text-sm">
            <div className="text-muted-foreground">
              Page {currentPage} of {totalPages} — showing {(currentPage - 1) * PAGE_SIZE + 1}–{Math.min(currentPage * PAGE_SIZE, filtered.length)} of {filtered.length.toLocaleString()}
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="inline-flex h-8 items-center gap-1 rounded-md border border-input bg-background px-2 disabled:opacity-40 hover:bg-accent"
              >
                <ChevronLeft className="h-4 w-4" /> Prev
              </button>
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                const start = Math.max(1, Math.min(currentPage - 2, totalPages - 4));
                const n = start + i;
                if (n > totalPages) return null;
                return (
                  <button
                    key={n}
                    onClick={() => setPage(n)}
                    className={`h-8 min-w-8 rounded-md px-2 text-xs font-medium ${n === currentPage ? "bg-primary text-primary-foreground" : "border border-input bg-background hover:bg-accent"}`}
                  >
                    {n}
                  </button>
                );
              })}
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="inline-flex h-8 items-center gap-1 rounded-md border border-input bg-background px-2 disabled:opacity-40 hover:bg-accent"
              >
                Next <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {selected && <VoterDetailModal voter={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}

function VoterDetailModal({ voter, onClose }: { voter: Voter; onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 animate-in fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-border bg-card shadow-2xl animate-in zoom-in-95"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative bg-gradient-to-br from-primary to-primary/80 p-6 text-primary-foreground">
          <button
            onClick={onClose}
            className="absolute right-4 top-4 rounded-md p-1.5 text-primary-foreground/80 transition-colors hover:bg-white/15"
          >
            <X className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white/20 backdrop-blur">
              <User className="h-8 w-8" />
            </div>
            <div>
              <h2 className="text-2xl font-bold">{voter.name}</h2>
              <p className="text-lg opacity-90">{voter.nameBn}</p>
              <div className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-xs">
                <MapPin className="h-3 w-3" /> {voter.area} · {voter.areaBn}
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 p-6 sm:grid-cols-2">
          <DetailRow icon={<IdCard className="h-4 w-4" />} label="NID Number" value={voter.nid} mono />
          <DetailRow icon={<Calendar className="h-4 w-4" />} label="Date of Birth" value={voter.dateOfBirth} />
          <DetailRow icon={<User className="h-4 w-4" />} label="Gender" value={voter.gender} />
          <DetailRow icon={<Briefcase className="h-4 w-4" />} label="Occupation" value={voter.occupation} />
          <DetailRow icon={<Users className="h-4 w-4" />} label="Father / Husband" value={`${voter.fatherHusbandName} (${voter.fatherHusbandNameBn})`} />
          <DetailRow icon={<Users className="h-4 w-4" />} label="Mother" value={`${voter.motherName} (${voter.motherNameBn})`} />
          <div className="sm:col-span-2">
            <DetailRow icon={<MapPin className="h-4 w-4" />} label="Address" value={`${voter.address}\n${voter.addressBn}`} />
          </div>
          <div className="sm:col-span-2">
            <DetailRow icon={<FileText className="h-4 w-4" />} label="Source PDF" value={voter.sourceFile} mono />
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-border bg-muted/20 px-6 py-3">
          <span className="text-xs text-muted-foreground">Serial #{voter.serial}</span>
          <button
            onClick={onClose}
            className="rounded-md bg-primary px-4 py-1.5 text-sm font-medium text-primary-foreground hover:opacity-90"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

function DetailRow({ icon, label, value, mono }: { icon: React.ReactNode; label: string; value: string; mono?: boolean }) {
  return (
    <div className="space-y-1">
      <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {icon} {label}
      </div>
      <div className={`whitespace-pre-line text-sm ${mono ? "font-mono" : ""}`}>{value}</div>
    </div>
  );
}
