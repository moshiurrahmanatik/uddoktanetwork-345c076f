import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useMemo, useRef, useState } from "react";
import { usePersistentState } from "@/hooks/use-persistent-state";
import {
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  X,
  Search,
  Filter,
  Download,
  ChevronLeft,
  ChevronRight,
  Calendar,
  User,
  Users,
  IdCard,
  MapPin,
  Hash,
  ArrowLeft,
  Printer,
  Sparkles,
} from "lucide-react";
import { TextImportDialog } from "@/components/TextImportDialog";
import { printBirthRecord } from "@/lib/print-record";
import { ingestBirthExcel, useBirthStore, birthStore, type BirthRecord } from "@/lib/birth-store";
import { UploadSections } from "@/components/UploadSections";
import { AccountGuard } from "@/components/AccountGuard";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { SearchSkeletonRows, SearchSkeletonCards } from "@/components/SearchSkeleton";
import { scoreName, scoreField, scoreDob, normalizeText } from "@/lib/fuzzy-match";
// xlsx is loaded dynamically inside doExport when format === "excel".
import { buildOrgExcelHeaderRows, datedFileName } from "@/lib/org-store";
import { exportListPdf } from "@/lib/list-pdf";
import { ColumnPickerModal, type PickerColumn } from "@/components/ColumnPickerModal";

export const Route = createFileRoute("/birth")({
  head: () => ({
    meta: [
      { title: "জন্ম নিবন্ধন সার্চ — উদ্যোক্তা নেটওয়ার্ক" },
      { name: "description", content: "Excel ফাইল আপলোড করে জন্ম নিবন্ধন সনদের তথ্য অনুসন্ধান, ফিল্টার ও এক্সপোর্ট করুন।" },
      { property: "og:title", content: "জন্ম নিবন্ধন সার্চ — উদ্যোক্তা নেটওয়ার্ক" },
      { property: "og:description", content: "Excel আপলোড করে জন্ম নিবন্ধন তথ্য অনুসন্ধান, ফিল্টার ও এক্সপোর্ট।" },
      { property: "og:url", content: "https://uddoktanetwork.com/birth" },
    ],
    links: [{ rel: "canonical", href: "https://uddoktanetwork.com/birth" }],
  }),
  component: () => <AccountGuard allow="udyokta"><BirthPage /></AccountGuard>,
});

type Job = {
  id: string;
  name: string;
  progress: number;
  stage: "uploading" | "extracting" | "done" | "error";
  recordCount?: number;
  error?: string;
};

const PAGE_SIZE = 15;

