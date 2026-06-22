// Tax records store — flexible Excel ingestion with fuzzy column mapping.
// Persists to public.tax_records via Supabase.
// xlsx is loaded dynamically inside parseTaxExcel to keep it out of the main bundle.
import { supabase } from "@/integrations/supabase/client";

export type TaxRecord = {
  id: string;
  serial_no: number | null;
  holding_no: string | null;
  taxpayer_name: string | null;
  father_name: string | null;
  address: string | null;
  ward: string | null;
  mobile: string | null;
  nid: string | null;
  total_tax: number;
  paid_amount: number;
  due_amount: number;
  yearly_dues: Record<string, number>;
  yearly_paid: Record<string, number>;
  year: string | null;
  notes: string | null;
  source_file: string | null;
  upload_id: string | null;
  raw: Record<string, unknown> | null;
  created_at: string;
};

// Convert Bengali digits → English in any string
function bnToEn(s: string): string {
  const bn = "০১২৩৪৫৬৭৮৯";
  let out = "";
  for (const ch of s) {
    const i = bn.indexOf(ch);
    out += i >= 0 ? "0123456789"[i] : ch;
  }
  return out;
}

// Detect a fiscal-year header like "২০২৫-২০২৬" or "2025-2026" or "2025-26"
function asFiscalYear(header: string): string | null {
  const en = bnToEn(header).replace(/\s/g, "");
  const m = en.match(/(\d{4})\s*[-–—/]\s*(\d{2,4})/);
  if (!m) return null;
  let a = m[1];
  let b = m[2].length === 2 ? a.slice(0, 2) + m[2] : m[2];
  // Re-render in Bengali digits for nice display
  const enToBn = (s: string) => s.replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]);
  return `${enToBn(a)}-${enToBn(b)}`;
}

const normKey = (s: string) =>
  s
    .toString()
    .toLowerCase()
    .replace(/[\s_\-./()]/g, "")
    .trim();

// Bengali + English keyword map. We try `includes` after normalization.
type FieldKey = "holding_no" | "taxpayer_name" | "father_name" | "address" | "ward" | "mobile" | "nid" | "total_tax" | "paid_amount" | "due_amount" | "year" | "notes" | "serial_no";
const FIELD_HINTS: Record<Exclude<FieldKey, "serial_no">, string[]> = {
  holding_no: ["holding", "হোল্ডিং", "holdingno", "হোল্ডিংনং", "houseno", "বাড়িনং"],
  taxpayer_name: ["taxpayer", "নাম", "name", "ownername", "মালিক", "করদাতা"],
  father_name: ["father", "husband", "পিতা", "স্বামী", "পিতার", "অভিভাবক"],
  address: ["address", "ঠিকানা", "গ্রাম", "মহল্লা", "village"],
  ward: ["ward", "ওয়ার্ড"],
  mobile: ["mobile", "phone", "মোবাইল", "ফোন", "নম্বর"],
  nid: ["nid", "nationalid", "জাতীয়পরিচয়", "জাতীয়", "এনআইডি"],
  total_tax: ["totaltax", "মোটকর", "ধার্য", "totalamount", "ধার্যকৃতকর", "demand", "বার্ষিককর", "বার্ষিক", "annualtax"],
  paid_amount: ["paidamount", "জমা", "received", "collection", "পরিশোধ", "আদায়কৃত"],
  due_amount: ["due", "বকেয়া", "balance", "অবশিষ্ট", "অনাদায়", "বাকি", "অপরিশোধিত", "arrear"],
  year: ["year", "সাল", "অর্থবছর", "fy", "fiscal"],
  notes: ["note", "মন্তব্য", "remark"],
};

function pick(row: Record<string, unknown>, keywords: string[]): string {
  const entries = Object.entries(row);
  for (const [k, v] of entries) {
    const nk = normKey(k);
    if (keywords.some((kw) => nk.includes(normKey(kw)))) {
      if (v === null || v === undefined) return "";
      return String(v).trim();
    }
  }
  return "";
}

