import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { usePersistentState } from "@/hooks/use-persistent-state";
import { Receipt, Upload, Plus, Search, Trash2, Pencil, X, Save, FileSpreadsheet, AlertCircle, SlidersHorizontal, Sparkles, CheckCircle2, FileText, Printer, Download, CheckSquare, Square, Loader2, FileDown } from "lucide-react";
import { printTaxReceipt, type PaperWidth } from "@/lib/tax-receipt";
import { exportTaxExcel, exportTaxPdf } from "@/lib/tax-export";
import { TaxExportPreview } from "@/components/TaxExportPreview";
import { TextImportDialog } from "@/components/TextImportDialog";
import { extractTextFromPdf } from "@/lib/voter-store";

import { supabase } from "@/integrations/supabase/client";
import { scoreName, scoreField, normalizeText, tokenize, editDistance, stripHonorifics } from "@/lib/fuzzy-match";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { RequireAuth } from "@/components/RequireAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { confirm as confirmDlg } from "@/components/ConfirmDialog";
import {
  ingestTaxExcel,
  listTaxRecords,
  listTaxUploads,
  listTaxWardSummary,
  deleteTaxUpload,
  addTaxRecord,
  addTaxRecordsManual,
  updateTaxRecord,
  deleteTaxRecord,
  payYear,
  type TaxRecord,
  type TaxUploadRecord,
  type TaxWardSummary,
} from "@/lib/tax-store";
import { UploadSections } from "@/components/UploadSections";
import { MapPin, Check } from "lucide-react";

export const Route = createFileRoute("/tax")({
  head: () => ({
    meta: [
      { title: "ট্যাক্স/কর তথ্য — উদ্যোক্তা নেটওয়ার্ক" },
      { name: "description", content: "ইউনিয়ন কর/ট্যাক্স Excel আপলোড, ম্যানুয়াল এন্ট্রি, বকেয়া ও পরিশোধ ট্র্যাকিং।" },
      { property: "og:title", content: "ট্যাক্স/কর তথ্য — উদ্যোক্তা নেটওয়ার্ক" },
      { property: "og:description", content: "ইউনিয়ন কর Excel আপলোড, বকেয়া ও পরিশোধ ট্র্যাকিং।" },
      { property: "og:url", content: "https://uddoktanetwork.com/tax" },
    ],
    links: [{ rel: "canonical", href: "https://uddoktanetwork.com/tax" }],
  }),
  component: () => <RequireAuth><TaxPage /></RequireAuth>,
});

const empty = {
  holding_no: "",
  taxpayer_name: "",
  father_name: "",
  address: "",
  ward: "",
  mobile: "",
  nid: "",
  total_tax: "",
  paid_amount: "",
  due_amount: "",
  year: "",
  notes: "",
  yearly_dues: {} as Record<string, string>,
  yearly_paid: {} as Record<string, string>,
};

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";

