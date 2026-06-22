import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useMemo, useRef, useState } from "react";
import { usePersistentState } from "@/hooks/use-persistent-state";
import {
  Search,
  MapPin,
  Calendar,
  Filter,
  Download,
  ChevronLeft,
  ChevronRight,
  X,
  User,
  IdCard,
  Users,
  Briefcase,
  FileText,
  Upload,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  Printer,
  SlidersHorizontal,
  Sparkles,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { TextImportDialog } from "@/components/TextImportDialog";
import { scoreName, scoreField, scoreDob, normalizeText } from "@/lib/fuzzy-match";
import { printVoter } from "@/lib/print-record";
import { previewVoterCertificate } from "@/lib/cert-presets";
import { ingestExcel, ingestPdf, useVoterStore, voterStore, type Voter } from "@/lib/voter-store";
import { settingsStore } from "@/lib/settings-store";
import { UploadSections } from "@/components/UploadSections";
import { AccountGuard } from "@/components/AccountGuard";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { SearchSkeletonRows, SearchSkeletonCards } from "@/components/SearchSkeleton";
import { z } from "zod";
// xlsx is loaded dynamically inside doExport when format === "excel".
import { buildOrgExcelHeaderRows, datedFileName } from "@/lib/org-store";
import { exportListPdf } from "@/lib/list-pdf";
import { ColumnPickerModal, type PickerColumn } from "@/components/ColumnPickerModal";

type Job = {
  id: string;
  name: string;
  progress: number;
  stage: "uploading" | "extracting" | "ocr" | "done" | "error";
  voterCount?: number;
  error?: string;
  usedOcr?: boolean;
  ocrPage?: number;
  ocrTotal?: number;
};

const searchSchema = z.object({
  q: z.string().optional().catch(""),
});

export const Route = createFileRoute("/voters")({
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { title: "ভোটার ডাটাবেস — উদ্যোক্তা নেটওয়ার্ক" },
      { name: "description", content: "ভোটার তালিকা PDF আপলোড, অনুসন্ধান ও এক্সপোর্ট — উদ্যোক্তা নেটওয়ার্ক।" },
      { property: "og:title", content: "ভোটার ডাটাবেস — উদ্যোক্তা নেটওয়ার্ক" },
      { property: "og:description", content: "ভোটার তালিকা PDF আপলোড, অনুসন্ধান ও এক্সপোর্ট।" },
      { property: "og:url", content: "https://uddoktanetwork.com/voters" },
    ],
    links: [{ rel: "canonical", href: "https://uddoktanetwork.com/voters" }],
  }),
  component: () => <AccountGuard allow="udyokta"><VotersPage /></AccountGuard>,
});

const PAGE_SIZE = 15;