function num(s: string): number {
  if (!s) return 0;
  // strip Bengali digits → English
  const bn = "০১২৩৪৫৬৭৮৯";
  const en = "0123456789";
  let conv = "";
  for (const ch of s) {
    const i = bn.indexOf(ch);
    conv += i >= 0 ? en[i] : ch;
  }
  const cleaned = conv.replace(/[^\d.\-]/g, "");
  const n = parseFloat(cleaned);
  return Number.isFinite(n) ? n : 0;
}

function detectWardFromSheet(sheetName: string): string {
  // Match WARD-1, ওয়ার্ড-১, Ward 2, etc.
  const bn = "০১২৩৪৫৬৭৮৯";
  let conv = "";
  for (const ch of sheetName) {
    const i = bn.indexOf(ch);
    conv += i >= 0 ? "0123456789"[i] : ch;
  }
  const m = conv.match(/(\d+)/);
  return m ? m[1] : "";
}

// Find header row by looking for a row containing taxpayer-name keyword
function findHeaderRow(rows: unknown[][]): number {
  for (let i = 0; i < Math.min(rows.length, 30); i++) {
    const row = rows[i] ?? [];
    const joined = row.map((c) => String(c ?? "")).join("|");
    const nk = normKey(joined);
    if (
      (nk.includes("করদাতা") || nk.includes("নাম")) &&
      (nk.includes("পিতা") || nk.includes("হোল্ডিং") || nk.includes("কর") || nk.includes("ক্রমিক"))
    ) {
      return i;
    }
  }
  return 0;
}

export async function parseTaxExcel(file: ArrayBuffer): Promise<Array<Partial<TaxRecord>>> {
  const XLSX = await import("xlsx");
  const wb = XLSX.read(file, { type: "array" });
  const out: Array<Partial<TaxRecord>> = [];
  for (const sheetName of wb.SheetNames) {
    const ws = wb.Sheets[sheetName];
    const aoa = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: "" });
    if (aoa.length === 0) continue;
    const headerIdx = findHeaderRow(aoa);
    const headers = (aoa[headerIdx] ?? []).map((h) => String(h ?? "").trim());
    const sheetWard = detectWardFromSheet(sheetName);

    // Pre-compute which header columns represent fiscal years
    const yearHeaders: { key: string; label: string }[] = [];
    headers.forEach((h) => {
      if (!h) return;
      const fy = asFiscalYear(h);
      if (fy) yearHeaders.push({ key: h, label: fy });
    });

    for (let i = headerIdx + 1; i < aoa.length; i++) {
      const arr = aoa[i] ?? [];
      const row: Record<string, unknown> = {};
      headers.forEach((h, idx) => {
        if (h) row[h] = arr[idx];
      });
      const vals = Object.values(row).map((v) => String(v ?? "").trim()).filter(Boolean);
      if (vals.length === 0) continue;

      const totalRaw = pick(row, FIELD_HINTS.total_tax);
      const paidRaw = pick(row, FIELD_HINTS.paid_amount);
      const dueRaw = pick(row, FIELD_HINTS.due_amount);
      const total = num(totalRaw);
      const paid = num(paidRaw);
      // Due priority: explicit due column → total - paid → total (when nothing paid recorded)
      const due = dueRaw
        ? num(dueRaw)
        : paidRaw
        ? Math.max(0, total - paid)
        : total;

      // Per-year amounts
      const yearly_dues: Record<string, number> = {};
      for (const yh of yearHeaders) {
        const v = num(String(row[yh.key] ?? ""));
        if (v) yearly_dues[yh.label] = v;
      }

      // Serial number (ক্রমিক নং)
      let serial_no: number | null = null;
      for (const [k, v] of Object.entries(row)) {
        const nk = normKey(k);
        if (nk.includes("ক্রমিক") || nk === "sl" || nk.includes("serial") || nk === "no") {
          const n = parseInt(bnToEn(String(v ?? "")).replace(/\D/g, ""), 10);
          if (Number.isFinite(n)) serial_no = n;
          break;
        }
      }

      const rec: Partial<TaxRecord> = {
        serial_no,
        holding_no: pick(row, FIELD_HINTS.holding_no) || null,
        taxpayer_name: pick(row, FIELD_HINTS.taxpayer_name) || null,
        father_name: pick(row, FIELD_HINTS.father_name) || null,
        address: pick(row, FIELD_HINTS.address) || null,
        ward: pick(row, FIELD_HINTS.ward) || sheetWard || null,
        mobile: pick(row, FIELD_HINTS.mobile) || null,
        nid: pick(row, FIELD_HINTS.nid) || null,
        total_tax: total,
        paid_amount: paid,
        due_amount: due,
        yearly_dues,
        year: pick(row, FIELD_HINTS.year) || null,
        notes: pick(row, FIELD_HINTS.notes) || null,
        raw: row as Record<string, unknown>,
      };
      if (!rec.taxpayer_name && !rec.holding_no) continue;
      out.push(rec);
    }
  }
  return out;
}

