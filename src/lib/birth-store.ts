// Birth registration store — Lovable Cloud backed.
// Persists every upload to the database, scoped per user via RLS.
// Public API (`useBirthStore`, `birthStore`, `ingestBirthExcel`) is preserved.

import { useSyncExternalStore } from "react";
// xlsx is loaded dynamically inside ingestBirthExcel to keep it out of the main bundle.
import { supabase } from "@/integrations/supabase/client";

export type BirthRecord = {
  id: string;
  serial: number;
  brn: string;
  name: string;
  fatherName: string;
  motherName: string;
  gender: string;
  dateOfBirth: string;
  registrationDate: string;
  certificateDate: string;
  ward: string;
  address: string;
  sourceFile: string;
  sheetName: string;
};

export type BirthUploadRecord = {
  id: string;
  fileName: string;
  uploadedAt: number;
  recordCount: number;
};

type State = {
  records: BirthRecord[];
  uploads: BirthUploadRecord[];
  nextSerial: number;
  loading: boolean;
};

const EMPTY: State = { records: [], uploads: [], nextSerial: 1, loading: false };

let state: State = EMPTY;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

// ---------- Cloud sync ----------

let loadedForUser: string | null = null;
let loadingPromise: Promise<void> | null = null;

async function loadFromCloud(force = false): Promise<void> {
  if (typeof window === "undefined") return;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    state = EMPTY;
    loadedForUser = null;
    emit();
    return;
  }
  if (!force && loadedForUser === user.id) return;
  state = { ...state, loading: true };
  emit();

  // Fetch ALL birth_records via parallel pagination (Supabase caps each request at 1000).
  // Only the columns we actually map below — keeps payload ~30% smaller than select("*").
  const BIRTH_COLS = "id,serial,brn,name,father_name,mother_name,gender,date_of_birth,registration_date,certificate_date,ward,address,source_file,sheet_name";
  async function fetchAllBirthRecords() {
    const PAGE = 1000;
    // First page + exact count in one round-trip.
    const first = await supabase
      .from("birth_records")
      .select(BIRTH_COLS, { count: "exact" })
      .order("serial", { ascending: true })
      .range(0, PAGE - 1);
    if (first.error) throw new Error(first.error.message);
    const all: any[] = [...(first.data ?? [])];
    const total = first.count ?? all.length;
    if (total <= PAGE) return all;

    // Fire remaining pages in parallel.
    const tasks: Promise<any[]>[] = [];
    for (let from = PAGE; from < total; from += PAGE) {
      tasks.push(
        (async () => {
          const r = await supabase
            .from("birth_records")
            .select(BIRTH_COLS)
            .order("serial", { ascending: true })
            .range(from, from + PAGE - 1);
          if (r.error) throw new Error(r.error.message);
          return r.data ?? [];
        })(),
      );
    }
    const chunks = await Promise.all(tasks);
    for (const c of chunks) all.push(...c);
    return all;
  }
  const [{ data: ups }, recs] = await Promise.all([
    supabase.from("uploads").select("*").eq("kind", "birth").order("uploaded_at", { ascending: false }),
    fetchAllBirthRecords(),
  ]);

  const uploads: BirthUploadRecord[] = (ups ?? []).map((u: any) => ({
    id: u.id,
    fileName: u.file_name,
    uploadedAt: new Date(u.uploaded_at).getTime(),
    recordCount: u.record_count,
  }));
  const records: BirthRecord[] = (recs ?? []).map((r: any) => ({
    id: r.id,
    serial: r.serial ?? 0,
    brn: r.brn ?? "",
    name: r.name ?? "",
    fatherName: r.father_name ?? "",
    motherName: r.mother_name ?? "",
    gender: r.gender ?? "",
    dateOfBirth: r.date_of_birth ?? "",
    registrationDate: r.registration_date ?? "",
    certificateDate: r.certificate_date ?? "",
    ward: r.ward ?? "",
    address: r.address ?? "",
    sourceFile: r.source_file ?? "",
    sheetName: r.sheet_name ?? "",
  }));
  state = {
    records,
    uploads,
    nextSerial: (records.reduce((m, r) => Math.max(m, r.serial), 0) || 0) + 1,
    loading: false,
  };
  loadedForUser = user.id;
  emit();
}

function ensureLoaded() {
  if (typeof window === "undefined") return;
  if (!loadingPromise) loadingPromise = loadFromCloud().finally(() => { loadingPromise = null; });
}

// React to auth changes (sign-in/out)
if (typeof window !== "undefined") {
  supabase.auth.onAuthStateChange(() => {
    loadedForUser = null;
    loadFromCloud(true);
  });
}

// ---------- helpers (Excel parsing — unchanged) ----------