function VotersPage() {
  const { q: initialQ } = Route.useSearch();
  const voters = useVoterStore((s) => s.voters);
  const uploads = useVoterStore((s) => s.uploads);
  const [query, setQuery] = usePersistentState<string>("voters.query", initialQ ?? "");
  const [advName, setAdvName] = usePersistentState<string>("voters.advName", "");
  const [advFather, setAdvFather] = usePersistentState<string>("voters.advFather", "");
  const [advMother, setAdvMother] = usePersistentState<string>("voters.advMother", "");
  const [advDob, setAdvDob] = usePersistentState<string>("voters.advDob", "");
  const [advNid, setAdvNid] = usePersistentState<string>("voters.advNid", "");
  const [advAddress, setAdvAddress] = usePersistentState<string>("voters.advAddress", "");
  const [showAdv, setShowAdv] = usePersistentState<boolean>("voters.showAdv", false);
  const [areaFilter, setAreaFilter] = usePersistentState<string>("voters.areaFilter", "all");
  const [fileFilter, setFileFilter] = usePersistentState<string | null>("voters.fileFilter", null);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Voter | null>(null);

  const [dragOver, setDragOver] = useState(false);
  const [jobs, setJobs] = useState<Job[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const [showTextImport, setShowTextImport] = useState(false);

  const processFile = useCallback(async (file: File) => {
    const lower = file.name.toLowerCase();
    const isPdf = lower.endsWith(".pdf");
    const isExcel = lower.endsWith(".xlsx") || lower.endsWith(".xls") || lower.endsWith(".csv");
    if (!isPdf && !isExcel) return;
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setJobs((prev) => [{ id, name: file.name, progress: 5, stage: "uploading" }, ...prev]);
    let p = 5;
    const interval = setInterval(() => {
      p = Math.min(90, p + 3 + Math.random() * 5);
      setJobs((prev) =>
        prev.map((j) =>
          j.id === id && j.stage !== "done" && j.stage !== "error" && j.stage !== "ocr"
            ? { ...j, progress: p, stage: p > 25 ? "extracting" : "uploading" }
            : j,
        ),
      );
    }, 180);
    try {
      let res: { added: number; usedOcr?: boolean };
      if (isExcel) {
        res = await ingestExcel(file, ({ stage, processed, total }) => {
          clearInterval(interval);
          setJobs((prev) =>
            prev.map((j) => {
              if (j.id !== id) return j;
              if (stage === "parse") return { ...j, progress: 15, stage: "extracting" };
              if (stage === "insert") {
                const pct = total > 0 ? 20 + Math.round((processed / total) * 75) : 25;
                return { ...j, progress: pct, stage: "extracting" };
              }
              return j;
            }),
          );
        });
      } else {
        const settings = settingsStore.get();
        res = await ingestPdf(file, {
          ocrEnabled: settings.ocrEnabled,
          ocrAlwaysOn: settings.ocrAlwaysOn,
          ocrLang: settings.ocrLang,
          lowConfidenceThreshold: settings.lowConfidenceThreshold,
          onProgress: ({ stage, page, pages }) => {
            if (stage === "ocr") {
              clearInterval(interval);
              setJobs((prev) =>
                prev.map((j) =>
                  j.id === id
                    ? {
                        ...j,
                        stage: "ocr",
                        ocrPage: page,
                        ocrTotal: pages,
                        progress: Math.round((page / pages) * 100),
                      }
                    : j,
                ),
              );
            }
          },
        });
      }
      clearInterval(interval);
      setJobs((prev) =>
        prev.map((j) =>
          j.id === id
            ? { ...j, progress: 100, stage: "done", voterCount: res.added, usedOcr: res.usedOcr }
            : j,
        ),
      );
    } catch (err: unknown) {
      clearInterval(interval);
      const msg = err instanceof Error ? err.message : "ফাইল পার্স করা যায়নি";
      setJobs((prev) =>
        prev.map((j) => (j.id === id ? { ...j, progress: 100, stage: "error", error: msg } : j)),
      );
    }
  }, []);

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    Array.from(e.dataTransfer.files).forEach(processFile);
  };

  const areas = useMemo(() => Array.from(new Set(voters.map((v) => v.area))).sort(), [voters]);

  const { debounced: debouncedQuery, pending: queryPending } = useDebouncedValue(query, 250);
  const { debounced: dName } = useDebouncedValue(advName, 250);
  const { debounced: dFather } = useDebouncedValue(advFather, 250);
  const { debounced: dMother } = useDebouncedValue(advMother, 250);
  const { debounced: dDob } = useDebouncedValue(advDob, 250);
  const { debounced: dNid } = useDebouncedValue(advNid, 250);
  const { debounced: dAddress } = useDebouncedValue(advAddress, 250);

  const filtered = useMemo(() => {
    const hasAdv = !!(dName || dFather || dMother || dDob || dNid || dAddress);
    const q = debouncedQuery.trim().toLowerCase();
    const qRaw = debouncedQuery.trim();
    return voters
      .map((v) => {
        if (fileFilter && v.sourceFile !== fileFilter) return null;
        if (areaFilter !== "all" && v.area !== areaFilter) return null;
        let score = 0;
        if (hasAdv) {
          if (dName) {
            const s = Math.max(scoreName(dName, v.name), scoreName(dName, v.nameBn));
            if (s === 0) return null;
            score += s;
          }
          if (dFather) {
            const s = Math.max(
              scoreName(dFather, v.fatherHusbandName),
              scoreName(dFather, v.fatherHusbandNameBn)
            );
            if (s === 0) return null;
            score += s;
          }
          if (dMother) {
            const s = Math.max(scoreName(dMother, v.motherName), scoreName(dMother, v.motherNameBn));
            if (s === 0) return null;
            score += s;
          }
          if (dDob) {
            const s = scoreDob(dDob, v.dateOfBirth);
            if (s === 0) return null;
            score += s;
          }
          if (dNid) {
            const nq = normalizeText(dNid).replace(/\D/g, "");
            const nc = normalizeText(v.nid).replace(/\D/g, "");
            if (!nc.includes(nq)) return null;
            score += 40;
          }
          if (dAddress) {
            const s = Math.max(scoreField(dAddress, v.address), scoreField(dAddress, v.addressBn));
            if (s === 0) return null;
            score += s;
          }
        }
        if (qRaw) {
          const nameScore = Math.max(
            scoreName(qRaw, v.name),
            scoreName(qRaw, v.nameBn)
          );
          const fatherScore = Math.max(
            scoreField(qRaw, v.fatherHusbandName),
            scoreField(qRaw, v.fatherHusbandNameBn)
          );
          const motherScore = Math.max(
            scoreField(qRaw, v.motherName ?? ""),
            scoreField(qRaw, v.motherNameBn ?? "")
          );
          const addressScore = Math.max(
            scoreField(qRaw, v.address),
            scoreField(qRaw, v.addressBn)
          );
          const nq = normalizeText(qRaw);
          const nqDigits = nq.replace(/\D/g, "");
          const ncNid = normalizeText(v.nid).replace(/\D/g, "");
          const idHit =
            (nqDigits && ncNid.includes(nqDigits)) ||
            normalizeText(v.area).includes(nq) ||
            normalizeText(v.dateOfBirth).includes(nq)
              ? 30
              : 0;
          const total = nameScore + fatherScore + motherScore + addressScore + idHit;
          if (total === 0) return null;
          score += total;
        }
        return { v, score };
      })
      .filter((x): x is { v: Voter; score: number } => !!x)
      .sort((a, b) => b.score - a.score)
      .map((x) => x.v);
  }, [voters, debouncedQuery, areaFilter, fileFilter, dName, dFather, dMother, dDob, dNid, dAddress]);

  const showSkeleton = queryPending && query.trim().length > 0;


  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const resetPage = () => setPage(1);

  const [showPicker, setShowPicker] = useState(false);

  const exportColumns: (PickerColumn & { width?: string; render?: (v: Voter) => string })[] = [
    { key: "serial", label: "ক্রমিক", width: "6%" },
    { key: "name", label: "নাম", width: "18%" },
    { key: "nid", label: "NID", width: "14%" },
    { key: "fatherHusbandName", label: "পিতা/স্বামী", width: "16%" },
    { key: "motherName", label: "মাতা", width: "14%" },
    { key: "dateOfBirth", label: "জন্ম তারিখ", width: "10%" },
    { key: "gender", label: "লিঙ্গ", width: "6%" },
    { key: "address", label: "ঠিকানা", width: "16%" },
    { key: "area", label: "এলাকা", width: "10%" },
    { key: "sourceFile", label: "সোর্স ফাইল", width: "12%" },
  ];

  const doExport = async (keys: string[], format: "pdf" | "excel") => {
    const cols = exportColumns.filter((c) => keys.includes(c.key));
    if (format === "excel") {
      const XLSX = await import("xlsx");
      const rows = filtered.map((v) => {
        const row: Record<string, unknown> = {};
        cols.forEach((c) => { row[c.label] = (v as unknown as Record<string, unknown>)[c.key] ?? ""; });
        return row;
      });
      const header = buildOrgExcelHeaderRows("ভোটার তালিকা");
      const ws = XLSX.utils.aoa_to_sheet(header);
      XLSX.utils.sheet_add_json(ws, rows, { origin: `A${header.length + 1}`, skipHeader: false });
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Voters");
      XLSX.writeFile(wb, datedFileName("ভোটার_তালিকা", "xlsx"));
    } else {
      exportListPdf({
        title: "ভোটার তালিকা",
        subtitle: `মোট ${filtered.length.toLocaleString("bn-BD")} জন`,
        orientation: "landscape",
        columns: cols,
        rows: filtered,
      });
    }
    setShowPicker(false);
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <div>
        <Link
          to="/"
          className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-primary"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> হোম
        </Link>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">ভোটার ডাটাবেস — উদ্যোক্তা নেটওয়ার্ক</h1>
            <p className="text-sm text-muted-foreground">
              {filtered.length.toLocaleString("bn-BD")} / {voters.length.toLocaleString("bn-BD")} জন ভোটার
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setShowPicker(true)}
              disabled={filtered.length === 0}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-card transition-all hover:opacity-90 disabled:opacity-50"
            >
              <Download className="h-4 w-4" /> এক্সপোর্ট (কলাম সিলেক্ট)
            </button>
          </div>
        </div>
      </div>

      {showPicker && (
        <ColumnPickerModal
          title="ভোটার তালিকা এক্সপোর্ট"
          columns={exportColumns.map((c) => ({ key: c.key, label: c.label }))}
          onClose={() => setShowPicker(false)}
          onConfirm={doExport}
        />
      )}

      {/* PDF Upload zone */}
      <section
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        onClick={() => inputRef.current?.click()}
        className={`relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-5 text-center transition-all sm:p-8 ${
          dragOver
            ? "scale-[1.005] border-primary bg-primary/10"
            : "border-primary/40 bg-primary/5 hover:border-primary hover:bg-primary/10"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf,.xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
          multiple
          className="hidden"
          onChange={(e) => Array.from(e.target.files ?? []).forEach(processFile)}
        />
        <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-full bg-primary/15 text-primary sm:h-12 sm:w-12">
          <Upload className="h-5 w-5 sm:h-6 sm:w-6" />
        </div>
        <h3 className="text-sm font-bold sm:text-base">PDF বা Excel টেনে আনুন বা ক্লিক করুন</h3>
        <p className="mt-0.5 text-xs text-muted-foreground">.pdf · .xlsx · .xls · .csv</p>
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); setShowTextImport(true); }}
          className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-semibold hover:bg-muted/50"
        >
          <Sparkles className="h-3.5 w-3.5" /> টেক্সট থেকে যোগ
        </button>
      </section>
      <TextImportDialog kind="voter" open={showTextImport} onClose={() => setShowTextImport(false)} />

      {jobs.length > 0 && (
        <section className="space-y-2">
          {jobs.map((j) => (
            <div key={j.id} className="rounded-xl border border-border bg-card p-3 shadow-card">
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                    j.stage === "done"
                      ? "bg-success/10 text-success"
                      : j.stage === "error"
                      ? "bg-destructive/10 text-destructive"
                      : "bg-primary/10 text-primary"
                  }`}
                >
                  {j.stage === "done" ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : j.stage === "error" ? (
                    <AlertCircle className="h-4 w-4" />
                  ) : (
                    <FileText className="h-4 w-4" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{j.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {j.stage === "uploading" && "ফাইল পড়া হচ্ছে…"}
                    {j.stage === "extracting" && (
                      <span className="text-primary">ভোটার তথ্য বের করা হচ্ছে…</span>
                    )}
                    {j.stage === "ocr" && (
                      <span className="text-primary">
                        OCR চলছে… পেজ {j.ocrPage}/{j.ocrTotal}
                      </span>
                    )}
                    {j.stage === "done" && (
                      <span className="text-success">
                        {j.voterCount} জন ভোটার পাওয়া গেছে{j.usedOcr ? " (OCR)" : ""}
                      </span>
                    )}
                    {j.stage === "error" && <span className="text-destructive">{j.error}</span>}
                  </p>
                </div>
                <button
                  onClick={() => setJobs((prev) => prev.filter((x) => x.id !== j.id))}
                  className="rounded-md p-1.5 text-muted-foreground hover:bg-accent"
                  aria-label="বন্ধ করুন"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
                <div
                  className={`h-full rounded-full transition-all ${
                    j.stage === "done"
                      ? "bg-success"
                      : j.stage === "error"
                      ? "bg-destructive/70"
                      : j.stage === "extracting"
                      ? "shimmer"
                      : "bg-primary"
                  }`}
                  style={{ width: `${j.progress}%` }}
                />
              </div>
            </div>
          ))}
        </section>
      )}

      <UploadSections
        kind="pdf"
        uploads={uploads.map((u) => ({
          id: u.id,
          fileName: u.fileName,
          uploadedAt: u.uploadedAt,
          count: u.voterCount,
          badge: u.area,
        }))}
        selectedFile={fileFilter}
        onSelect={(f) => {
          setFileFilter(f);
          setPage(1);
        }}
        onRemove={(id) => voterStore.removeUpload(id)}
        totalLabel={`${voters.length.toLocaleString("bn-BD")} জন ভোটার`}
        itemLabel="ভোটার"
      />

      {voters.length > 0 && (
        <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3 shadow-card sm:p-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  resetPage();
                }}
                placeholder="নাম, NID, ঠিকানা দিয়ে খুঁজুন…"
                className="h-10 w-full rounded-lg border border-input bg-background pl-9 pr-9 text-sm outline-none transition-all focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
              {showSkeleton && (
                <span className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
              )}
            </div>
            <div className="relative">
              <Filter className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <select
                value={areaFilter}
                onChange={(e) => {
                  setAreaFilter(e.target.value);
                  resetPage();
                }}
                className="h-10 w-full rounded-lg border border-input bg-background pl-9 pr-8 text-sm outline-none transition-all focus:border-primary focus:ring-2 focus:ring-primary/20 sm:w-auto"
              >
                <option value="all">সব এলাকা</option>
                {areas.map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => setShowAdv((v) => !v)}
              className="inline-flex h-10 items-center gap-1 rounded-lg border border-input bg-background px-3 text-sm font-medium hover:bg-accent"
            >
              <SlidersHorizontal className="h-4 w-4" />
              {showAdv ? "অ্যাডভান্স লুকান" : "অ্যাডভান্স সার্চ"}
            </button>
            {(advName || advFather || advMother || advDob || advNid || advAddress) && (
              <button
                type="button"
                onClick={() => {
                  setAdvName(""); setAdvFather(""); setAdvMother("");
                  setAdvDob(""); setAdvNid(""); setAdvAddress("");
                  resetPage();
                }}
                className="inline-flex h-10 items-center gap-1 rounded-lg px-3 text-sm hover:bg-accent"
              >
                <X className="h-4 w-4" /> পরিষ্কার
              </button>
            )}
          </div>
          {showAdv && (
            <div className="grid grid-cols-1 gap-2 border-t pt-3 sm:grid-cols-2 lg:grid-cols-3">
              <input value={advName} onChange={(e) => { setAdvName(e.target.value); resetPage(); }} placeholder="নাম (ফাজি ম্যাচ)" className="h-9 rounded-md border border-input bg-background px-3 text-sm" />
              <input value={advFather} onChange={(e) => { setAdvFather(e.target.value); resetPage(); }} placeholder="পিতা/স্বামীর নাম" className="h-9 rounded-md border border-input bg-background px-3 text-sm" />
              <input value={advMother} onChange={(e) => { setAdvMother(e.target.value); resetPage(); }} placeholder="মাতার নাম" className="h-9 rounded-md border border-input bg-background px-3 text-sm" />
              <input value={advDob} onChange={(e) => { setAdvDob(e.target.value); resetPage(); }} placeholder="জন্ম তারিখ (YYYY বা YYYY-MM-DD)" className="h-9 rounded-md border border-input bg-background px-3 text-sm" />
              <input value={advNid} onChange={(e) => { setAdvNid(e.target.value); resetPage(); }} placeholder="NID নম্বর" className="h-9 rounded-md border border-input bg-background px-3 text-sm" />
              <input value={advAddress} onChange={(e) => { setAdvAddress(e.target.value); resetPage(); }} placeholder="ঠিকানা" className="h-9 rounded-md border border-input bg-background px-3 text-sm" />
            </div>
          )}
        </div>
      )}

      {voters.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-muted/20 p-6 text-center text-sm text-muted-foreground">
          এখনো কোনো ভোটার নেই। উপরের জোনে একটি PDF আপলোড করুন।
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
          {/* Mobile cards */}
          <div className="divide-y divide-border md:hidden">
            {showSkeleton ? (
              <SearchSkeletonCards rows={6} />
            ) : pageItems.length === 0 ? (
              <div className="p-8 text-center text-sm text-muted-foreground">
                কোনো ভোটার পাওয়া যায়নি।
              </div>
            ) : (
              pageItems.map((v) => (
                <button
                  key={v.id}
                  onClick={() => setSelected(v)}
                  className="flex w-full items-start gap-3 p-3 text-left transition-colors hover:bg-accent/40 animate-fade-in"
                >
                  <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 font-mono text-[11px] font-semibold text-primary">
                    {v.serial}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-foreground">{v.name}</p>
                    {v.nameBn !== v.name && (
                      <p className="truncate text-xs text-muted-foreground">{v.nameBn}</p>
                    )}
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
                      <span className="font-mono">{v.nid}</span>
                      {v.dateOfBirth && (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3" /> {v.dateOfBirth}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">
                      <MapPin className="h-2.5 w-2.5" /> {v.area}
                    </div>
                  </div>
                  <span
                    role="button"
                    tabIndex={0}
                    onClick={(e) => { e.stopPropagation(); printVoter(v); }}
                    onKeyDown={(e) => { if (e.key === "Enter") { e.stopPropagation(); printVoter(v); } }}
                    className="mt-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-input bg-background text-muted-foreground hover:border-primary hover:text-primary"
                    aria-label="প্রিন্ট"
                  >
                    <Printer className="h-4 w-4" />
                  </span>
                  <ChevronRight className="mt-2 h-4 w-4 shrink-0 text-muted-foreground" />
                </button>
              ))
            )}
          </div>

          {/* Desktop table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-primary/5 text-left">
                  <th className="px-4 py-3 font-semibold text-primary">#</th>
                  <th className="px-4 py-3 font-semibold text-primary">নাম</th>
                  <th className="px-4 py-3 font-semibold text-primary">NID</th>
                  <th className="px-4 py-3 font-semibold text-primary">পিতা / স্বামী</th>
                  <th className="px-4 py-3 font-semibold text-primary">জন্ম তারিখ</th>
                  <th className="px-4 py-3 font-semibold text-primary">ঠিকানা</th>
                  <th className="px-4 py-3 font-semibold text-primary">এলাকা</th>
                  <th className="px-4 py-3 font-semibold text-primary text-right">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody>
                {showSkeleton ? (
                  <SearchSkeletonRows rows={8} cols={7} />
                ) : pageItems.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-12 text-center text-muted-foreground">
                      কোনো ভোটার পাওয়া যায়নি।
                    </td>
                  </tr>
                ) : null}
                {!showSkeleton && pageItems.map((v, idx) => (
                  <tr
                    key={v.id}
                    className={`border-b border-border/50 transition-colors hover:bg-accent/30 ${
                      idx % 2 === 0 ? "bg-background/40" : ""
                    }`}
                  >
                    <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{v.serial}</td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => setSelected(v)}
                        className="text-left font-medium text-primary hover:underline"
                      >
                        {v.name}
                        {v.nameBn !== v.name && (
                          <div className="text-xs font-normal text-muted-foreground">{v.nameBn}</div>
                        )}
                      </button>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">{v.nid}</td>
                    <td className="px-4 py-3 text-muted-foreground">{v.fatherHusbandName}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                        <Calendar className="h-3.5 w-3.5" /> {v.dateOfBirth || "—"}
                      </span>
                    </td>
                    <td className="max-w-xs truncate px-4 py-3 text-muted-foreground">{v.address}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
                        <MapPin className="h-3 w-3" /> {v.area}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => printVoter(v)}
                        className="inline-flex h-8 items-center gap-1 rounded-md border border-input bg-background px-2 text-xs font-medium hover:border-primary hover:text-primary"
                        title="প্রিন্ট"
                      >
                        <Printer className="h-3.5 w-3.5" /> প্রিন্ট
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {filtered.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-muted/20 px-3 py-2.5 text-xs sm:px-4 sm:py-3 sm:text-sm">
              <div className="text-muted-foreground">
                পেজ {currentPage} / {totalPages} · {(currentPage - 1) * PAGE_SIZE + 1}–
                {Math.min(currentPage * PAGE_SIZE, filtered.length)} / {filtered.length.toLocaleString("bn-BD")}
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="inline-flex h-8 items-center gap-1 rounded-md border border-input bg-background px-2 hover:bg-accent disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  const start = Math.max(1, Math.min(currentPage - 2, totalPages - 4));
                  const n = start + i;
                  if (n > totalPages) return null;
                  return (
                    <button
                      key={n}
                      onClick={() => setPage(n)}
                      className={`h-8 min-w-8 rounded-md px-2 text-xs font-medium ${
                        n === currentPage
                          ? "bg-primary text-primary-foreground"
                          : "border border-input bg-background hover:bg-accent"
                      }`}
                    >
                      {n}
                    </button>
                  );
                })}
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  className="inline-flex h-8 items-center gap-1 rounded-md border border-input bg-background px-2 hover:bg-accent disabled:opacity-40"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {uploads.length > 0 && (
        <section className="rounded-xl border border-border bg-card p-4 shadow-card sm:p-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-semibold">আপলোড লিস্ট — উদ্যোক্তা নেটওয়ার্ক</h2>
            <button
              onClick={() => {
                if (confirm("সব ভোটার ডাটা মুছবেন?")) voterStore.clearAll();
              }}
              className="text-xs font-medium text-destructive hover:underline"
            >
              সব মুছুন
            </button>
          </div>
          <div className="divide-y divide-border">
            {uploads.map((u) => (
              <div key={u.id} className="flex items-center gap-3 py-2.5 text-sm">
                <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1 truncate">{u.fileName}</span>
                <span className="hidden text-xs text-muted-foreground sm:inline">{u.area}</span>
                <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
                  {u.voterCount}
                </span>
                <button
                  onClick={() => voterStore.removeUpload(u.id)}
                  className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-destructive"
                  aria-label="মুছুন"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {selected && <VoterDetailModal voter={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}

function VoterDetailModal({ voter, onClose }: { voter: Voter; onClose: () => void }) {
  const { user } = useAuth();
  const [addingCustomer, setAddingCustomer] = useState(false);

  const addAsCustomer = async () => {
    if (!user) return toast.error("লগইন প্রয়োজন");
    if (addingCustomer) return;
    setAddingCustomer(true);
    try {
      // Check duplicate by NID or phone for this user
      if (voter.nid) {
        const { data: existing } = await supabase
          .from("customers")
          .select("id,name")
          .eq("user_id", user.id)
          .eq("nid", voter.nid)
          .maybeSingle();
        if (existing) {
          toast.info(`ইতিমধ্যে গ্রাহক হিসেবে আছেন: ${(existing as any).name}`);
          return;
        }
      }
      const { error } = await supabase.from("customers").insert({
        user_id: user.id,
        name: voter.name || voter.nameBn || "অজ্ঞাত",
        nid: voter.nid || null,
        phone: null,
        notes: `ভোটার তালিকা থেকে যোগ — এলাকা: ${voter.area || "—"}, সিরিয়াল: ${voter.serial || "—"}`,
      });
      if (error) throw error;
      toast.success("গ্রাহক হিসেবে যোগ হয়েছে");
    } catch (e: any) {
      toast.error(e?.message || "যোগ করা যায়নি");
    } finally {
      setAddingCustomer(false);
    }
  };

  return (
    <div
      className="vv-fixed vv-overlay-center vv-modal-pad z-50 bg-black/60"
      onClick={onClose}
    >
      <div
        className="max-h-[calc(var(--visual-viewport-height)-2rem)] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border bg-card shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="relative p-5 text-white sm:p-6"
          style={{ background: "linear-gradient(135deg, #2da55a 0%, #1a7a3f 100%)" }}
        >
          <button
            onClick={onClose}
            className="absolute right-3 top-3 rounded-md p-1.5 text-white/80 hover:bg-white/15"
            aria-label="বন্ধ করুন"
          >
            <X className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-white/20 backdrop-blur sm:h-16 sm:w-16">
              <User className="h-7 w-7 sm:h-8 sm:w-8" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-xl font-bold sm:text-2xl">{voter.name}</h2>
              {voter.nameBn !== voter.name && (
                <p className="truncate text-base opacity-90 sm:text-lg">{voter.nameBn}</p>
              )}
              <div className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-xs">
                <MapPin className="h-3 w-3" /> {voter.area}
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 sm:p-6">
          <DetailRow icon={<IdCard className="h-4 w-4" />} label="NID নম্বর" value={voter.nid} mono />
          <DetailRow icon={<Calendar className="h-4 w-4" />} label="জন্ম তারিখ" value={voter.dateOfBirth || "—"} />
          <DetailRow icon={<User className="h-4 w-4" />} label="লিঙ্গ" value={voter.gender} />
          <DetailRow icon={<Briefcase className="h-4 w-4" />} label="পেশা" value={voter.occupation} />
          <DetailRow icon={<Users className="h-4 w-4" />} label="পিতা / স্বামী" value={voter.fatherHusbandName} />
          <DetailRow icon={<Users className="h-4 w-4" />} label="মাতা" value={voter.motherName} />
          <div className="sm:col-span-2">
            <DetailRow icon={<MapPin className="h-4 w-4" />} label="ঠিকানা" value={voter.address} />
          </div>
          <div className="sm:col-span-2">
            <DetailRow
              icon={<FileText className="h-4 w-4" />}
              label="সোর্স ফাইল"
              value={voter.sourceFile}
              mono
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-border bg-muted/20 px-4 py-3 sm:px-6">
          <span className="text-xs text-muted-foreground">সিরিয়াল #{voter.serial}</span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => printVoter(voter)}
              className="inline-flex items-center gap-1.5 rounded-md border border-input bg-background px-3 py-1.5 text-sm font-medium hover:border-primary hover:text-primary"
            >
              <Printer className="h-4 w-4" /> রিসিট প্রিন্ট
            </button>
            <button
              onClick={addAsCustomer}
              disabled={addingCustomer}
              className="inline-flex items-center gap-1.5 rounded-md border border-success/40 bg-success/10 px-3 py-1.5 text-sm font-medium text-success hover:bg-success/20 disabled:opacity-50"
            >
              <UserPlus className="h-4 w-4" /> {addingCustomer ? "যোগ হচ্ছে…" : "গ্রাহক হিসেবে যোগ করুন"}
            </button>
            <button
              onClick={() => previewVoterCertificate(voter as any)}
              className="inline-flex items-center gap-1.5 rounded-md border border-primary/40 bg-primary/10 px-3 py-1.5 text-sm font-medium text-primary hover:bg-primary/20"
            >
              <Printer className="h-4 w-4" /> সরকারি প্রত্যয়ন সনদ
            </button>
            <button
              onClick={onClose}
              className="rounded-md bg-primary px-4 py-1.5 text-sm font-medium text-primary-foreground hover:opacity-90"
            >
              বন্ধ করুন
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function DetailRow({
  icon,
  label,
  value,
  mono,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {icon} {label}
      </div>
      <div className={`whitespace-pre-line break-words text-sm ${mono ? "font-mono" : ""}`}>{value}</div>
    </div>
  );
}