export async function ingestTaxExcel(
  file: File,
  onProgress?: (p: { stage: "parse" | "insert" | "done"; processed: number; total: number }) => void,
): Promise<{ count: number; uploadId: string }> {
  onProgress?.({ stage: "parse", processed: 0, total: 0 });
  const buf = await file.arrayBuffer();
  const parsed = await parseTaxExcel(buf);
  if (parsed.length === 0) throw new Error("কোনো বৈধ সারি পাওয়া যায়নি");

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("লগইন প্রয়োজন");

  const { data: up, error: upErr } = await supabase
    .from("uploads")
    .insert({
      user_id: user.id,
      kind: "tax",
      file_name: file.name,
      record_count: parsed.length,
      area: null,
    })
    .select()
    .single();
  if (upErr) throw upErr;

  const rows = parsed.map((p) => ({
    user_id: user.id,
    upload_id: up.id,
    source_file: file.name,
    ...p,
    raw: p.raw as never,
  }));

  const CHUNK = 500;
  let done = 0;
  for (let i = 0; i < rows.length; i += CHUNK) {
    const slice = rows.slice(i, i + CHUNK);
    const { error } = await supabase.from("tax_records").insert(slice as never);
    if (error) throw error;
    done += slice.length;
    onProgress?.({ stage: "insert", processed: done, total: rows.length });
  }
  onProgress?.({ stage: "done", processed: rows.length, total: rows.length });
  return { count: parsed.length, uploadId: up.id };
}

export async function addTaxRecordsManual(
  inputs: Array<Partial<TaxRecord>>,
  sourceLabel = "manual-text",
): Promise<{ count: number; uploadId: string }> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("লগইন প্রয়োজন");
  const valid = inputs.filter((r) => r.taxpayer_name || r.holding_no);
  if (valid.length === 0) throw new Error("কোনো বৈধ রেকর্ড নেই");
  const { data: up, error: upErr } = await supabase
    .from("uploads")
    .insert({ user_id: user.id, kind: "tax", file_name: sourceLabel, record_count: valid.length })
    .select().single();
  if (upErr) throw upErr;
  const rows = valid.map((p) => {
    const total = Number(p.total_tax) || 0;
    const paid = Number(p.paid_amount) || 0;
    const due = p.due_amount != null ? Number(p.due_amount) : Math.max(0, total - paid);
    return {
      user_id: user.id,
      upload_id: up.id,
      source_file: sourceLabel,
      holding_no: p.holding_no ?? null,
      taxpayer_name: p.taxpayer_name ?? null,
      father_name: p.father_name ?? null,
      address: p.address ?? null,
      ward: p.ward ?? null,
      mobile: p.mobile ?? null,
      nid: p.nid ?? null,
      total_tax: total,
      paid_amount: paid,
      due_amount: due,
      year: p.year ?? null,
      notes: p.notes ?? null,
    };
  });
  const CHUNK = 500;
  for (let i = 0; i < rows.length; i += CHUNK) {
    const { error } = await supabase.from("tax_records").insert(rows.slice(i, i + CHUNK) as never);
    if (error) throw error;
  }
  return { count: valid.length, uploadId: up.id };
}

