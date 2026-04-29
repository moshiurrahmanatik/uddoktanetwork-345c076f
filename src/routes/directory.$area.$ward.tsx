import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ChevronLeft, Search, Users, X, Calendar, MapPin, IdCard } from "lucide-react";
import { useVoterStore, type Voter } from "@/lib/voter-store";

export const Route = createFileRoute("/directory/$area/$ward")({
  component: VoterCardsPage,
});

type GenderFilter = "all" | "Male" | "Female";

function VoterCardsPage() {
  const { area: areaParam, ward: wardParam } = Route.useParams();
  const area = decodeURIComponent(areaParam);
  const ward = decodeURIComponent(wardParam);
  const navigate = useNavigate();
  const voters = useVoterStore((s) => s.voters);
  const [query, setQuery] = useState("");
  const [gender, setGender] = useState<GenderFilter>("all");
  const [selected, setSelected] = useState<Voter | null>(null);

  const all = useMemo(
    () => voters.filter((v) => v.area === area && v.ward === ward),
    [voters, area, ward],
  );
  const wardBn = all[0]?.wardBn ?? ward;
  const areaBn = all[0]?.areaBn ?? area;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return all.filter((v) => {
      if (gender !== "all" && v.gender !== gender) return false;
      if (!q) return true;
      return (
        v.name.toLowerCase().includes(q) ||
        v.nameBn.includes(query.trim()) ||
        v.nid.includes(q) ||
        String(v.serial).includes(q)
      );
    });
  }, [all, query, gender]);

  return (
    <div className="mx-auto max-w-3xl space-y-4 pb-32">
      <button
        onClick={() => navigate({ to: "/directory/$area", params: { area: areaParam } })}
        className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
      >
        <ChevronLeft className="h-4 w-4" /> ফিরে যান
      </button>

      {/* Header */}
      <div className="rounded-2xl bg-success px-5 py-4 text-success-foreground shadow-card">
        <p className="text-xs opacity-90">{areaBn}</p>
        <h1 className="text-xl font-bold">{wardBn}</h1>
        <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/20 px-2.5 py-1 text-xs backdrop-blur">
          <Users className="h-3.5 w-3.5" /> {filtered.length} / {all.length} ভোটার
        </div>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-2">
        <FilterPill active={gender === "all"} onClick={() => setGender("all")} className="border-border bg-card text-foreground data-[active=true]:bg-foreground data-[active=true]:text-background">
          সকলে
        </FilterPill>
        <FilterPill active={gender === "Male"} onClick={() => setGender("Male")} className="border-primary/30 bg-primary/10 text-primary data-[active=true]:bg-primary data-[active=true]:text-primary-foreground">
          পুরুষ (Male)
        </FilterPill>
        <FilterPill active={gender === "Female"} onClick={() => setGender("Female")} className="border-destructive/30 bg-destructive/10 text-destructive data-[active=true]:bg-destructive data-[active=true]:text-destructive-foreground">
          মহিলা (Female)
        </FilterPill>
      </div>

      {/* Voter cards */}
      <div className="space-y-3">
        {filtered.map((v) => (
          <button
            key={v.id}
            onClick={() => setSelected(v)}
            className="block w-full overflow-hidden rounded-2xl border border-border bg-[#fff8dc] text-left shadow-card transition-all hover:scale-[1.005] hover:shadow-elegant"
          >
            {/* Top: serial + voter ID */}
            <div className="flex items-stretch justify-between gap-2 border-b border-border/60">
              <div className="flex items-center gap-2 bg-destructive px-3 py-2 text-destructive-foreground">
                <span className="text-[10px] font-semibold uppercase tracking-wider opacity-80">Serial</span>
                <span className="font-mono text-base font-bold">{String(v.serial).padStart(4, "0")}</span>
              </div>
              <div className="flex flex-1 items-center justify-end gap-2 px-3 py-2">
                <IdCard className="h-3.5 w-3.5 text-primary" />
                <span className="text-[10px] font-semibold uppercase tracking-wider text-primary">Voter ID</span>
                <span className="font-mono text-sm font-bold text-foreground">{v.nid}</span>
              </div>
            </div>

            {/* Center: bilingual info */}
            <div className="space-y-1.5 px-4 py-3">
              <div>
                <p className="text-base font-bold leading-tight text-foreground">{v.nameBn}</p>
                <p className="text-xs text-muted-foreground">{v.name}</p>
              </div>
              <div className="grid grid-cols-1 gap-1 text-xs sm:grid-cols-2">
                <div>
                  <span className="font-semibold text-foreground/70">পিতা/স্বামী: </span>
                  <span>{v.fatherHusbandNameBn}</span>
                </div>
                <div className="inline-flex items-center gap-1">
                  <Calendar className="h-3 w-3 text-muted-foreground" />
                  <span>{v.dateOfBirth}</span>
                </div>
                <div className="sm:col-span-2 inline-flex items-start gap-1">
                  <MapPin className="mt-0.5 h-3 w-3 shrink-0 text-muted-foreground" />
                  <span className="text-muted-foreground">{v.addressBn}</span>
                </div>
              </div>
            </div>

            {/* Bottom: voting center */}
            <div className="bg-success px-4 py-2 text-center text-xs font-bold text-success-foreground">
              ভোট কেন্দ্র: {v.votingCenterBn}
            </div>
          </button>
        ))}
        {filtered.length === 0 && (
          <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
            কোনো ভোটার পাওয়া যায়নি।
          </div>
        )}
      </div>

      {/* Floating search */}
      <div className="fixed inset-x-0 bottom-4 z-40 mx-auto w-full max-w-2xl px-4">
        <div className="relative rounded-full border border-border bg-card shadow-elegant">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-primary" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ভোটার তথ্য খুঁজুন..."
            className="h-12 w-full rounded-full bg-transparent pl-11 pr-12 text-sm outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-primary/30"
          />
          {query && (
            <button
              onClick={() => setQuery("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground hover:bg-accent"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {selected && <VoterModal voter={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}

function FilterPill({
  children,
  active,
  onClick,
  className,
}: {
  children: React.ReactNode;
  active: boolean;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      data-active={active}
      onClick={onClick}
      className={`flex-1 rounded-full border px-3 py-2 text-xs font-semibold transition-all ${className ?? ""}`}
    >
      {children}
    </button>
  );
}

function VoterModal({ voter, onClose }: { voter: Voter; onClose: () => void }) {
  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg overflow-hidden rounded-t-3xl border border-border bg-card shadow-elegant sm:rounded-3xl"
      >
        <div className="bg-gradient-to-br from-primary to-ai p-5 text-primary-foreground">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs opacity-80">Serial #{String(voter.serial).padStart(4, "0")}</p>
              <h2 className="mt-1 text-xl font-bold">{voter.nameBn}</h2>
              <p className="text-sm opacity-90">{voter.name}</p>
            </div>
            <button onClick={onClose} className="rounded-full p-1.5 hover:bg-white/15">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
        <div className="space-y-3 p-5 text-sm">
          <Row label="Voter ID / NID" value={voter.nid} mono />
          <Row label="পিতা/স্বামী" value={`${voter.fatherHusbandNameBn} (${voter.fatherHusbandName})`} />
          <Row label="মাতা" value={`${voter.motherNameBn} (${voter.motherName})`} />
          <Row label="জন্ম তারিখ" value={voter.dateOfBirth} />
          <Row label="লিঙ্গ" value={voter.gender} />
          <Row label="পেশা" value={voter.occupation} />
          <Row label="ঠিকানা" value={`${voter.addressBn}\n${voter.address}`} />
        </div>
        <div className="bg-success px-5 py-3 text-center text-sm font-bold text-success-foreground">
          ভোট কেন্দ্র: {voter.votingCenterBn}
        </div>
      </div>
    </div>
  );
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className={`whitespace-pre-line ${mono ? "font-mono" : ""}`}>{value}</p>
    </div>
  );
}