function toBnDigits(value: string) {
  return value.replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

function normalizeWardValue(value: string | null | undefined) {
  const normalized = normalizeText(value ?? "")
    .replace(/(?:ward|ওয়ার্ড)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const digits = normalized.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
  return digits || normalized;
}

function formatWardLabel(value: string | null | undefined) {
  const raw = (value ?? "").trim();
  const key = normalizeWardValue(raw);
  if (!key) return raw;
  if (/^\d+$/.test(key)) return `ওয়ার্ড ${toBnDigits(key)}`;
  return raw || key;
}

// ---------- Highlight helpers (match হাইলাইট) ----------
function buildQueryTokens(...queries: string[]): string[] {
  const set = new Set<string>();
  for (const q of queries) {
    if (!q) continue;
    for (const t of stripHonorifics(tokenize(q))) {
      if (t.length >= 2) set.add(t);
    }
  }
  return [...set];
}

function normWord(w: string): string {
  return normalizeText(w).replace(/[ঃ:.]/g, "");
}

function Highlight({ text, tokens }: { text: string | null | undefined; tokens: string[] }) {
  const value = (text ?? "").toString();
  if (!value) return <>—</>;
  if (!tokens.length) return <>{value}</>;
  const parts = value.split(/(\s+)/);
  return (
    <>
      {parts.map((part, i) => {
        if (!part) return null;
        if (/^\s+$/.test(part)) return <span key={i}>{part}</span>;
        const np = normWord(part);
        if (!np) return <span key={i}>{part}</span>;
        let hit: "exact" | "partial" | null = null;
        for (const t of tokens) {
          if (np === t) { hit = "exact"; break; }
          if (np.includes(t) || t.includes(np)) { if (!hit) hit = "partial"; continue; }
          const tol = Math.max(t.length, np.length) >= 6 ? 2 : 1;
          if (editDistance(np, t, tol) <= tol) { if (!hit) hit = "partial"; }
        }
        if (hit === "exact")
          return <mark key={i} className="rounded bg-emerald-500/30 px-0.5 font-bold text-emerald-900 dark:text-emerald-200">{part}</mark>;
        if (hit === "partial")
          return <mark key={i} className="rounded bg-amber-500/25 px-0.5 font-semibold text-amber-900 dark:text-amber-200">{part}</mark>;
        return <span key={i}>{part}</span>;
      })}
    </>
  );
}

function HighlightDigits({ text, query }: { text: string | null | undefined; query: string }) {
  const value = (text ?? "").toString();
  if (!value) return <>—</>;
  const qd = normalizeText(query).replace(/\D/g, "");
  if (!qd) return <>{value}</>;
  const vd = normalizeText(value).replace(/\D/g, "");
  if (!vd.includes(qd)) return <>{value}</>;
  const exact = vd === qd;
  const cls = exact
    ? "rounded bg-emerald-500/30 px-0.5 font-bold text-emerald-900 dark:text-emerald-200"
    : "rounded bg-amber-500/25 px-0.5 font-semibold text-amber-900 dark:text-amber-200";
  return <mark className={cls}>{value}</mark>;
}

function TaxPage() {
  const [records, setRecords] = useState<TaxRecord[]>([]);
  const [uploads, setUploads] = useState<TaxUploadRecord[]>([]);
  const [wardSummary, setWardSummary] = useState<TaxWardSummary[]>([]);
  const [fileFilter, setFileFilter] = usePersistentState<string | null>("tax.fileFilter", null);
  const [loading, setLoading] = useState(true);
  const [loadingRecords, setLoadingRecords] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ name: string; pct: number; processed: number; total: number; done: boolean; error?: string; stage?: string } | null>(null);
  const [showTextImport, setShowTextImport] = useState(false);
  const [q, setQ] = usePersistentState<string>("tax.q", "");
  const [advName, setAdvName] = usePersistentState<string>("tax.advName", "");
  const [advFather, setAdvFather] = usePersistentState<string>("tax.advFather", "");
  const [advAddress, setAdvAddress] = usePersistentState<string>("tax.advAddress", "");
  const [advHolding, setAdvHolding] = usePersistentState<string>("tax.advHolding", "");
  const [advMobile, setAdvMobile] = usePersistentState<string>("tax.advMobile", "");
  const [showAdv, setShowAdv] = usePersistentState<boolean>("tax.showAdv", false);
  const [wardFilter, setWardFilter] = usePersistentState<string>("tax.wardFilter", "");
  const [showOnlyDue, setShowOnlyDue] = usePersistentState<boolean>("tax.showOnlyDue", false);
  const [form, setForm] = useState(empty);
  const [editId, setEditId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const pdfRef = useRef<HTMLInputElement>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [paperWidth, setPaperWidth] = useState<PaperWidth>(() => {
    if (typeof window === "undefined") return "a5";
    return (localStorage.getItem("tax.paperWidth") as PaperWidth) || "a5";
  });
  const [showYearlyDues, setShowYearlyDues] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    return localStorage.getItem("tax.showYearlyDues") !== "0";
  });
  useEffect(() => { try { localStorage.setItem("tax.paperWidth", paperWidth); } catch {} }, [paperWidth]);
  useEffect(() => { try { localStorage.setItem("tax.showYearlyDues", showYearlyDues ? "1" : "0"); } catch {} }, [showYearlyDues]);
  const [annualYear, setAnnualYear] = usePersistentState<string>("tax.annualYear", "");
  const [previewOpen, setPreviewOpen] = useState(false);

  const toggleSelected = (id: string) => setSelected((s) => {
    const n = new Set(s);
    if (n.has(id)) n.delete(id); else n.add(id);
    return n;
  });
  const printOne = (r: TaxRecord, mode: "print" | "download") =>
    printTaxReceipt(r, { paperWidth, showYearlyDues, mode, annualYear });
  const printSelected = (mode: "print" | "download") => {
    const list = records.filter((r) => selected.has(r.id));
    if (list.length === 0) return toast.error("কোনো রেকর্ড নির্বাচন করা হয়নি");
    printTaxReceipt(list, { paperWidth, showYearlyDues, mode, annualYear });
  };

  // Fast initial load: only ward summary + uploads list (no full record set).
  const reloadSummary = async () => {
    setLoading(true);
    try {
      const [ws, ups] = await Promise.all([listTaxWardSummary(), listTaxUploads()]);
      setWardSummary(ws);
      setUploads(ups);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  // Records load: only when a ward is selected OR user explicitly opens "all"
  const reloadReqIdRef = useRef(0);
  const reloadRecords = async (ward: string | null) => {
    const reqId = ++reloadReqIdRef.current;
    setLoadingRecords(true);
    try {
      const recs = await listTaxRecords({ ward });
      // Ignore stale responses if a newer request started
      if (reqId !== reloadReqIdRef.current) return;
      setRecords(recs);
    } catch (e) {
      if (reqId === reloadReqIdRef.current) toast.error((e as Error).message);
    } finally {
      if (reqId === reloadReqIdRef.current) setLoadingRecords(false);
    }
  };

  const reload = async () => {
    await reloadSummary();
    if (wardFilter !== "" || wardSummary.length === 0) {
      await reloadRecords(wardFilter || null);
    } else {
      setRecords([]);
    }
  };

  useEffect(() => {
    reloadSummary();
  }, []);

  // Whenever the ward selection changes, clear stale state immediately for snappy UX.
  useEffect(() => {
    setRecords([]);
    setSelected(new Set());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wardFilter]);

  const { debounced: dQ, pending: pQ } = useDebouncedValue(q, 300);
  const { debounced: dName, pending: pName } = useDebouncedValue(advName, 300);
  const { debounced: dFather, pending: pFather } = useDebouncedValue(advFather, 300);
  const { debounced: dAddress, pending: pAddress } = useDebouncedValue(advAddress, 300);
  const { debounced: dHolding, pending: pHolding } = useDebouncedValue(advHolding, 300);
  const { debounced: dMobile, pending: pMobile } = useDebouncedValue(advMobile, 300);
  const { debounced: dWard, pending: pWard } = useDebouncedValue(wardFilter, 250);
  const searchPending = pQ || pName || pFather || pAddress || pHolding || pMobile || pWard;

  // Debounced ward fetch — only the latest ward selection triggers a reload,
  // and reloadRecords ignores stale responses via reloadReqIdRef.
  useEffect(() => {
    if (dWard === "__all__") {
      reloadRecords(null);
    } else if (dWard) {
      reloadRecords(dWard);
    } else {
      // No ward selected — cancel any in-flight response and clear loading.
      reloadReqIdRef.current++;
      setLoadingRecords(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dWard]);


  type ScoredRecord = { r: TaxRecord; score: number; tier: "exact" | "partial" | "none" };

  const filteredState = useMemo(() => {
    const hasAdv = !!(dName || dFather || dAddress || dHolding || dMobile);
    const gq = dQ.trim();
    const hasSearch = hasAdv || !!gq;
    const scored = records
      .map<ScoredRecord | null>((r) => {
        if (fileFilter && r.source_file !== fileFilter) return null;
        if (wardFilter && wardFilter !== "__all__" && normalizeWardValue(r.ward) !== wardFilter) return null;
        if (showOnlyDue && (r.due_amount ?? 0) <= 0) return null;

        let score = 0;
        const tiers: number[] = [];
        const queryDigits = normalizeText(gq).replace(/\D/g, "");
        const eqText = (a: string, b: string) => normalizeText(a) === normalizeText(b) && normalizeText(a).length > 0;
        const eqDigits = (a: string, b: string) => {
          const da = normalizeText(a).replace(/\D/g, "");
          const db = normalizeText(b).replace(/\D/g, "");
          return da.length > 0 && da === db;
        };

        if (hasAdv) {
          if (dName) {
            const s = scoreName(dName, r.taxpayer_name ?? "");
            if (s === 0) return null;
            score += s;
            tiers.push(eqText(dName, r.taxpayer_name ?? "") ? 2 : 1);
          }
          if (dFather) {
            const s = scoreName(dFather, r.father_name ?? "");
            if (s === 0) return null;
            score += s;
            tiers.push(eqText(dFather, r.father_name ?? "") ? 2 : 1);
          }
          if (dAddress) {
            const s = Math.max(scoreField(dAddress, r.address ?? ""), scoreField(dAddress, formatWardLabel(r.ward)));
            if (s === 0) return null;
            score += s;
            tiers.push(eqText(dAddress, r.address ?? "") ? 2 : 1);
          }
          if (dHolding) {
            const nq = normalizeText(dHolding).replace(/\D/g, "");
            const nc = normalizeText(r.holding_no ?? "").replace(/\D/g, "");
            if (!nq || !nc || !nc.includes(nq)) return null;
            score += 40;
            tiers.push(nc === nq ? 2 : 1);
          }
          if (dMobile) {
            const nq = normalizeText(dMobile).replace(/\D/g, "");
            const mc = normalizeText(r.mobile ?? "").replace(/\D/g, "");
            const nidc = normalizeText(r.nid ?? "").replace(/\D/g, "");
            if (!nq || !(mc.includes(nq) || nidc.includes(nq))) return null;
            score += 30;
            tiers.push(mc === nq || nidc === nq ? 2 : 1);
          }
        }

        if (gq) {
          const nameScore = scoreName(gq, r.taxpayer_name ?? "");
          const fatherScore = Math.max(scoreField(gq, r.father_name ?? ""), scoreName(gq, r.father_name ?? ""));
          const addressScore = Math.max(scoreField(gq, r.address ?? ""), scoreField(gq, formatWardLabel(r.ward)));
          const wardScore = Math.max(scoreField(gq, formatWardLabel(r.ward)), scoreField(gq, r.ward ?? ""));
          const holdingDigits = normalizeText(r.holding_no ?? "").replace(/\D/g, "");
          const mobileDigits = normalizeText(r.mobile ?? "").replace(/\D/g, "");
          const nidDigits = normalizeText(r.nid ?? "").replace(/\D/g, "");
          const idHit =
            (queryDigits && [holdingDigits, mobileDigits, nidDigits].some((value) => value.includes(queryDigits))) ||
            normalizeText(r.holding_no ?? "").includes(normalizeText(gq)) ||
            normalizeText(r.mobile ?? "").includes(normalizeText(gq)) ||
            normalizeText(r.nid ?? "").includes(normalizeText(gq))
              ? 30
              : 0;
          // Require a meaningful signal from at least one field — not just a weak fuzzy bleed across many fields.
          const bestSignal = Math.max(nameScore, fatherScore, addressScore, wardScore, idHit);
          if (bestSignal < 12) return null;
          const total = nameScore + fatherScore + addressScore + wardScore + idHit;
          score += total;
          const isExact =
            eqText(gq, r.taxpayer_name ?? "") ||
            eqText(gq, r.father_name ?? "") ||
            eqText(gq, r.address ?? "") ||
            eqText(gq, formatWardLabel(r.ward)) ||
            eqText(gq, r.ward ?? "") ||
            (queryDigits.length > 0 &&
              (queryDigits === holdingDigits || queryDigits === mobileDigits || queryDigits === nidDigits)) ||
            eqDigits(gq, r.holding_no ?? "") ||
            eqDigits(gq, r.mobile ?? "") ||
            eqDigits(gq, r.nid ?? "");
          tiers.push(isExact ? 2 : 1);
        }

        let tier: ScoredRecord["tier"] = "none";
        if (tiers.length > 0) tier = tiers.every((t) => t === 2) ? "exact" : "partial";
        return { r, score, tier };
      })
      .filter((x): x is ScoredRecord => x !== null)
      .sort((a, b) => {
        const tierRank = (t: ScoredRecord["tier"]) => (t === "exact" ? 2 : t === "partial" ? 1 : 0);
        const d = tierRank(b.tier) - tierRank(a.tier);
        if (d !== 0) return d;
        return b.score - a.score;
      });

    const tierMap = new Map<string, "exact" | "partial">();
    scored.forEach((x) => {
      if (x.tier === "exact" || x.tier === "partial") tierMap.set(x.r.id, x.tier);
    });
    return {
      records: scored.map((x) => x.r),
      tierMap,
      hasSearch,
      hasBaseFilters: !!(fileFilter || wardFilter || showOnlyDue),
    };
  }, [records, dQ, dName, dFather, dAddress, dHolding, dMobile, wardFilter, showOnlyDue, fileFilter]);

  const filtered = filteredState.records;
  const tierMap = filteredState.tierMap;

  const nameTokens = useMemo(() => buildQueryTokens(dQ, dName), [dQ, dName]);
  const fatherTokens = useMemo(() => buildQueryTokens(dQ, dFather), [dQ, dFather]);
  const addressTokens = useMemo(() => buildQueryTokens(dQ, dAddress), [dQ, dAddress]);
  const holdingQuery = (dHolding || dQ || "").trim();


  const totals = useMemo(() => {
    const t = filtered.reduce(
      (acc, r) => {
        acc.total += Number(r.total_tax) || 0;
        acc.paid += Number(r.paid_amount) || 0;
        acc.due += Number(r.due_amount) || 0;
        return acc;
      },
      { total: 0, paid: 0, due: 0 }
    );
    return t;
  }, [filtered]);

  const wards = useMemo(
    () => wardSummary.map((w) => ({ value: w.key, label: w.label })),
    [wardSummary],
  );
  const totalAllRecords = useMemo(
    () => wardSummary.reduce((s, w) => s + w.count, 0),
    [wardSummary],
  );

  // Collect distinct fiscal-year columns across filtered set, sorted ascending
  const yearCols = useMemo(() => {
    const set = new Set<string>();
    filtered.forEach((r) => {
      Object.keys((r.yearly_dues ?? {}) as Record<string, number>).forEach((k) => set.add(k));
      Object.keys((r.yearly_paid ?? {}) as Record<string, number>).forEach((k) => set.add(k));
    });
    const bnDigit = "০১২৩৪৫৬৭৮৯";
    const sortKey = (s: string) => {
      let out = "";
      for (const ch of s) {
        const i = bnDigit.indexOf(ch);
        out += i >= 0 ? "0123456789"[i] : ch;
      }
      const m = out.match(/(\d{4})/);
      return m ? parseInt(m[1], 10) : 0;
    };
    return Array.from(set).sort((a, b) => sortKey(a) - sortKey(b));
  }, [filtered]);

  const onUpload = async (f: File) => {
    setBusy(true);
    setUploadProgress({ name: f.name, pct: 5, processed: 0, total: 0, done: false });
    try {
      const res = await ingestTaxExcel(f, (p) => {
        const pct = p.total > 0 ? Math.round((p.processed / p.total) * 100) : (p.stage === "parse" ? 15 : 5);
        setUploadProgress({ name: f.name, pct, processed: p.processed, total: p.total, done: p.stage === "done" });
      });
      setUploadProgress({ name: f.name, pct: 100, processed: res.count, total: res.count, done: true });
      toast.success(`${res.count.toLocaleString("bn-BD")} টি রেকর্ড আপলোড হয়েছে`);
      await reload();
    } catch (e) {
      setUploadProgress((u) => u ? { ...u, error: (e as Error).message } : null);
      toast.error("আপলোড ব্যর্থ: " + (e as Error).message);
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const onUploadPdf = async (f: File) => {
    setBusy(true);
    setUploadProgress({ name: f.name, pct: 3, processed: 0, total: 0, done: false, stage: "PDF থেকে টেক্সট এক্সট্র্যাক্ট হচ্ছে..." });
    try {
      const { text } = await extractTextFromPdf(f, {
        ocrEnabled: true,
        ocrLang: "ben+eng",
        onProgress: ({ stage, page, pages }) => {
          const base = stage === "ocr" ? 30 : 5;
          const span = stage === "ocr" ? 40 : 25;
          const pct = base + Math.round((page / Math.max(1, pages)) * span);
          setUploadProgress({
            name: f.name, pct, processed: page, total: pages, done: false,
            stage: stage === "ocr" ? `OCR (পৃষ্ঠা ${page}/${pages})` : `টেক্সট পড়া হচ্ছে (${page}/${pages})`,
          });
        },
      });
      if (!text || text.trim().length < 5) throw new Error("PDF থেকে টেক্সট পাওয়া যায়নি");

      setUploadProgress((u) => u ? { ...u, pct: 75, stage: "AI দিয়ে রেকর্ড বিশ্লেষণ হচ্ছে..." } : null);
      const { data, error } = await supabase.functions.invoke("text-to-records", {
        body: { kind: "tax", text },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      const list = (data?.records || []) as Array<Partial<TaxRecord>>;
      if (list.length === 0) throw new Error("AI কোনো রেকর্ড খুঁজে পায়নি");

      setUploadProgress((u) => u ? { ...u, pct: 90, processed: list.length, total: list.length, stage: "ডেটাবেসে সংরক্ষণ..." } : null);
      const res = await addTaxRecordsManual(list, f.name);
      setUploadProgress({ name: f.name, pct: 100, processed: res.count, total: res.count, done: true, stage: "সম্পন্ন" });
      toast.success(`${res.count.toLocaleString("bn-BD")} টি রেকর্ড AI-এর মাধ্যমে যোগ হয়েছে`);
      await reload();
    } catch (e) {
      setUploadProgress((u) => u ? { ...u, error: (e as Error).message } : null);
      toast.error("PDF প্রসেসিং ব্যর্থ: " + (e as Error).message);
    } finally {
      setBusy(false);
      if (pdfRef.current) pdfRef.current.value = "";
    }
  };

  const startEdit = (r: TaxRecord) => {
    setEditId(r.id);
    const ydStr: Record<string, string> = {};
    for (const [k, v] of Object.entries(r.yearly_dues ?? {})) ydStr[k] = String(v ?? "");
    const ypStr: Record<string, string> = {};
    for (const [k, v] of Object.entries(r.yearly_paid ?? {})) ypStr[k] = String(v ?? "");
    setForm({
      holding_no: r.holding_no ?? "",
      taxpayer_name: r.taxpayer_name ?? "",
      father_name: r.father_name ?? "",
      address: r.address ?? "",
      ward: r.ward ?? "",
      mobile: r.mobile ?? "",
      nid: r.nid ?? "",
      total_tax: String(r.total_tax ?? ""),
      paid_amount: String(r.paid_amount ?? ""),
      due_amount: String(r.due_amount ?? ""),
      year: r.year ?? "",
      notes: r.notes ?? "",
      yearly_dues: ydStr,
      yearly_paid: ypStr,
    });
    setShowForm(true);
  };

  // Quick "pay one year" — prompts for amount and writes to yearly_paid.
  const onQuickPay = async (r: TaxRecord, year: string) => {
    const dueForYear = Number((r.yearly_dues ?? {})[year]) || Number(r.total_tax) || 0;
    const paidForYear = Number((r.yearly_paid ?? {})[year]) || 0;
    const balance = Math.max(0, dueForYear - paidForYear);
    const raw = window.prompt(
      `${r.taxpayer_name || "করদাতা"} — অর্থবছর ${year}\nধার্য: ৳${dueForYear.toLocaleString("bn-BD")} | ইতিমধ্যে জমা: ৳${paidForYear.toLocaleString("bn-BD")}\nএবার কত টাকা জমা হবে?`,
      String(balance || ""),
    );
    if (raw == null) return;
    const amt = Number(String(raw).replace(/[^\d.\-]/g, ""));
    if (!Number.isFinite(amt) || amt <= 0) { toast.error("সঠিক পরিমাণ দিন"); return; }
    try {
      await payYear(r.id, year, amt);
      toast.success(`${year} — ৳${amt.toLocaleString("bn-BD")} জমা হয়েছে`);
      await reloadRecords(wardFilter || null);
      await reloadSummary();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.taxpayer_name && !form.holding_no) {
      toast.error("করদাতার নাম অথবা হোল্ডিং নং দিন");
      return;
    }
    setBusy(true);
    try {
      const toNumMap = (m: Record<string, string>): Record<string, number> => {
        const out: Record<string, number> = {};
        for (const [k, v] of Object.entries(m)) {
          const n = Number(v);
          if (Number.isFinite(n) && n > 0) out[k] = n;
        }
        return out;
      };
      const payload = {
        holding_no: form.holding_no || null,
        taxpayer_name: form.taxpayer_name || null,
        father_name: form.father_name || null,
        address: form.address || null,
        ward: form.ward || null,
        mobile: form.mobile || null,
        nid: form.nid || null,
        total_tax: Number(form.total_tax) || 0,
        paid_amount: Number(form.paid_amount) || 0,
        due_amount: form.due_amount ? Number(form.due_amount) : undefined,
        yearly_dues: toNumMap(form.yearly_dues),
        yearly_paid: toNumMap(form.yearly_paid),
        year: form.year || null,
        notes: form.notes || null,
      };
      if (editId) {
        await updateTaxRecord(editId, payload as never);
        toast.success("আপডেট হয়েছে");
      } else {
        await addTaxRecord(payload as never);
        toast.success("যোগ হয়েছে");
      }
      setForm(empty);
      setEditId(null);
      setShowForm(false);
      await reload();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const onDelete = async (id: string) => {
    if (!(await confirmDlg({ title: "রেকর্ডটি মুছে ফেলবেন?", destructive: true, confirmText: "মুছুন" }))) return;
    try {
      await deleteTaxRecord(id);
      toast.success("মোছা হয়েছে");
      await reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const fmt = (n: number) => "৳ " + (Number(n) || 0).toLocaleString("bn-BD");
  const fmtCompact = (n: number) => {
    const v = Number(n) || 0;
    if (v >= 100000) return "৳" + toBnDigits((v / 100000).toFixed(1)) + "লা";
    if (v >= 1000) return "৳" + toBnDigits((v / 1000).toFixed(1)) + "হা";
    return "৳" + toBnDigits(String(Math.round(v)));
  };

  return (
    <div className="container mx-auto max-w-7xl space-y-4 p-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Receipt className="h-6 w-6 text-primary" />
          <div>
            <h1 className="text-xl font-bold">ট্যাক্স / কর ব্যবস্থাপনা</h1>
            <p className="text-xs text-muted-foreground">Excel আপলোড বা ম্যানুয়াল এন্ট্রি — পরিশোধ ও বকেয়া ট্র্যাকিং</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            ref={fileRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={(e) => e.target.files?.[0] && onUpload(e.target.files[0])}
          />
          <input
            ref={pdfRef}
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={(e) => e.target.files?.[0] && onUploadPdf(e.target.files[0])}
          />
          <Button variant="outline" onClick={() => fileRef.current?.click()} disabled={busy}>
            <Upload className="h-4 w-4" /> Excel/CSV আপলোড
          </Button>
          <Button variant="outline" onClick={() => pdfRef.current?.click()} disabled={busy}>
            <FileText className="h-4 w-4" /> PDF (AI) আপলোড
          </Button>
          <Button variant="outline" onClick={() => setShowTextImport(true)}>
            <Sparkles className="h-4 w-4" /> টেক্সট থেকে যোগ
          </Button>
          <Button onClick={() => { setEditId(null); setForm(empty); setShowForm((v) => !v); }}>
            <Plus className="h-4 w-4" /> নতুন এন্ট্রি
          </Button>
        </div>
      </header>

      {uploadProgress && (
        <Card className="p-3">
          <div className="mb-2 flex items-center gap-2 text-sm">
            {uploadProgress.error ? <AlertCircle className="h-4 w-4 text-destructive" />
              : uploadProgress.done ? <CheckCircle2 className="h-4 w-4 text-success" />
              : <FileSpreadsheet className="h-4 w-4 text-primary" />}
            <span className="flex-1 truncate font-medium">{uploadProgress.name}</span>
            <span className="text-xs text-muted-foreground">
              {uploadProgress.error ? uploadProgress.error
                : uploadProgress.total > 0 ? `${uploadProgress.processed.toLocaleString("bn-BD")} / ${uploadProgress.total.toLocaleString("bn-BD")}`
                : "প্রস্তুত হচ্ছে..."}
            </span>
            <button onClick={() => setUploadProgress(null)} className="ml-2 rounded p-1 hover:bg-muted"><X className="h-3.5 w-3.5" /></button>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-muted">
            <div
              className={`h-full transition-all ${uploadProgress.error ? "bg-destructive" : uploadProgress.done ? "bg-success" : "bg-primary"}`}
              style={{ width: `${uploadProgress.pct}%` }}
            />
          </div>
          {uploadProgress.stage && !uploadProgress.error && (
            <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
              {!uploadProgress.done && <Sparkles className="h-3 w-3 animate-pulse text-primary" />}
              {uploadProgress.stage}
            </p>
          )}
        </Card>
      )}

      <TextImportDialog kind="tax" open={showTextImport} onClose={() => setShowTextImport(false)} onDone={() => reload()} />

      <UploadSections
        kind="excel"
        uploads={uploads.map((u) => ({
          id: u.id,
          fileName: u.fileName,
          uploadedAt: u.uploadedAt,
          count: u.recordCount,
        }))}
        selectedFile={fileFilter}
        onSelect={(f) => setFileFilter(f)}
        onRemove={async (id) => {
          try {
            await deleteTaxUpload(id);
            toast.success("ফাইল মুছে ফেলা হয়েছে");
            if (fileFilter && !uploads.find((u) => u.id === id && u.fileName !== fileFilter)) {
              const removed = uploads.find((u) => u.id === id);
              if (removed && removed.fileName === fileFilter) setFileFilter(null);
            }
            await reload();
          } catch (e) {
            toast.error((e as Error).message);
          }
        }}
        totalLabel={`${records.length.toLocaleString("bn-BD")} টি রেকর্ড`}
        itemLabel="রেকর্ড"
      />

      {wardSummary.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="inline-flex items-center gap-2 text-base font-semibold">
              <MapPin className="h-4 w-4 text-primary" /> ওয়ার্ড নির্বাচন
              <span className="text-xs font-normal text-muted-foreground">
                ({totalAllRecords.toLocaleString("bn-BD")} টি রেকর্ড)
              </span>
            </h2>
            {wardFilter && (
              <button
                onClick={() => setWardFilter("")}
                className="inline-flex items-center gap-1 rounded-full border border-input bg-background px-3 py-1 text-xs font-medium hover:bg-accent"
              >
                <X className="h-3 w-3" /> নির্বাচন বাতিল
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            <button
              onClick={() => setWardFilter("__all__")}
              className={`flex items-center gap-3 rounded-xl border p-3 text-left transition-all ${
                wardFilter === "__all__"
                  ? "border-primary bg-primary/10 shadow-card"
                  : "border-border bg-card hover:border-primary/60 hover:bg-accent/40"
              }`}
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
                <MapPin className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">সব ওয়ার্ড</p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {totalAllRecords.toLocaleString("bn-BD")} টি রেকর্ড
                </p>
              </div>
              {wardFilter === "__all__" && <Check className="h-4 w-4 text-primary" />}
            </button>
            {wardSummary.map((w) => {
              const active = wardFilter === w.key;
              return (
                <button
                  key={w.key}
                  onClick={() => setWardFilter(active ? "" : w.key)}
                  className={`flex items-center gap-3 rounded-xl border p-3 text-left transition-all ${
                    active
                      ? "border-primary bg-primary/10 shadow-card"
                      : "border-border bg-card hover:border-primary/60 hover:bg-accent/40"
                  }`}
                >
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                      active ? "bg-primary text-primary-foreground" : "bg-primary/10 text-primary"
                    }`}
                  >
                    <MapPin className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{w.label}</p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {w.count.toLocaleString("bn-BD")} টি · বকেয়া {fmtCompact(w.due)}
                    </p>
                  </div>
                  {active && <Check className="h-4 w-4 text-primary" />}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {!wardFilter && wardSummary.length > 0 && (
        <Card className="flex flex-col items-center gap-2 p-8 text-center">
          <MapPin className="h-10 w-10 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            উপরে একটি ওয়ার্ড সিলেক্ট করুন — তারপর সার্চ ও রেকর্ড দেখা যাবে। দ্রুত লোড করার জন্য একসাথে সব ওয়ার্ডের ডেটা আনা হয় না।
          </p>
        </Card>
      )}

      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Card className="border-blue-200 bg-gradient-to-br from-blue-50 to-blue-100/60 p-3 dark:from-blue-950/40 dark:to-blue-900/20">
            <p className="text-xs font-medium text-blue-700 dark:text-blue-300">মোট রেকর্ড</p>
            <p className="text-lg font-bold text-blue-900 dark:text-blue-100">{filtered.length.toLocaleString("bn-BD")}</p>
          </Card>
          <Card className="border-amber-200 bg-gradient-to-br from-amber-50 to-amber-100/60 p-3 dark:from-amber-950/40 dark:to-amber-900/20">
            <p className="text-xs font-medium text-amber-700 dark:text-amber-300">মোট ধার্য কর</p>
            <p className="text-lg font-bold text-amber-900 dark:text-amber-100">{fmt(totals.total)}</p>
          </Card>
          <Card className="border-emerald-200 bg-gradient-to-br from-emerald-50 to-emerald-100/60 p-3 dark:from-emerald-950/40 dark:to-emerald-900/20">
            <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">মোট আদায়</p>
            <p className="text-lg font-bold text-emerald-700 dark:text-emerald-300">{fmt(totals.paid)}</p>
          </Card>
          <Card className="border-rose-200 bg-gradient-to-br from-rose-50 to-rose-100/60 p-3 dark:from-rose-950/40 dark:to-rose-900/20">
            <p className="text-xs font-medium text-rose-700 dark:text-rose-300">মোট বকেয়া</p>
            <p className="text-lg font-bold text-rose-700 dark:text-rose-300">{fmt(totals.due)}</p>
          </Card>
        </div>
        {filtered.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-emerald-300/60 bg-gradient-to-r from-emerald-50/60 via-sky-50/60 to-amber-50/60 p-2.5 dark:from-emerald-950/20 dark:via-sky-950/20 dark:to-amber-950/20">
            <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">📊 বার্ষিক প্রতিবেদন:</span>
            <Button size="sm" className="h-8 gap-1"
              onClick={() => setPreviewOpen(true)}>
              <FileText className="h-3.5 w-3.5" /> প্রিভিউ ও এক্সপোর্ট
            </Button>
            <Button size="sm" variant="outline" className="h-8 gap-1 border-emerald-300 bg-white hover:bg-emerald-50"
              onClick={() => exportTaxExcel(filtered, { scopeLabel: wardFilter && wardFilter !== "__all__" ? formatWardLabel(wardFilter) : "সব ওয়ার্ড" })}>
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" /> Excel (দ্রুত)
            </Button>
            <Button size="sm" variant="outline" className="h-8 gap-1 border-rose-300 bg-white hover:bg-rose-50"
              onClick={() => exportTaxPdf(filtered, { scopeLabel: wardFilter && wardFilter !== "__all__" ? formatWardLabel(wardFilter) : "সব ওয়ার্ড" })}>
              <FileDown className="h-3.5 w-3.5 text-rose-700" /> PDF (দ্রুত)
            </Button>
            <Button size="sm" variant="outline" className="h-8 gap-1 border-amber-300 bg-white hover:bg-amber-50"
              onClick={() => exportTaxExcel(filtered, { onlyPaid: true, title: "আদায়কৃত কর প্রতিবেদন", scopeLabel: wardFilter && wardFilter !== "__all__" ? formatWardLabel(wardFilter) : "সব ওয়ার্ড" })}>
              <Download className="h-3.5 w-3.5 text-amber-700" /> শুধু আদায়কৃত
            </Button>
            <span className="ml-auto text-[11px] text-muted-foreground">প্রিভিউতে বছর-রেঞ্জ ও কলাম পরিবর্তন করুন</span>
          </div>
        )}
        <TaxExportPreview
          open={previewOpen}
          onOpenChange={setPreviewOpen}
          records={filtered}
          scopeLabel={wardFilter && wardFilter !== "__all__" ? formatWardLabel(wardFilter) : "সব ওয়ার্ড"}
        />
      </div>

      {showForm && (
        <Card className="p-4">
          <form onSubmit={onSubmit} className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div>
              <Label>হোল্ডিং নং</Label>
              <Input value={form.holding_no} onChange={(e) => setForm({ ...form, holding_no: e.target.value })} />
            </div>
            <div>
              <Label>করদাতার নাম *</Label>
              <Input value={form.taxpayer_name} onChange={(e) => setForm({ ...form, taxpayer_name: e.target.value })} />
            </div>
            <div>
              <Label>পিতা/স্বামীর নাম</Label>
              <Input value={form.father_name} onChange={(e) => setForm({ ...form, father_name: e.target.value })} />
            </div>
            <div className="md:col-span-2">
              <Label>ঠিকানা</Label>
              <Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            </div>
            <div>
              <Label>ওয়ার্ড</Label>
              <Input value={form.ward} onChange={(e) => setForm({ ...form, ward: e.target.value })} />
            </div>
            <div>
              <Label>মোবাইল</Label>
              <Input value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} />
            </div>
            <div>
              <Label>NID</Label>
              <Input value={form.nid} onChange={(e) => setForm({ ...form, nid: e.target.value })} />
            </div>
            <div>
              <Label>অর্থবছর</Label>
              <Input value={form.year} onChange={(e) => setForm({ ...form, year: e.target.value })} placeholder="২০২৫-২৬" />
            </div>
            <div>
              <Label>মোট কর (৳)</Label>
              <Input type="number" value={form.total_tax} onChange={(e) => setForm({ ...form, total_tax: e.target.value })} />
            </div>
            <div>
              <Label>আদায়কৃত (৳)</Label>
              <Input type="number" value={form.paid_amount} onChange={(e) => setForm({ ...form, paid_amount: e.target.value })} />
            </div>
            <div>
              <Label>বকেয়া (৳, খালি = অটো)</Label>
              <Input type="number" value={form.due_amount} onChange={(e) => setForm({ ...form, due_amount: e.target.value })} />
            </div>
            <div className="md:col-span-3">
              <Label>মন্তব্য</Label>
              <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} />
            </div>
            <div className="md:col-span-3 rounded-lg border border-amber-500/30 bg-gradient-to-br from-amber-500/5 to-emerald-500/5 p-3">
              <div className="mb-2 flex items-center justify-between">
                <Label className="text-sm font-semibold text-amber-700 dark:text-amber-400">
                  বছরভিত্তিক ধার্য ও জমা
                </Label>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const y = window.prompt("নতুন অর্থবছর (যেমন: ২০২৫-২০২৬)", "");
                    if (!y) return;
                    setForm((f) => ({
                      ...f,
                      yearly_dues: { ...f.yearly_dues, [y]: f.yearly_dues[y] ?? "" },
                      yearly_paid: { ...f.yearly_paid, [y]: f.yearly_paid[y] ?? "" },
                    }));
                  }}
                >
                  <Plus className="h-3 w-3" /> বছর যোগ
                </Button>
              </div>
              {Object.keys({ ...form.yearly_dues, ...form.yearly_paid }).length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  বছরভিত্তিক হিসাব নেই। উপরের বোতাম দিয়ে অর্থবছর যোগ করুন (যেমন ২০২৫-২০২৬)।
                </p>
              ) : (
                <div className="space-y-1.5">
                  <div className="grid grid-cols-[1fr_1fr_1fr_auto] gap-2 px-1 text-[11px] font-semibold uppercase text-muted-foreground">
                    <span>অর্থবছর</span>
                    <span>ধার্য (৳)</span>
                    <span>জমা (৳)</span>
                    <span className="w-6"></span>
                  </div>
                  {Array.from(new Set([...Object.keys(form.yearly_dues), ...Object.keys(form.yearly_paid)])).map((y) => (
                    <div key={y} className="grid grid-cols-[1fr_1fr_1fr_auto] items-center gap-2">
                      <div className="rounded-md bg-amber-500/10 px-2 py-1.5 text-sm font-medium text-amber-700 dark:text-amber-300">{y}</div>
                      <Input
                        type="number"
                        placeholder="0"
                        value={form.yearly_dues[y] ?? ""}
                        onChange={(e) => setForm((f) => ({ ...f, yearly_dues: { ...f.yearly_dues, [y]: e.target.value } }))}
                      />
                      <Input
                        type="number"
                        placeholder="0"
                        value={form.yearly_paid[y] ?? ""}
                        onChange={(e) => setForm((f) => ({ ...f, yearly_paid: { ...f.yearly_paid, [y]: e.target.value } }))}
                      />
                      <button
                        type="button"
                        className="rounded p-1 text-destructive hover:bg-destructive/10"
                        onClick={() => setForm((f) => {
                          const yd = { ...f.yearly_dues }; delete yd[y];
                          const yp = { ...f.yearly_paid }; delete yp[y];
                          return { ...f, yearly_dues: yd, yearly_paid: yp };
                        })}
                        title="বছর মুছুন"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                  <p className="pt-1 text-[11px] text-muted-foreground">
                    টিপস: বছরভিত্তিক হিসাব থাকলে মোট কর/আদায়/বকেয়া স্বয়ংক্রিয়ভাবে যোগফল থেকে হিসাব হবে।
                  </p>
                </div>
              )}
            </div>
            <div className="md:col-span-3 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => { setShowForm(false); setEditId(null); setForm(empty); }}>
                <X className="h-4 w-4" /> বাতিল
              </Button>
              <Button type="submit" disabled={busy}>
                <Save className="h-4 w-4" /> {editId ? "আপডেট" : "সংরক্ষণ"}
              </Button>
            </div>
          </form>
        </Card>
      )}

      <Card className="space-y-3 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:flex-1 sm:min-w-[220px]">
            <Search className="pointer-events-none absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="w-full pl-8 pr-9"
              placeholder="নাম / হোল্ডিং / মোবাইল / NID..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            {searchPending && (
              <Loader2
                className="pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground"
                aria-label="সার্চ হচ্ছে"
              />
            )}
          </div>
          <select
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm sm:w-auto"
            value={wardFilter}
            onChange={(e) => setWardFilter(e.target.value)}
          >
            <option value="">— ওয়ার্ড সিলেক্ট করুন —</option>
            <option value="__all__">সব ওয়ার্ড</option>
            {wards.map((w) => (
              <option key={w.value} value={w.value}>{w.label}</option>
            ))}
          </select>
          <label className="inline-flex items-center gap-2 text-sm">
            <input type="checkbox" checked={showOnlyDue} onChange={(e) => setShowOnlyDue(e.target.checked)} />
            শুধু বকেয়া
          </label>
          <Button type="button" variant="outline" size="sm" onClick={() => setShowAdv((v) => !v)}>
            <SlidersHorizontal className="h-4 w-4" />
            {showAdv ? "অ্যাডভান্স লুকান" : "অ্যাডভান্স সার্চ"}
          </Button>
          {(advName || advFather || advAddress || advHolding || advMobile) && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setAdvName(""); setAdvFather(""); setAdvAddress(""); setAdvHolding(""); setAdvMobile("");
              }}
            >
              <X className="h-4 w-4" /> পরিষ্কার
            </Button>
          )}
        </div>
        {showAdv && (
          <div className="grid grid-cols-1 gap-2 border-t pt-3 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <Label className="text-xs">করদাতার নাম</Label>
              <Input value={advName} onChange={(e) => setAdvName(e.target.value)} placeholder="ফাজি ম্যাচ" />
            </div>
            <div>
              <Label className="text-xs">পিতা/স্বামী</Label>
              <Input value={advFather} onChange={(e) => setAdvFather(e.target.value)} />
            </div>
            <div>
              <Label className="text-xs">ঠিকানা/গ্রাম</Label>
              <Input value={advAddress} onChange={(e) => setAdvAddress(e.target.value)} />
            </div>
            <div>
              <Label className="text-xs">হোল্ডিং নং</Label>
              <Input value={advHolding} onChange={(e) => setAdvHolding(e.target.value)} />
            </div>
            <div>
              <Label className="text-xs">মোবাইল / NID</Label>
              <Input value={advMobile} onChange={(e) => setAdvMobile(e.target.value)} />
            </div>
          </div>
        )}
      </Card>

      <Card className="flex flex-wrap items-center justify-between gap-3 p-3">
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <span className="text-xs font-semibold text-muted-foreground">প্রিন্ট অপশন:</span>
          <div className="inline-flex rounded-md border border-input p-0.5">
            <button
              type="button"
              onClick={() => setPaperWidth("80mm")}
              className={`rounded px-2.5 py-1 text-xs font-medium ${paperWidth === "80mm" ? "bg-primary text-primary-foreground" : "hover:bg-accent"}`}
            >৮০mm থার্মাল</button>
            <button
              type="button"
              onClick={() => setPaperWidth("a5")}
              className={`rounded px-2.5 py-1 text-xs font-medium ${paperWidth === "a5" ? "bg-primary text-primary-foreground" : "hover:bg-accent"}`}
            >A5 (২টি/A4)</button>
            <button
              type="button"
              onClick={() => setPaperWidth("a4")}
              className={`rounded px-2.5 py-1 text-xs font-medium ${paperWidth === "a4" ? "bg-primary text-primary-foreground" : "hover:bg-accent"}`}
            >A4</button>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs">
            <input
              type="checkbox"
              checked={showYearlyDues}
              onChange={(e) => setShowYearlyDues(e.target.checked)}
              className="h-3.5 w-3.5 accent-primary"
            />
            বার্ষিক ধার্য দেখান
          </label>
          <label className="inline-flex items-center gap-1.5 text-xs">
            <span className="font-medium text-muted-foreground">বার্ষিক কর বছর:</span>
            <select
              value={annualYear}
              onChange={(e) => setAnnualYear(e.target.value)}
              className="rounded-md border border-input bg-background px-2 py-1 text-xs font-medium focus:outline-none focus:ring-1 focus:ring-ring"
            >
              <option value="">স্বয়ংক্রিয় (রেকর্ডের বছর)</option>
              {yearCols.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </label>
        </div>
        {selected.size > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-primary">{selected.size.toLocaleString("bn-BD")} টি নির্বাচিত</span>
            <Button size="sm" variant="outline" onClick={() => setSelected(new Set())}>
              <X className="h-3.5 w-3.5" /> বাতিল
            </Button>
            <Button size="sm" onClick={() => printSelected("print")}>
              <Printer className="h-3.5 w-3.5" /> রসিদ প্রিন্ট
            </Button>
            <Button size="sm" variant="outline" onClick={() => printSelected("download")}>
              <Download className="h-3.5 w-3.5" /> PDF সেভ
            </Button>
          </div>
        )}
      </Card>

      {loading || loadingRecords ? (
        <p className="p-6 text-center text-sm text-muted-foreground">লোড হচ্ছে...</p>
      ) : !wardFilter && wardSummary.length > 0 ? null : filtered.length === 0 ? (
        <Card className="flex flex-col items-center gap-2 p-8 text-center">
          <FileSpreadsheet className="h-10 w-10 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            {filteredState.hasSearch || filteredState.hasBaseFilters
              ? "আপনার সার্চ বা ফিল্টারের সাথে মিলে কোনো রেকর্ড পাওয়া যায়নি।"
              : "কোনো রেকর্ড নেই। Excel আপলোড করুন বা ম্যানুয়ালি যোগ করুন।"}
          </p>
        </Card>
      ) : (
        <div className="overflow-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs">
              <tr>
                <th className="w-8 p-2 text-center">
                  <button
                    onClick={() => {
                      const allIds = filtered.map((r) => r.id);
                      const allSelected = allIds.every((id) => selected.has(id));
                      setSelected(allSelected ? new Set() : new Set(allIds));
                    }}
                    aria-label="select all"
                    title={filtered.every((r) => selected.has(r.id)) ? "সব নির্বাচন বাতিল" : "সব নির্বাচন"}
                  >
                    {filtered.length > 0 && filtered.every((r) => selected.has(r.id))
                      ? <CheckSquare className="h-4 w-4 text-primary" />
                      : <Square className="h-4 w-4 text-muted-foreground" />}
                  </button>
                </th>
                <th className="whitespace-nowrap p-2 text-center">ক্রমিক নং</th>
                <th className="whitespace-nowrap p-2 text-left">করদাতার নাম</th>
                <th className="whitespace-nowrap p-2 text-left">পিতার নাম</th>
                <th className="whitespace-nowrap p-2 text-left">গ্রাম</th>
                <th className="whitespace-nowrap p-2 text-left">হোল্ডিং নং</th>
                <th className="whitespace-nowrap p-2 text-right">বার্ষিক কর</th>
                <th className="whitespace-nowrap p-2 text-right">বকেয়া</th>
                {yearCols.map((y) => (
                  <th key={y} className="whitespace-nowrap p-2 text-right">{y}</th>
                ))}
                <th className="p-2"></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r, idx) => {
                const yd = (r.yearly_dues ?? {}) as Record<string, number>;
                const yp = (r.yearly_paid ?? {}) as Record<string, number>;
                const isSel = selected.has(r.id);
                const tier = tierMap.get(r.id);
                return (
                  <tr key={r.id} className={`border-t hover:bg-muted/30 ${isSel ? "bg-primary/5" : ""} ${tier === "exact" ? "bg-emerald-500/5" : ""}`}>
                    <td className="p-2 text-center">
                      <button onClick={() => toggleSelected(r.id)} aria-label="select row">
                        {isSel
                          ? <CheckSquare className="h-4 w-4 text-primary" />
                          : <Square className="h-4 w-4 text-muted-foreground" />}
                      </button>
                    </td>
                    <td className="p-2 text-center">{(r.serial_no ?? idx + 1).toLocaleString("bn-BD")}</td>
                    <td className="p-2 font-medium">
                      <div className="flex items-center gap-2">
                        <span><Highlight text={r.taxpayer_name} tokens={nameTokens} /></span>
                        {tier === "exact" && (
                          <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">হুবহু মিল</span>
                        )}
                        {tier === "partial" && (
                          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-400">আংশিক মিল</span>
                        )}
                      </div>
                    </td>
                    <td className="p-2"><Highlight text={r.father_name} tokens={fatherTokens} /></td>
                    <td className="p-2"><Highlight text={r.address} tokens={addressTokens} /></td>
                    <td className="p-2"><HighlightDigits text={r.holding_no} query={holdingQuery} /></td>
                    <td className="p-2 text-right">{fmt(r.total_tax)}</td>
                    <td className={`p-2 text-right font-semibold ${(r.due_amount ?? 0) > 0 ? "text-destructive" : ""}`}>
                      {fmt(r.due_amount)}
                    </td>
                    {yearCols.map((y) => {
                      const due = Number(yd[y]) || 0;
                      const paid = Number(yp[y]) || 0;
                      const bal = Math.max(0, due - paid);
                      const state = due === 0 && paid === 0 ? "empty" : bal <= 0 && due > 0 ? "ok" : paid > 0 ? "partial" : "due";
                      const cls =
                        state === "ok" ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/20"
                        : state === "partial" ? "bg-amber-500/10 text-amber-700 dark:text-amber-400 hover:bg-amber-500/20"
                        : state === "due" ? "bg-rose-500/10 text-rose-700 dark:text-rose-400 hover:bg-rose-500/20"
                        : "hover:bg-accent text-muted-foreground";
                      return (
                        <td key={y} className="p-1">
                          <button
                            type="button"
                            onClick={() => onQuickPay(r, y)}
                            className={`block w-full rounded-md px-2 py-1 text-right text-xs font-semibold transition-colors ${cls}`}
                            title={`${y} — ধার্য ${due.toLocaleString("bn-BD")} | জমা ${paid.toLocaleString("bn-BD")} | বকেয়া ${bal.toLocaleString("bn-BD")} (ক্লিক করে জমা দিন)`}
                          >
                            {state === "empty" ? "+ জমা" : (
                              <span className="flex flex-col leading-tight">
                                <span>{toBnDigits(String(paid))}/{toBnDigits(String(due || paid))}</span>
                                {state === "ok" && <span className="text-[9px] font-normal">✓ পরিশোধিত</span>}
                                {state === "partial" && <span className="text-[9px] font-normal">আংশিক</span>}
                                {state === "due" && <span className="text-[9px] font-normal">বকেয়া</span>}
                              </span>
                            )}
                          </button>
                        </td>
                      );
                    })}
                    <td className="p-2">
                      <div className="flex gap-1">
                        <button onClick={() => printOne(r, "print")} className="rounded p-1 text-primary hover:bg-primary/10" aria-label="print" title="রসিদ প্রিন্ট">
                          <Printer className="h-4 w-4" />
                        </button>
                        <button onClick={() => printOne(r, "download")} className="rounded p-1 hover:bg-accent" aria-label="download pdf" title="PDF সেভ">
                          <Download className="h-4 w-4" />
                        </button>
                        <button onClick={() => startEdit(r)} className="rounded p-1 hover:bg-accent" aria-label="edit" title="এডিট">
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button onClick={() => onDelete(r.id)} className="rounded p-1 text-destructive hover:bg-destructive/10" aria-label="delete" title="মুছুন">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <p className="flex items-center gap-2 rounded-md bg-muted/40 p-3 text-xs text-muted-foreground">
        <AlertCircle className="h-3 w-3" /> Excel কলামের নাম যাই হোক — হোল্ডিং, নাম, পিতা, ঠিকানা, ওয়ার্ড, মোবাইল, মোট কর, আদায়, বকেয়া ইত্যাদি কিওয়ার্ড সিস্টেম স্বয়ংক্রিয়ভাবে শনাক্ত করে।
      </p>
    </div>
  );
}
