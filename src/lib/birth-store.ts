// Birth registration store: Excel ingestion, persistence, and search.
// Tailored for the Bangladesh union parishad "জন্ম নিবন্ধন বহি" sheets we
// receive from users. Columns observed in the sample file:
//   নিঃ তাঃ | জঃ নিঃ নঃ | ওঃ নং | নাম | জন্ম তাঃ | লিঙ্গ | মাতার নাম | পিতার নাম | ঠিকানা | সঃ প্রঃ তাঃ
// Date columns arrive as Excel serial numbers; we convert them to ISO dates.

import { useSyncExternalStore } from "react";
import * as XLSX from "xlsx";

export type BirthRecord = {
  id: string;
  serial: number; // running serial within our store
  brn: string; // জন্ম নিবন্ধন নম্বর
  name: string;
  fatherName: string;
  motherName: string;
  gender: string; // MALE / FEMALE / OTHER (as in source)
  dateOfBirth: string; // ISO yyyy-mm-dd
  registrationDate: string; // ISO
  certificateDate: string; // ISO
  ward: string; // ওয়ার্ড নং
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
};

const STORAGE_KEY = "birthreg:state:v1";
const EMPTY: State = { records: [], uploads: [], nextSerial: 1 };

let state: State = EMPTY;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function persist() {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* ignore quota */
  }
}

let hydrated = false;
function hydrate() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as State;
      if (parsed && Array.isArray(parsed.records) && Array.isArray(parsed.uploads)) {
        state = {
          records: parsed.records,
          uploads: parsed.uploads,
          nextSerial: parsed.nextSerial ?? parsed.records.length + 1,
        };
        emit();
      }
    }
  } catch {
    /* ignore */
  }
}

// ---------- helpers ----------

function excelSerialToISO(value: unknown): string {
  if (value === null || value === undefined || value === "") return "";
  // Already a usable date string
  if (typeof value === "string") {
    const t = value.trim();
    if (!t) return "";
    // numeric string
    if (/^\d+(\.\d+)?$/.test(t)) return excelSerialToISO(Number(t));
    // try parse
    const d = new Date(t);
    if (!isNaN(d.getTime())) return d.toISOString().slice(0, 10);
    return t;
  }
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  if (typeof value === "number") {
    // Excel epoch (1900-01-00) with the well-known leap-year bug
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

// Match the Bengali (or English) header name to a known field.
const HEADER_MAP: Record<string, keyof BirthRecord | "ignore"> = {
  // Bengali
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
  // English fallbacks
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
    // Need name + brn at minimum
    const fields = Object.values(map);
    if (hits >= 3 && fields.includes("name") && fields.includes("brn")) {
      return { headerIdx: i, map };
    }
  }
  return null;
}

export async function ingestBirthExcel(
  file: File,
): Promise<{ added: number; uploadId: string }> {
  hydrate();
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: "array", cellDates: false });
  const newRecords: BirthRecord[] = [];
  let serial = state.nextSerial;

  for (const sheetName of wb.SheetNames) {
    const ws = wb.Sheets[sheetName];
    const rows: unknown[][] = XLSX.utils.sheet_to_json(ws, {
      header: 1,
      defval: "",
      raw: true,
    });
    const detected = detectHeaderRow(rows);
    if (!detected) continue;
    const { headerIdx, map } = detected;

    for (let r = headerIdx + 1; r < rows.length; r++) {
      const row = rows[r] ?? [];
      // Build a record from mapped columns
      const rec: Partial<BirthRecord> = {};
      for (const [colStr, field] of Object.entries(map)) {
        const col = Number(colStr);
        const value = row[col];
        if (
          field === "dateOfBirth" ||
          field === "registrationDate" ||
          field === "certificateDate"
        ) {
          rec[field] = excelSerialToISO(value);
        } else if (field === "ward") {
          rec[field] = s(value);
        } else {
          (rec as Record<string, string>)[field] = s(value);
        }
      }
      // Skip empty rows
      if (!rec.name && !rec.brn) continue;
      // Also skip rows that look like a "page header" repeat
      if (!rec.brn || rec.brn.length < 6) continue;

      newRecords.push({
        id: `${Date.now()}-${serial}-${Math.random().toString(36).slice(2, 6)}`,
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

  if (newRecords.length === 0) {
    throw new Error(
      "এই Excel ফাইল থেকে কোনো জন্ম নিবন্ধন তথ্য পাওয়া যায়নি। নিশ্চিত করুন কলামে নাম ও জন্ম নিবন্ধন নম্বর আছে।",
    );
  }

  const upload: BirthUploadRecord = {
    id: `bup-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    fileName: file.name,
    uploadedAt: Date.now(),
    recordCount: newRecords.length,
  };

  state = {
    records: [...newRecords, ...state.records],
    uploads: [upload, ...state.uploads],
    nextSerial: serial,
  };
  persist();
  emit();
  return { added: newRecords.length, uploadId: upload.id };
}

export const birthStore = {
  getState: () => state,
  subscribe: (l: () => void) => {
    hydrate();
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
  clearAll() {
    state = EMPTY;
    persist();
    emit();
  },
  removeUpload(uploadId: string) {
    const u = state.uploads.find((x) => x.id === uploadId);
    if (!u) return;
    state = {
      ...state,
      uploads: state.uploads.filter((x) => x.id !== uploadId),
      records: state.records.filter((r) => r.sourceFile !== u.fileName),
    };
    persist();
    emit();
  },
};

export function useBirthStore<T>(selector: (s: State) => T): T {
  return useSyncExternalStore(
    birthStore.subscribe,
    () => selector(birthStore.getState()),
    () => selector(EMPTY),
  );
}