// Normalize a ward value to its bare digit form (matches UI logic).
function wardKey(s: string | null | undefined): string {
  const bn = "০১২৩৪৫৬৭৮৯";
  let en = "";
  for (const ch of String(s ?? "")) {
    const i = bn.indexOf(ch);
    en += i >= 0 ? "0123456789"[i] : ch;
  }
  const m = en.match(/(\d+)/);
  return m ? String(parseInt(m[1], 10)) : (s ?? "").toString().trim();
}

export async function listTaxRecords(opts?: { ward?: string | null }): Promise<TaxRecord[]> {
  const PAGE = 1000;
  const targetWard = opts?.ward ? wardKey(opts.ward) : null;

  const buildQuery = (from: number, withCount = false) => {
    let q = supabase
      .from("tax_records")
      .select("*", withCount ? { count: "exact" } : undefined)
      .order("created_at", { ascending: false })
      .range(from, from + PAGE - 1);
    if (targetWard && /^\d+$/.test(targetWard)) {
      const bnDigit = targetWard.replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]);
      q = q.or(`ward.eq.${targetWard},ward.ilike.%${targetWard}%,ward.ilike.%${bnDigit}%`);
    }
    return q;
  };

  // First page with exact count → fire remaining pages in parallel.
  const first = await buildQuery(0, true);
  if (first.error) throw first.error;
  const total = first.count ?? (first.data?.length ?? 0);
  const firstBatch = (first.data ?? []) as TaxRecord[];

  const rest: TaxRecord[][] = [];
  if (total > PAGE) {
    const tasks: Promise<TaxRecord[]>[] = [];
    for (let from = PAGE; from < total; from += PAGE) {
      tasks.push(
        (async () => {
          const { data, error } = await buildQuery(from);
          if (error) throw error;
          return (data ?? []) as TaxRecord[];
        })(),
      );
    }
    rest.push(...(await Promise.all(tasks)));
  }

  let all = [firstBatch, ...rest].flat();
  if (targetWard) all = all.filter((r) => wardKey(r.ward) === targetWard);
  return all;
}


export type TaxWardSummary = {
  key: string;       // normalized digit, e.g. "1"
  label: string;     // "ওয়ার্ড ১"
  count: number;
  totalTax: number;
  paid: number;
  due: number;
};

// Lightweight ward summary — pulls only ward+amount columns and aggregates client-side.
export async function listTaxWardSummary(): Promise<TaxWardSummary[]> {
  const PAGE = 1000;
  const map = new Map<string, TaxWardSummary>();

  const fetchPage = (from: number, withCount = false) =>
    supabase
      .from("tax_records")
      .select("ward,total_tax,paid_amount,due_amount", withCount ? { count: "exact" } : undefined)
      .range(from, from + PAGE - 1);

  const first = await fetchPage(0, true);
  if (first.error) throw first.error;
  const total = first.count ?? (first.data?.length ?? 0);

  const batches: Array<{ ward: string | null; total_tax: number; paid_amount: number; due_amount: number }[]> = [
    (first.data ?? []) as never,
  ];
  if (total > PAGE) {
    const tasks: Promise<typeof batches[number]>[] = [];
    for (let from = PAGE; from < total; from += PAGE) {
      tasks.push(
        (async () => {
          const { data, error } = await fetchPage(from);
          if (error) throw error;
          return (data ?? []) as never;
        })(),
      );
    }
    batches.push(...(await Promise.all(tasks)));
  }

  for (const batch of batches) {
    for (const r of batch) {
      const key = wardKey(r.ward) || "-";
      const cur = map.get(key) ?? {
        key,
        label: /^\d+$/.test(key) ? `ওয়ার্ড ${key.replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)])}` : key,
        count: 0, totalTax: 0, paid: 0, due: 0,
      };
      cur.count += 1;
      cur.totalTax += Number(r.total_tax) || 0;
      cur.paid += Number(r.paid_amount) || 0;
      cur.due += Number(r.due_amount) || 0;
      map.set(key, cur);
    }
  }
  return Array.from(map.values()).sort((a, b) => {
    const an = /^\d+$/.test(a.key) ? Number(a.key) : Infinity;
    const bn = /^\d+$/.test(b.key) ? Number(b.key) : Infinity;
    return an - bn;
  });
}


