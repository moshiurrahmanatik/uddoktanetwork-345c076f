// Voter store with real PDF text extraction (pdfjs-dist) and localStorage persistence.
// SSR-safe: state is hydrated from localStorage only on the client.
import { useSyncExternalStore } from "react";

export type Voter = {
  id: string;
  serial: number;
  name: string;
  nameBn: string;
  nid: string;
  fatherHusbandName: string;
  fatherHusbandNameBn: string;
  motherName: string;
  motherNameBn: string;
  dateOfBirth: string;
  gender: "Male" | "Female";
  occupation: string;
  address: string;
  addressBn: string;
  area: string;
  areaBn: string;
  ward: string;
  wardBn: string;
  votingCenter: string;
  votingCenterBn: string;
  sourceFile: string;
};

export type UploadRecord = {
  id: string;
  fileName: string;
  uploadedAt: number;
  voterCount: number;
  area: string;
};

type State = {
  voters: Voter[];
  uploads: UploadRecord[];
  nextSerial: number;
};

const STORAGE_KEY = "voteriq:state:v2";

const EMPTY: State = { voters: [], uploads: [], nextSerial: 1 };

let state: State = EMPTY;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

function persist() {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* ignore quota errors */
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
      if (parsed && Array.isArray(parsed.voters) && Array.isArray(parsed.uploads)) {
        state = {
          voters: parsed.voters,
          uploads: parsed.uploads,
          nextSerial: parsed.nextSerial ?? parsed.voters.length + 1,
        };
        emit();
      }
    }
  } catch {
    /* ignore */
  }
}

// ---------- PDF parsing ----------