function excelSerialToISO(value: unknown): string {
  if (value === null || value === undefined || value === "") return "";
  if (typeof value === "string") {
    const t = value.trim();
    if (!t) return "";
    if (/^\d+(\.\d+)?$/.test(t)) return excelSerialToISO(Number(t));
    const d = new Date(t);
    if (!isNaN(d.getTime())) return d.toISOString().slice(0, 10);
    return t;
  }
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "number") {
    const ms = Math.round((value - 25569) * 86400 * 1000);
    const d = new Date(ms);
    if (!isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  }
  return String(value);
}

function s(v: unknown): string {
  if (v === null || v === undefined) return "";
  return String(v).trim();
}

const HEADER_MAP: Record<string, keyof BirthRecord | "ignore"> = {
  "নিঃ তাঃ": "registrationDate",
  "নিবন্ধন তারিখ": "registrationDate",
  "জঃ নিঃ নঃ": "brn",
  "জন্ম নিবন্ধন নম্বর": "brn",
  "জন্ম নিবন্ধন নং": "brn",
  "ওঃ নং": "ward",
  "ওয়ার্ড নং": "ward",
  "ওয়ার্ড": "ward",
  "নাম": "name",
  "জন্ম তাঃ": "dateOfBirth",
  "জন্ম তারিখ": "dateOfBirth",
  "লিঙ্গ": "gender",
  "মাতার নাম": "motherName",
  "পিতার নাম": "fatherName",
  "ঠিকানা": "address",
  "সঃ প্রঃ তাঃ": "certificateDate",
  "সনদ প্রদান তারিখ": "certificateDate",
  "BRN": "brn",
  "Name": "name",
  "Date of Birth": "dateOfBirth",
  "DOB": "dateOfBirth",
  "Gender": "gender",
  "Sex": "gender",
  "Father": "fatherName",
  "Father Name": "fatherName",
  "Mother": "motherName",
  "Mother Name": "motherName",
  "Address": "address",
  "Ward": "ward",
};

function detectHeaderRow(rows: unknown[][]): { headerIdx: number; map: Record<number, keyof BirthRecord> } | null {
  for (let i = 0; i < Math.min(rows.length, 30); i++) {
    const row = rows[i] ?? [];
    const map: Record<number, keyof BirthRecord> = {};
    let hits = 0;
    for (let c = 0; c < row.length; c++) {
      const cell = s(row[c]);
      if (!cell) continue;
      const mapped = HEADER_MAP[cell];
      if (mapped && mapped !== "ignore") {
        map[c] = mapped as keyof BirthRecord;
        hits++;
      }
    }
    const fields = Object.values(map);
    if (hits >= 3 && fields.includes("name") && fields.includes("brn")) {
      return { headerIdx: i, map };
    }
  }
  return null;
}

export type IngestProgress = { stage: "parse" | "insert" | "done"; processed: number; total: number };