function BirthPage() {
  const records = useBirthStore((s) => s.records);
  const uploads = useBirthStore((s) => s.uploads);

  const [dragOver, setDragOver] = useState(false);
  const [jobs, setJobs] = useState<Job[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const [showTextImport, setShowTextImport] = useState(false);

  const [query, setQuery] = usePersistentState<string>("birth.query", "");
  const [advName, setAdvName] = usePersistentState<string>("birth.advName", "");
  const [advFather, setAdvFather] = usePersistentState<string>("birth.advFather", "");
  const [advMother, setAdvMother] = usePersistentState<string>("birth.advMother", "");
  const [advDob, setAdvDob] = usePersistentState<string>("birth.advDob", "");
  const [advAddress, setAdvAddress] = usePersistentState<string>("birth.advAddress", "");
  const [advBrn, setAdvBrn] = usePersistentState<string>("birth.advBrn", "");
  const [showAdvanced, setShowAdvanced] = usePersistentState<boolean>("birth.showAdvanced", false);
  const [wardFilter, setWardFilter] = usePersistentState<string>("birth.wardFilter", "all");
  const [genderFilter, setGenderFilter] = usePersistentState<string>("birth.genderFilter", "all");
  const [fileFilter, setFileFilter] = usePersistentState<string | null>("birth.fileFilter", null);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<BirthRecord | null>(null);

  const wards = useMemo(
    () => Array.from(new Set(records.map((r) => r.ward).filter(Boolean))).sort(),
    [records],
  );

  const hasAdvanced = !!(advName || advFather || advMother || advDob || advAddress || advBrn);

  // Debounce all search inputs together so heavy fuzzy scoring runs after typing settles
  const { debounced: dQuery, pending: p1 } = useDebouncedValue(query, 280);
  const { debounced: dAdvName, pending: p2 } = useDebouncedValue(advName, 280);
  const { debounced: dAdvFather, pending: p3 } = useDebouncedValue(advFather, 280);
  const { debounced: dAdvMother, pending: p4 } = useDebouncedValue(advMother, 280);
  const { debounced: dAdvDob, pending: p5 } = useDebouncedValue(advDob, 280);
  const { debounced: dAdvAddress, pending: p6 } = useDebouncedValue(advAddress, 280);
  const { debounced: dAdvBrn, pending: p7 } = useDebouncedValue(advBrn, 280);
  const searchPending = p1 || p2 || p3 || p4 || p5 || p6 || p7;

  type Scored = { r: BirthRecord; score: number; tier: "exact" | "partial" | "none" };

  const dHasAdvanced = !!(dAdvName || dAdvFather || dAdvMother || dAdvDob || dAdvAddress || dAdvBrn);

  const scored = useMemo<Scored[]>(() => {
    const q = dQuery.trim();
    return records
      .filter((r) => {
        if (fileFilter && r.sourceFile !== fileFilter) return false;
        if (wardFilter !== "all" && r.ward !== wardFilter) return false;
        if (genderFilter !== "all" && r.gender !== genderFilter) return false;
        return true;
      })
      .map<Scored | null>((r) => {
        let score = 0;
        const tiers: number[] = []; // 2=exact-ish, 1=partial
        const classify = (s: number, max: number) => (s >= max * 0.85 ? 2 : 1);
        if (dHasAdvanced) {
          if (dAdvName) {
            const s = scoreName(dAdvName, r.name);
            if (s === 0) return null;
            score += s; tiers.push(classify(s, 100));
          }
          if (dAdvFather) {
            const s = scoreName(dAdvFather, r.fatherName);
            if (s === 0) return null;
            score += s; tiers.push(classify(s, 100));
          }
          if (dAdvMother) {
            const s = scoreName(dAdvMother, r.motherName);
            if (s === 0) return null;
            score += s; tiers.push(classify(s, 100));
          }
          if (dAdvDob) {
            const s = scoreDob(dAdvDob, r.dateOfBirth);
            if (s === 0) return null;
            score += s; tiers.push(s >= 50 ? 2 : 1);
          }
          if (dAdvAddress) {
            const s = scoreField(dAdvAddress, r.address);
            if (s === 0) return null;
            score += s; tiers.push(s >= 60 ? 2 : 1);
          }
          if (dAdvBrn) {
            const nq = normalizeText(dAdvBrn).replace(/\D/g, "");
            const nc = normalizeText(r.brn).replace(/\D/g, "");
            if (!nc.includes(nq)) return null;
            score += 40; tiers.push(nc === nq ? 2 : 1);
          }
        }
        if (q) {
          const nameScore = scoreName(q, r.name);
          const otherHit =
            scoreField(q, r.fatherName) +
            scoreField(q, r.motherName) +
            scoreField(q, r.address);
          const brnHit = normalizeText(r.brn).includes(normalizeText(q)) ? 30 : 0;
          const total = nameScore + otherHit + brnHit;
          if (total === 0) return null;
          score += total;
          tiers.push(nameScore >= 85 || brnHit > 0 ? 2 : 1);
        }
        let tier: Scored["tier"] = "none";
        if (tiers.length > 0) tier = tiers.every((t) => t === 2) ? "exact" : "partial";
        return { r, score, tier };
      })
      .filter((x): x is Scored => x !== null)
      .sort((a, b) => b.score - a.score);
  }, [records, dQuery, wardFilter, genderFilter, fileFilter, dAdvName, dAdvFather, dAdvMother, dAdvDob, dAdvAddress, dAdvBrn, dHasAdvanced]);

  const filtered = useMemo(() => scored.map((x) => x.r), [scored]);
  const tierById = useMemo(() => {
    const m = new Map<string, "exact" | "partial" | "none">();
    for (const s of scored) m.set(s.r.id, s.tier);
    return m;
  }, [scored]);
  const isSearching = hasAdvanced || !!query.trim();
  const showSkeleton = searchPending && isSearching;


  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const processFile = useCallback(async (file: File) => {
    const lower = file.name.toLowerCase();
    if (!lower.endsWith(".xlsx") && !lower.endsWith(".xls")) return;
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setJobs((prev) => [{ id, name: file.name, progress: 5, stage: "uploading" }, ...prev]);

    try {
      const res = await ingestBirthExcel(file, ({ stage, processed, total }) => {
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
      setJobs((prev) =>
        prev.map((j) =>
          j.id === id ? { ...j, progress: 100, stage: "done", recordCount: res.added } : j,
        ),
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Excel পার্স করা যায়নি";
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

  const [showPicker, setShowPicker] = useState(false);

  const exportColumns: (PickerColumn & { width?: string })[] = [
    { key: "serial", label: "ক্রমিক", width: "5%" },
    { key: "brn", label: "জন্ম নিবন্ধন নং", width: "14%" },
    { key: "name", label: "নাম", width: "16%" },
    { key: "fatherName", label: "পিতা", width: "14%" },
    { key: "motherName", label: "মাতা", width: "14%" },
    { key: "dateOfBirth", label: "জন্ম তারিখ", width: "10%" },
    { key: "gender", label: "লিঙ্গ", width: "6%" },
    { key: "ward", label: "ওয়ার্ড", width: "7%" },
    { key: "address", label: "ঠিকানা", width: "14%" },
    { key: "registrationDate", label: "নিবন্ধন তারিখ", width: "12%" },
    { key: "certificateDate", label: "সনদ তারিখ", width: "12%" },
    { key: "sourceFile", label: "সোর্স ফাইল", width: "12%" },
  ];

  const doExport = async (keys: string[], format: "pdf" | "excel") => {
    const cols = exportColumns.filter((c) => keys.includes(c.key));
    if (format === "excel") {
      const XLSX = await import("xlsx");
      const rows = filtered.map((r) => {
        const row: Record<string, unknown> = {};
        cols.forEach((c) => { row[c.label] = (r as unknown as Record<string, unknown>)[c.key] ?? ""; });
        return row;
      });
      const header = buildOrgExcelHeaderRows("জন্ম নিবন্ধন তালিকা");
      const ws = XLSX.utils.aoa_to_sheet(header);
      XLSX.utils.sheet_add_json(ws, rows, { origin: `A${header.length + 1}`, skipHeader: false });
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "BirthRecords");
      XLSX.writeFile(wb, datedFileName("জন্ম_নিবন্ধন_তালিকা", "xlsx"));
    } else {
      exportListPdf({
        title: "জন্ম নিবন্ধন তালিকা",
        subtitle: `মোট ${filtered.length.toLocaleString("bn-BD")} জন`,
        orientation: "landscape",
        columns: cols,
        rows: filtered,
      });
    }
    setShowPicker(false);
  };

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/"
          className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-primary"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> হোম
        </Link>
        <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">জন্ম নিবন্ধন সার্চ</h1>
        <p className="text-sm text-muted-foreground">
          Excel ফাইল আপলোড করুন এবং নাম, জন্ম নিবন্ধন নম্বর, পিতা/মাতার নাম দিয়ে খুঁজুন।
        </p>
      </div>

      {/* Upload zone */}
      <section
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        onClick={() => inputRef.current?.click()}
        className={`relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition-all sm:p-10 ${
          dragOver
            ? "scale-[1.005] border-primary bg-primary/10"
            : "border-primary/40 bg-primary/5 hover:border-primary hover:bg-primary/10"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          multiple
          className="hidden"
          onChange={(e) => Array.from(e.target.files ?? []).forEach(processFile)}
        />
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-primary/15 text-primary sm:h-14 sm:w-14">
          <FileSpreadsheet className="h-6 w-6 sm:h-7 sm:w-7" />
        </div>
        <h3 className="text-base font-bold sm:text-lg">Excel ফাইল টেনে আনুন বা ক্লিক করুন</h3>
        <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
          .xlsx / .xls সমর্থিত — নিবন্ধন বহির ফরম্যাট স্বয়ংক্রিয় ভাবে সনাক্ত হবে
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); inputRef.current?.click(); }}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-card transition-all hover:opacity-90"
          >
            <Upload className="h-4 w-4" /> ফাইল নির্বাচন করুন
          </button>
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); setShowTextImport(true); }}
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-background px-4 py-2 text-sm font-semibold hover:bg-muted/50"
          >
            <Sparkles className="h-4 w-4" /> টেক্সট থেকে যোগ
          </button>
        </div>
      </section>
      <TextImportDialog kind="birth" open={showTextImport} onClose={() => setShowTextImport(false)} />

      {/* Jobs */}
      {jobs.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-semibold">প্রসেসিং কিউ</h2>
          {jobs.map((j) => (
            <div key={j.id} className="rounded-xl border border-border bg-card p-3 shadow-card sm:p-4">
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                    j.stage === "done"
                      ? "bg-success/10 text-success"
                      : j.stage === "error"
                      ? "bg-destructive/10 text-destructive"
                      : "bg-primary/10 text-primary"
                  }`}
                >
                  {j.stage === "done" ? (
                    <CheckCircle2 className="h-5 w-5" />
                  ) : j.stage === "error" ? (
                    <AlertCircle className="h-5 w-5" />
                  ) : (
                    <FileSpreadsheet className="h-5 w-5" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{j.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {j.stage === "uploading" && "ফাইল পড়া হচ্ছে…"}
                    {j.stage === "extracting" && (
                      <span className="text-primary">তথ্য বের করা হচ্ছে…</span>
                    )}
                    {j.stage === "done" && (
                      <span className="text-success">{j.recordCount} টি রেকর্ড পাওয়া গেছে</span>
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
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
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

      {/* Stats */}
      {records.length > 0 && (
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Stat label="মোট রেকর্ড" value={records.length.toLocaleString("bn-BD")} />
          <Stat label="ওয়ার্ড সংখ্যা" value={wards.length.toLocaleString("bn-BD")} />
          <Stat label="আপলোডকৃত ফাইল" value={uploads.length.toLocaleString("bn-BD")} />
        </section>
      )}

      {/* Saved files — clickable sections */}
      <UploadSections
        kind="excel"
        uploads={uploads.map((u) => ({
          id: u.id,
          fileName: u.fileName,
          uploadedAt: u.uploadedAt,
          count: u.recordCount,
        }))}
        selectedFile={fileFilter}
        onSelect={(f) => {
          setFileFilter(f);
          setPage(1);
        }}
        onRemove={(id) => birthStore.removeUpload(id)}
        totalLabel={`${records.length.toLocaleString("bn-BD")} টি রেকর্ড`}
        itemLabel="রেকর্ড"
      />

      {records.length > 0 && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground">
              {filtered.length.toLocaleString("bn-BD")} / {records.length.toLocaleString("bn-BD")} টি রেকর্ড
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setShowPicker(true)}
                disabled={filtered.length === 0}
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-3.5 py-2 text-sm font-semibold text-primary-foreground shadow-card transition-all hover:opacity-90 disabled:opacity-50"
              >
                <Download className="h-4 w-4" /> এক্সপোর্ট (কলাম সিলেক্ট)
              </button>
            </div>
          </div>

          {showPicker && (
            <ColumnPickerModal
              title="জন্ম নিবন্ধন এক্সপোর্ট"
              columns={exportColumns.map((c) => ({ key: c.key, label: c.label }))}
              onClose={() => setShowPicker(false)}
              onConfirm={doExport}
            />
          )}

          <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3 shadow-card sm:flex-row sm:p-4">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="নাম, BRN, পিতা/মাতার নাম দিয়ে খুঁজুন…"
                className="h-10 w-full rounded-lg border border-input bg-background pl-9 pr-9 text-sm outline-none transition-all focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
              {showSkeleton && (
                <span className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
              )}
            </div>
            <div className="relative">
              <Filter className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <select
                value={wardFilter}
                onChange={(e) => {
                  setWardFilter(e.target.value);
                  setPage(1);
                }}
                className="h-10 w-full rounded-lg border border-input bg-background pl-9 pr-8 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 sm:w-auto"
              >
                <option value="all">সব ওয়ার্ড</option>
                {wards.map((w) => (
                  <option key={w} value={w}>
                    ওয়ার্ড {w}
                  </option>
                ))}
              </select>
            </div>
            <select
              value={genderFilter}
              onChange={(e) => {
                setGenderFilter(e.target.value);
                setPage(1);
              }}
              className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 sm:w-auto"
            >
              <option value="all">সব লিঙ্গ</option>
              <option value="MALE">পুরুষ</option>
              <option value="FEMALE">মহিলা</option>
              <option value="OTHER">অন্যান্য</option>
            </select>
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className={`inline-flex h-10 items-center justify-center gap-2 rounded-lg border px-3 text-sm font-medium transition-colors sm:w-auto ${
                showAdvanced || hasAdvanced
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-input bg-background hover:bg-accent"
              }`}
            >
              <Filter className="h-4 w-4" />
              অ্যাডভান্সড সার্চ
              {hasAdvanced && <span className="ml-1 rounded-full bg-primary px-1.5 text-[10px] font-bold text-primary-foreground">●</span>}
            </button>
          </div>

          {showAdvanced && (
            <div className="rounded-xl border border-border bg-card p-3 shadow-card sm:p-4">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-sm font-semibold">একাধিক ফিল্ড দিয়ে খুঁজুন (আংশিক মিলেও দেখাবে)</p>
                {hasAdvanced && (
                  <button
                    onClick={() => {
                      setAdvName(""); setAdvFather(""); setAdvMother("");
                      setAdvDob(""); setAdvAddress(""); setAdvBrn("");
                      setPage(1);
                    }}
                    className="text-xs font-medium text-destructive hover:underline"
                  >
                    সাফ করুন
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                <AdvField label="নাম" value={advName} onChange={(v) => { setAdvName(v); setPage(1); }} placeholder="যেমন: রহিম" />
                <AdvField label="পিতার নাম" value={advFather} onChange={(v) => { setAdvFather(v); setPage(1); }} placeholder="পিতার নাম" />
                <AdvField label="মাতার নাম" value={advMother} onChange={(v) => { setAdvMother(v); setPage(1); }} placeholder="মাতার নাম" />
                <AdvField label="জন্ম তারিখ" value={advDob} onChange={(v) => { setAdvDob(v); setPage(1); }} placeholder="YYYY-MM-DD বা অংশ" />
                <AdvField label="ঠিকানা" value={advAddress} onChange={(v) => { setAdvAddress(v); setPage(1); }} placeholder="গ্রাম/ওয়ার্ড" />
                <AdvField label="জন্ম নিবন্ধন নম্বর" value={advBrn} onChange={(v) => { setAdvBrn(v); setPage(1); }} placeholder="BRN বা অংশ" />
              </div>
              <p className="mt-3 text-[11px] text-muted-foreground">
                একাধিক ফিল্ড দিলে সবকটির আংশিক মিল আছে এমন রেকর্ড দেখানো হবে। মোঃ / মোসাম্মৎ / মিয়া / আহম্মদ / ইসলাম ইত্যাদি উপাধি স্বয়ংক্রিয়ভাবে উপেক্ষা করা হয়।
              </p>
            </div>
          )}


          <div className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
            {/* Mobile cards */}
            <div className="divide-y divide-border md:hidden">
              {showSkeleton ? (
                <SearchSkeletonCards rows={6} />
              ) : pageItems.length === 0 ? (
                <div className="p-8 text-center text-sm text-muted-foreground">
                  কোনো রেকর্ড পাওয়া যায়নি।
                </div>
              ) : (
                pageItems.map((r) => {
                  const tier = isSearching ? tierById.get(r.id) : "none";
                  const cardCls =
                    tier === "exact"
                      ? "border-l-4 border-success bg-success/10 hover:bg-success/15"
                      : tier === "partial"
                      ? "border-l-4 border-warning bg-warning/10 hover:bg-warning/15"
                      : "hover:bg-accent/40";
                  return (
                  <button
                    key={r.id}
                    onClick={() => setSelected(r)}
                    className={`flex w-full items-start gap-3 p-3 text-left transition-colors animate-fade-in ${cardCls}`}
                  >
                    <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 font-mono text-[11px] font-semibold text-primary">
                      {r.serial}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{r.name || "—"}</p>
                      <p className="mt-0.5 truncate text-[11px] font-mono text-muted-foreground">{r.brn}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
                        {r.dateOfBirth && (
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3 w-3" /> {r.dateOfBirth}
                          </span>
                        )}
                        {r.ward && (
                          <span className="inline-flex items-center gap-1">
                            <Hash className="h-3 w-3" /> ওয়ার্ড {r.ward}
                          </span>
                        )}
                        {tier === "exact" && (
                          <span className="rounded-full bg-success/20 px-1.5 py-0.5 text-[10px] font-semibold text-success">হুবহু মিল</span>
                        )}
                        {tier === "partial" && (
                          <span className="rounded-full bg-warning/20 px-1.5 py-0.5 text-[10px] font-semibold text-warning">আংশিক মিল</span>
                        )}
                      </div>
                    </div>
                    <span
                      role="button"
                      tabIndex={0}
                      onClick={(e) => { e.stopPropagation(); printBirthRecord(r); }}
                      onKeyDown={(e) => { if (e.key === "Enter") { e.stopPropagation(); printBirthRecord(r); } }}
                      className="mt-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-input bg-background text-muted-foreground hover:border-primary hover:text-primary"
                      aria-label="প্রিন্ট"
                      title="প্রিন্ট"
                    >
                      <Printer className="h-4 w-4" />
                    </span>
                    <ChevronRight className="mt-2 h-4 w-4 shrink-0 text-muted-foreground" />
                  </button>
                  );
                })
              )}
            </div>

            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-primary/5 text-left">
                    <th className="px-4 py-3 font-semibold text-primary">#</th>
                    <th className="px-4 py-3 font-semibold text-primary">নাম</th>
                    <th className="px-4 py-3 font-semibold text-primary">BRN</th>
                    <th className="px-4 py-3 font-semibold text-primary">পিতা</th>
                    <th className="px-4 py-3 font-semibold text-primary">মাতা</th>
                    <th className="px-4 py-3 font-semibold text-primary">জন্ম তারিখ</th>
                    <th className="px-4 py-3 font-semibold text-primary">ওয়ার্ড</th>
                    <th className="px-4 py-3 font-semibold text-primary text-right">অ্যাকশন</th>
                  </tr>
                </thead>
                <tbody>
                  {showSkeleton ? (
                    <SearchSkeletonRows rows={8} cols={7} />
                  ) : pageItems.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-12 text-center text-muted-foreground">
                        কোনো রেকর্ড পাওয়া যায়নি।
                      </td>
                    </tr>
                  ) : null}
                  {!showSkeleton && pageItems.map((r, idx) => {
                    const tier = isSearching ? tierById.get(r.id) : "none";
                    const rowCls =
                      tier === "exact"
                        ? "bg-success/10 hover:bg-success/15 border-l-4 border-success"
                        : tier === "partial"
                        ? "bg-warning/10 hover:bg-warning/15 border-l-4 border-warning"
                        : `hover:bg-accent/30 ${idx % 2 === 0 ? "bg-background/40" : ""}`;
                    return (
                    <tr
                      key={r.id}
                      className={`border-b border-border/50 ${rowCls}`}
                    >
                      <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                        {r.serial}
                        {tier === "exact" && (
                          <span className="ml-1 rounded-full bg-success/20 px-1.5 py-0.5 text-[10px] font-semibold text-success">হুবহু</span>
                        )}
                        {tier === "partial" && (
                          <span className="ml-1 rounded-full bg-warning/20 px-1.5 py-0.5 text-[10px] font-semibold text-warning">আংশিক</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => setSelected(r)}
                          className="text-left font-medium text-primary hover:underline"
                        >
                          {r.name || "—"}
                        </button>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">{r.brn}</td>
                      <td className="px-4 py-3 text-muted-foreground">{r.fatherName || "—"}</td>
                      <td className="px-4 py-3 text-muted-foreground">{r.motherName || "—"}</td>
                      <td className="px-4 py-3 text-muted-foreground">{r.dateOfBirth || "—"}</td>
                      <td className="px-4 py-3">
                        {r.ward && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
                            <Hash className="h-3 w-3" /> {r.ward}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => printBirthRecord(r)}
                          className="inline-flex h-8 items-center gap-1 rounded-md border border-input bg-background px-2 text-xs font-medium hover:border-primary hover:text-primary"
                          title="প্রিন্ট"
                        >
                          <Printer className="h-3.5 w-3.5" /> প্রিন্ট
                        </button>
                      </td>
                    </tr>
                    );
                  })}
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
        </>
      )}

      {/* Save-all-button (kept tiny) */}
      {uploads.length > 0 && (
        <div className="flex justify-end">
          <button
            onClick={() => {
              if (confirm("সব জন্ম নিবন্ধন ডাটা মুছবেন?")) birthStore.clearAll();
            }}
            className="text-xs font-medium text-destructive hover:underline"
          >
            সব ডাটা মুছুন
          </button>
        </div>
      )}

      {selected && <BirthDetailModal record={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4 shadow-card">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-bold text-primary">{value}</p>
    </div>
  );
}

function AdvField({
  label, value, onChange, placeholder,
}: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
      />
    </label>
  );
}

function BirthDetailModal({ record, onClose }: { record: BirthRecord; onClose: () => void }) {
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
              <h2 className="truncate text-xl font-bold sm:text-2xl">{record.name || "—"}</h2>
              <p className="truncate text-sm font-mono opacity-90">{record.brn}</p>
              {record.ward && (
                <div className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-xs">
                  <Hash className="h-3 w-3" /> ওয়ার্ড {record.ward}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 sm:p-6">
          <DetailRow icon={<IdCard className="h-4 w-4" />} label="জন্ম নিবন্ধন নম্বর" value={record.brn} mono />
          <DetailRow icon={<Calendar className="h-4 w-4" />} label="জন্ম তারিখ" value={record.dateOfBirth || "—"} />
          <DetailRow icon={<User className="h-4 w-4" />} label="লিঙ্গ" value={record.gender || "—"} />
          <DetailRow icon={<Hash className="h-4 w-4" />} label="ওয়ার্ড নং" value={record.ward || "—"} />
          <DetailRow icon={<Users className="h-4 w-4" />} label="পিতার নাম" value={record.fatherName || "—"} />
          <DetailRow icon={<Users className="h-4 w-4" />} label="মাতার নাম" value={record.motherName || "—"} />
          <div className="sm:col-span-2">
            <DetailRow icon={<MapPin className="h-4 w-4" />} label="ঠিকানা" value={record.address || "—"} />
          </div>
          <DetailRow icon={<Calendar className="h-4 w-4" />} label="নিবন্ধন তারিখ" value={record.registrationDate || "—"} />
          <DetailRow icon={<Calendar className="h-4 w-4" />} label="সনদ প্রদান তারিখ" value={record.certificateDate || "—"} />
          <div className="sm:col-span-2">
            <DetailRow
              icon={<FileSpreadsheet className="h-4 w-4" />}
              label="সোর্স ফাইল"
              value={`${record.sourceFile} · ${record.sheetName}`}
              mono
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-border bg-muted/20 px-4 py-3 sm:px-6">
          <span className="text-xs text-muted-foreground">সিরিয়াল #{record.serial}</span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => printBirthRecord(record)}
              className="inline-flex items-center gap-1.5 rounded-md border border-input bg-background px-3 py-1.5 text-sm font-medium hover:border-primary hover:text-primary"
            >
              <Printer className="h-4 w-4" /> প্রিন্ট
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