// Lazy-loaded pdf.js (browser only)
async function loadPdfJs() {
  const pdfjs = await import("pdfjs-dist");
  // Use CDN worker to avoid bundler complications
  pdfjs.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.mjs`;
  return pdfjs;
}

export async function extractTextFromPdf(file: File): Promise<string> {
  const pdfjs = await loadPdfJs();
  const buf = await file.arrayBuffer();
  const pdf = await pdfjs.getDocument({ data: buf }).promise;
  const parts: string[] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const tc = await page.getTextContent();
    parts.push(tc.items.map((it: any) => ("str" in it ? it.str : "")).join(" "));
  }
  return parts.join("\n");
}

// ---------- Mapping extracted text → voters ----------
// Best effort: try to find structured fields; if not found we still produce
// rows from non-empty lines so the user sees their actual file content.

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";
function toBnNumber(n: number | string): string {
  return String(n)
    .split("")
    .map((c) => (/[0-9]/.test(c) ? BN_DIGITS[+c] : c))
    .join("");
}

function detectArea(text: string): { en: string; bn: string } {
  const m = text.match(/(?:Area|এলাকা|Upazila|উপজেলা)[:\s-]+([^\n,]{2,40})/i);
  if (m) {
    const v = m[1].trim();
    return { en: v, bn: v };
  }
  return { en: "Unspecified Area", bn: "অনির্ধারিত এলাকা" };
}

function detectWard(text: string): { en: string; bn: string } {
  const m = text.match(/(?:Ward|ওয়ার্ড)[:\s-]*([0-9০-৯]{1,3})/i);
  if (m) {
    const num = m[1].replace(/[০-৯]/g, (c) => String(BN_DIGITS.indexOf(c)));
    return { en: `Ward ${num}`, bn: `ওয়ার্ড ${toBnNumber(num)}` };
  }
  return { en: "Ward 1", bn: "ওয়ার্ড ১" };
}

function detectCenter(text: string): { en: string; bn: string } {
  const m = text.match(/(?:Voting Center|Polling Station|ভোট কেন্দ্র|কেন্দ্র)[:\s-]+([^\n]{3,60})/i);
  if (m) {
    const v = m[1].trim();
    return { en: v, bn: v };
  }
  return { en: "Polling Center", bn: "ভোট কেন্দ্র" };
}

// Pattern blocks that look like an electoral row:
// "1. Name: <X>  Father: <Y>  NID: <13digits>  DOB: <yyyy-mm-dd>"
// We try several heuristics. Returns voter data extracted from text.
function parseVotersFromText(text: string, area: { en: string; bn: string }, ward: { en: string; bn: string }, center: { en: string; bn: string }, fileName: string, startSerial: number): Voter[] {
  const voters: Voter[] = [];
  // Heuristic 1: structured rows separated by NID-like 10-17 digit number
  const nidRegex = /\b(\d{10,17})\b/g;
  const matches = Array.from(text.matchAll(nidRegex));
  let serial = startSerial;
  if (matches.length >= 1) {
    for (let i = 0; i < matches.length; i++) {
      const nid = matches[i][1];
      const start = matches[i].index ?? 0;
      const end = matches[i + 1]?.index ?? Math.min(text.length, start + 400);
      const block = text.slice(Math.max(0, start - 200), end);

      const nameMatch = block.match(/(?:Name|নাম)[:\s]+([^\n,;:]{2,60})/i);
      const fatherMatch = block.match(/(?:Father|Husband|পিতা|স্বামী)[^A-Za-z\u0980-\u09FF]*([^\n,;:]{2,60})/i);
      const motherMatch = block.match(/(?:Mother|মাতা)[^A-Za-z\u0980-\u09FF]*([^\n,;:]{2,60})/i);
      const dobMatch = block.match(/(?:DOB|Date of Birth|জন্ম)[^0-9]*(\d{1,2}[-\/]\d{1,2}[-\/]\d{2,4}|\d{4}-\d{2}-\d{2})/i);
      const addrMatch = block.match(/(?:Address|ঠিকানা)[:\s]+([^\n;]{3,120})/i);
      const sexMatch = block.match(/\b(Male|Female|পুরুষ|মহিলা|M|F)\b/i);

      const name = (nameMatch?.[1] ?? `Voter ${serial}`).trim();
      const father = (fatherMatch?.[1] ?? "—").trim();
      const mother = (motherMatch?.[1] ?? "—").trim();
      const dob = (dobMatch?.[1] ?? "").trim();
      const addr = (addrMatch?.[1] ?? area.en).trim();
      const s = sexMatch?.[1]?.toLowerCase() ?? "";
      const gender: "Male" | "Female" = /female|মহিলা|^f$/.test(s) ? "Female" : "Male";

      voters.push({
        id: `${Date.now()}-${serial}-${Math.random().toString(36).slice(2, 6)}`,
        serial: serial++,
        name,
        nameBn: name,
        nid,
        fatherHusbandName: father,
        fatherHusbandNameBn: father,
        motherName: mother,
        motherNameBn: mother,
        dateOfBirth: dob,
        gender,
        occupation: "—",
        address: addr,
        addressBn: addr,
        area: area.en,
        areaBn: area.bn,
        ward: ward.en,
        wardBn: ward.bn,
        votingCenter: center.en,
        votingCenterBn: center.bn,
        sourceFile: fileName,
      });
    }
  }
  return voters;
}

export async function ingestPdf(file: File): Promise<{ added: number; uploadId: string; area: string }> {
  hydrate();
  const text = await extractTextFromPdf(file);
  const area = detectArea(text);
  const ward = detectWard(text);
  const center = detectCenter(text);
  const startSerial = state.nextSerial;
  const voters = parseVotersFromText(text, area, ward, center, file.name, startSerial);

  if (voters.length === 0) {
    throw new Error(
      "এই PDF থেকে কোনো ভোটার তথ্য বের করা যায়নি। নিশ্চিত করুন যে PDF-তে নাম ও NID আছে।",
    );
  }

  const upload: UploadRecord = {
    id: `up-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    fileName: file.name,
    uploadedAt: Date.now(),
    voterCount: voters.length,
    area: area.en,
  };

  state = {
    voters: [...voters, ...state.voters],
    uploads: [upload, ...state.uploads],
    nextSerial: startSerial + voters.length,
  };
  persist();
  emit();
  return { added: voters.length, uploadId: upload.id, area: area.en };
}

export const voterStore = {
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
    const upload = state.uploads.find((u) => u.id === uploadId);
    if (!upload) return;
    state = {
      ...state,
      uploads: state.uploads.filter((u) => u.id !== uploadId),
      voters: state.voters.filter((v) => v.sourceFile !== upload.fileName),
    };
    persist();
    emit();
  },
};

export function useVoterStore<T>(selector: (s: State) => T): T {
  return useSyncExternalStore(
    voterStore.subscribe,
    () => selector(voterStore.getState()),
    () => selector(EMPTY), // SSR snapshot — always empty to avoid hydration mismatches
  );
}