export async function ingestBirthExcel(
  file: File,
  onProgress?: (p: IngestProgress) => void,
): Promise<{ added: number; uploadId: string }> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("লগইন প্রয়োজন। দয়া করে আগে লগইন করুন।");

  onProgress?.({ stage: "parse", processed: 0, total: 0 });
  const XLSX = await import("xlsx");
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: "array", cellDates: false });
  const parsed: Omit<BirthRecord, "id">[] = [];
  let serial = state.nextSerial;

  for (const sheetName of wb.SheetNames) {
    const ws = wb.Sheets[sheetName];
    const rows: unknown[][] = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "", raw: true });
    const detected = detectHeaderRow(rows);
    if (!detected) continue;
    const { headerIdx, map } = detected;

    for (let r = headerIdx + 1; r < rows.length; r++) {
      const row = rows[r] ?? [];
      const rec: Partial<BirthRecord> = {};
      for (const [colStr, field] of Object.entries(map)) {
        const col = Number(colStr);
        const value = row[col];
        if (field === "dateOfBirth" || field === "registrationDate" || field === "certificateDate") {
          rec[field] = excelSerialToISO(value);
        } else if (field === "ward") {
          rec[field] = s(value);
        } else {
          (rec as Record<string, string>)[field] = s(value);
        }
      }
      if (!rec.name && !rec.brn) continue;
      if (!rec.brn || rec.brn.length < 6) continue;

      parsed.push({
        serial: serial++,
        brn: rec.brn ?? "",
        name: rec.name ?? "",
        fatherName: rec.fatherName ?? "",
        motherName: rec.motherName ?? "",
        gender: (rec.gender ?? "").toUpperCase(),
        dateOfBirth: rec.dateOfBirth ?? "",
        registrationDate: rec.registrationDate ?? "",
        certificateDate: rec.certificateDate ?? "",
        ward: rec.ward ?? "",
        address: rec.address ?? "",
        sourceFile: file.name,
        sheetName,
      });
    }
  }

  if (parsed.length === 0) {
    throw new Error(
      "এই Excel ফাইল থেকে কোনো জন্ম নিবন্ধন তথ্য পাওয়া যায়নি। নিশ্চিত করুন কলামে নাম ও জন্ম নিবন্ধন নম্বর আছে।",
    );
  }

  // 1) Insert upload row
  const { data: up, error: upErr } = await supabase
    .from("uploads")
    .insert({
      user_id: user.id,
      kind: "birth",
      file_name: file.name,
      record_count: parsed.length,
    })
    .select()
    .single();
  if (upErr || !up) throw new Error(upErr?.message ?? "আপলোড সেভ করা যায়নি");

  // 2) Insert records (chunked)
  const rowsToInsert = parsed.map((p) => ({
    user_id: user.id,
    upload_id: up.id,
    serial: p.serial,
    brn: p.brn,
    name: p.name,
    father_name: p.fatherName,
    mother_name: p.motherName,
    gender: p.gender,
    date_of_birth: p.dateOfBirth,
    registration_date: p.registrationDate,
    certificate_date: p.certificateDate,
    ward: p.ward,
    address: p.address,
    source_file: p.sourceFile,
    sheet_name: p.sheetName,
  }));
  const CHUNK = 500;
  onProgress?.({ stage: "insert", processed: 0, total: rowsToInsert.length });
  for (let i = 0; i < rowsToInsert.length; i += CHUNK) {
    const slice = rowsToInsert.slice(i, i + CHUNK);
    const { error } = await supabase.from("birth_records").insert(slice);
    if (error) throw new Error(error.message);
    onProgress?.({ stage: "insert", processed: Math.min(i + CHUNK, rowsToInsert.length), total: rowsToInsert.length });
  }

  onProgress?.({ stage: "done", processed: rowsToInsert.length, total: rowsToInsert.length });
  await loadFromCloud(true);
  return { added: parsed.length, uploadId: up.id };
}

export type BirthInput = Partial<Omit<BirthRecord, "id" | "serial" | "sourceFile" | "sheetName">>;

export async function addBirthRecordsManual(
  inputs: BirthInput[],
  sourceLabel = "manual-text",
): Promise<{ added: number; uploadId: string }> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("লগইন প্রয়োজন");
  const valid = inputs.filter((r) => (r.name || r.brn));
  if (valid.length === 0) throw new Error("কোনো বৈধ রেকর্ড নেই");

  const { data: up, error: upErr } = await supabase
    .from("uploads")
    .insert({ user_id: user.id, kind: "birth", file_name: sourceLabel, record_count: valid.length })
    .select()
    .single();
  if (upErr || !up) throw new Error(upErr?.message ?? "আপলোড সেভ ব্যর্থ");

  let serial = state.nextSerial;
  const rows = valid.map((p) => ({
    user_id: user.id,
    upload_id: up.id,
    serial: serial++,
    brn: p.brn ?? "",
    name: p.name ?? "",
    father_name: p.fatherName ?? "",
    mother_name: p.motherName ?? "",
    gender: (p.gender ?? "").toUpperCase(),
    date_of_birth: p.dateOfBirth ?? "",
    registration_date: p.registrationDate ?? "",
    certificate_date: p.certificateDate ?? "",
    ward: p.ward ?? "",
    address: p.address ?? "",
    source_file: sourceLabel,
    sheet_name: "text",
  }));
  const CHUNK = 500;
  for (let i = 0; i < rows.length; i += CHUNK) {
    const { error } = await supabase.from("birth_records").insert(rows.slice(i, i + CHUNK));
    if (error) throw new Error(error.message);
  }
  await loadFromCloud(true);
  return { added: valid.length, uploadId: up.id };
}

export const birthStore = {
  getState: () => {
    ensureLoaded();
    return state;
  },
  subscribe: (l: () => void) => {
    ensureLoaded();
    listeners.add(l);
    return () => { listeners.delete(l); };
  },
  async clearAll() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    await supabase.from("uploads").delete().eq("user_id", user.id).eq("kind", "birth");
    await loadFromCloud(true);
  },
  async removeUpload(uploadId: string) {
    await supabase.from("uploads").delete().eq("id", uploadId);
    await loadFromCloud(true);
  },
  reload: () => loadFromCloud(true),
};

export function useBirthStore<T>(selector: (s: State) => T): T {
  return useSyncExternalStore(
    birthStore.subscribe,
    () => selector(birthStore.getState()),
    () => selector(EMPTY),
  );
}