export type TaxUploadRecord = {
  id: string;
  fileName: string;
  uploadedAt: number;
  recordCount: number;
};

export async function listTaxUploads(): Promise<TaxUploadRecord[]> {
  const { data, error } = await supabase
    .from("uploads")
    .select("id, file_name, uploaded_at, record_count")
    .eq("kind", "tax")
    .order("uploaded_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((u) => ({
    id: u.id as string,
    fileName: (u.file_name as string) ?? "",
    uploadedAt: new Date(u.uploaded_at as string).getTime(),
    recordCount: (u.record_count as number) ?? 0,
  }));
}

export async function addTaxRecord(input: Partial<TaxRecord>): Promise<TaxRecord> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("লগইন প্রয়োজন");
  const cleanMap = (m: Record<string, number> | undefined | null) => {
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(m ?? {})) {
      const n = Number(v) || 0;
      if (n > 0) out[k] = n;
    }
    return out;
  };
  const yd = cleanMap(input.yearly_dues);
  const yp = cleanMap(input.yearly_paid);
  const sumDues = Object.values(yd).reduce((a, b) => a + b, 0);
  const sumPaid = Object.values(yp).reduce((a, b) => a + b, 0);
  const total = Number(input.total_tax) || sumDues || 0;
  const paid = input.paid_amount != null ? Number(input.paid_amount) : sumPaid;
  const due = input.due_amount != null ? Number(input.due_amount) : Math.max(0, total - paid);
  const { data, error } = await supabase
    .from("tax_records")
    .insert({
      user_id: user.id,
      holding_no: input.holding_no || null,
      taxpayer_name: input.taxpayer_name || null,
      father_name: input.father_name || null,
      address: input.address || null,
      ward: input.ward || null,
      mobile: input.mobile || null,
      nid: input.nid || null,
      total_tax: total,
      paid_amount: paid,
      due_amount: due,
      yearly_dues: yd,
      yearly_paid: yp,
      year: input.year || null,
      notes: input.notes || null,
    })
    .select()
    .single();
  if (error) throw error;
  return data as TaxRecord;
}

export async function updateTaxRecord(id: string, patch: Partial<TaxRecord>) {
  const upd: Record<string, unknown> = { ...patch };
  delete upd.raw;
  delete upd.id;
  delete upd.created_at;
  delete upd.user_id;
  delete upd.upload_id;

  // Coerce numbers
  const num = (v: unknown) => {
    if (v == null || v === "") return 0;
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  };

  // If yearly maps are provided, derive totals from them so the row stays consistent.
  const ydProvided = patch.yearly_dues !== undefined;
  const ypProvided = patch.yearly_paid !== undefined;
  if (ydProvided || ypProvided) {
    // Fetch current row to merge with provided maps when only one side was edited.
    const { data: cur, error: cErr } = await supabase
      .from("tax_records")
      .select("yearly_dues,yearly_paid,total_tax,paid_amount")
      .eq("id", id)
      .single();
    if (cErr) throw cErr;
    const dues = (ydProvided ? patch.yearly_dues : ((cur as { yearly_dues: Record<string, number> }).yearly_dues ?? {})) ?? {};
    const paidMap = (ypProvided ? patch.yearly_paid : ((cur as { yearly_paid: Record<string, number> }).yearly_paid ?? {})) ?? {};
    // Clean maps: drop zero/empty entries to keep storage tidy.
    const cleanDues: Record<string, number> = {};
    for (const [k, v] of Object.entries(dues)) { const n = num(v); if (n > 0) cleanDues[k] = n; }
    const cleanPaid: Record<string, number> = {};
    for (const [k, v] of Object.entries(paidMap)) { const n = num(v); if (n > 0) cleanPaid[k] = n; }
    upd.yearly_dues = cleanDues;
    upd.yearly_paid = cleanPaid;

    const sumDues = Object.values(cleanDues).reduce((a, b) => a + b, 0);
    const sumPaid = Object.values(cleanPaid).reduce((a, b) => a + b, 0);
    // Only auto-recompute when user didn't explicitly send new totals.
    if (patch.total_tax == null && sumDues > 0) upd.total_tax = sumDues;
    if (patch.paid_amount == null) upd.paid_amount = sumPaid;
    if (patch.due_amount == null) {
      const totalForDue = patch.total_tax != null ? num(patch.total_tax) : (sumDues > 0 ? sumDues : num((cur as { total_tax: number }).total_tax));
      upd.due_amount = Math.max(0, totalForDue - sumPaid);
    }
  } else {
    const total = patch.total_tax != null ? num(patch.total_tax) : undefined;
    const paid = patch.paid_amount != null ? num(patch.paid_amount) : undefined;
    if (total != null) upd.total_tax = total;
    if (paid != null) upd.paid_amount = paid;
    if (patch.due_amount != null) {
      upd.due_amount = num(patch.due_amount);
    } else if (total != null && paid != null) {
      upd.due_amount = Math.max(0, total - paid);
    }
  }

  const { error } = await supabase.from("tax_records").update(upd as never).eq("id", id);
  if (error) throw error;
}

// Record a payment against a specific fiscal year. Adds to the existing per-year
// paid amount and recomputes overall paid / due totals from the yearly maps.
export async function payYear(id: string, year: string, amount: number, opts?: { replace?: boolean }) {
  const add = Number(amount) || 0;
  if (!year) throw new Error("অর্থবছর দিন");
  const { data: cur, error: cErr } = await supabase
    .from("tax_records")
    .select("yearly_dues,yearly_paid,total_tax")
    .eq("id", id)
    .single();
  if (cErr) throw cErr;
  const dues = ((cur as { yearly_dues: Record<string, number> }).yearly_dues ?? {});
  const paidMap = { ...((cur as { yearly_paid: Record<string, number> }).yearly_paid ?? {}) };
  const prev = Number(paidMap[year]) || 0;
  const next = opts?.replace ? add : prev + add;
  if (next > 0) paidMap[year] = next; else delete paidMap[year];
  const sumPaid = Object.values(paidMap).reduce((a, b) => a + Number(b || 0), 0);
  const sumDues = Object.values(dues).reduce((a, b) => a + Number(b || 0), 0);
  const total = sumDues > 0 ? sumDues : (Number((cur as { total_tax: number }).total_tax) || 0);
  const { error } = await supabase
    .from("tax_records")
    .update({ yearly_paid: paidMap, paid_amount: sumPaid, due_amount: Math.max(0, total - sumPaid) } as never)
    .eq("id", id);
  if (error) throw error;
}

export async function deleteTaxRecord(id: string) {
  const { error } = await supabase.from("tax_records").delete().eq("id", id);
  if (error) throw error;
}

export async function deleteTaxUpload(uploadId: string) {
  await supabase.from("tax_records").delete().eq("upload_id", uploadId);
  await supabase.from("uploads").delete().eq("id", uploadId);
}

