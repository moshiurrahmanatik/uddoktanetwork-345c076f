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
  // Use bundled worker (Vite ?url) so it works offline and matches the version
  const workerUrl = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  return pdfjs;
}

export type ExtractOptions = {
  ocrEnabled?: boolean;
  ocrAlwaysOn?: boolean;
  ocrLang?: string;
  lowConfidenceThreshold?: number; // avg chars/page threshold
  onProgress?: (p: { stage: "text" | "ocr"; page: number; pages: number }) => void;
};

async function ocrPage(canvas: HTMLCanvasElement, lang: string): Promise<string> {
  const { recognize } = await import("tesseract.js");
  const res = await recognize(canvas, lang);
  return res.data.text || "";
}

export async function extractTextFromPdf(
  file: File,
  opts: ExtractOptions = {},
): Promise<{ text: string; usedOcr: boolean }> {
  const pdfjs = await loadPdfJs();
  const buf = await file.arrayBuffer();
  const pdf = await pdfjs.getDocument({ data: buf }).promise;
  const pages = pdf.numPages;
  const lang = opts.ocrLang || "ben+eng";
  const threshold = opts.lowConfidenceThreshold ?? 80;

  // 1) Try text layer first (unless caller forces OCR)
  let textLayer = "";
  if (!opts.ocrAlwaysOn) {
    const parts: string[] = [];
    for (let i = 1; i <= pages; i++) {
      opts.onProgress?.({ stage: "text", page: i, pages });
      const page = await pdf.getPage(i);
      const tc = await page.getTextContent();
      parts.push(tc.items.map((it: any) => ("str" in it ? it.str : "")).join(" "));
    }
    textLayer = parts.join("\n");
    const avgPerPage = textLayer.replace(/\s+/g, "").length / Math.max(1, pages);
    if (avgPerPage >= threshold || !opts.ocrEnabled) {
      return { text: textLayer, usedOcr: false };
    }
  }

  // 2) OCR fallback — render each page and run Tesseract.
  const ocrParts: string[] = [];
  for (let i = 1; i <= pages; i++) {
    opts.onProgress?.({ stage: "ocr", page: i, pages });
    const page = await pdf.getPage(i);
    const viewport = page.getViewport({ scale: 2 });
    const canvas = document.createElement("canvas");
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext("2d")!;
    await page.render({ canvasContext: ctx, viewport, canvas }).promise;
    ocrParts.push(await ocrPage(canvas, lang));
  }
  return { text: ocrParts.join("\n"), usedOcr: true };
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
function bnToEn(s: string): string {
  return s.replace(/[০-৯]/g, (c) => String(BN_DIGITS.indexOf(c)));
}

// Strip common markdown / HTML noise that pdf parsers or doc parsers may inject.
function cleanText(s: string): string {
  return s
    .replace(/\*\*/g, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/?(?:td|tr|table|img)[^>]*>/gi, "\n")
    .replace(/<img[^>]*>/gi, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{2,}/g, "\n");
}

// Detect document-level header info (জেলা / উপজেলা / ইউনিয়ন / ভোটার এলাকা / ওয়ার্ড)
function detectHeader(text: string): {
  area: { en: string; bn: string };
  ward: { en: string; bn: string };
  center: { en: string; bn: string };
  district: string;
  upazila: string;
  union: string;
} {
  const grab = (re: RegExp) => {
    const m = text.match(re);
    return m ? m[1].trim().replace(/[।:|]+$/, "").trim() : "";
  };
  const district = grab(/জেলা\s*[:：]?\s*([^\n,।]{2,40})/);
  const upazila = grab(/উপজেলা(?:\s*\/\s*থানা)?\s*[:：]?\s*([^\n,।]{2,40})/);
  const union = grab(/(?:ইউনিয়ন(?:\/\s*[^\s:：]+)*|ইউনিয়ন)\s*[:：]?\s*([^\n,।]{2,40})/);
  const voterArea = grab(/ভোটার\s*এলাকা(?:র\s*নাম)?\s*[:：]?\s*([^\n,।]{2,80})/);
  const wardRaw = grab(/ওয়ার্ড\s*নম্বর[^:：\n]*[:：]?\s*([০-৯0-9]{1,3})/);

  const areaName = voterArea || union || upazila || "অনির্ধারিত এলাকা";
  const wardNum = wardRaw ? bnToEn(wardRaw) : "";

  return {
    area: { en: areaName, bn: areaName },
    ward: {
      en: wardNum ? `Ward ${wardNum}` : "Ward",
      bn: wardNum ? `ওয়ার্ড ${toBnNumber(wardNum)}` : "ওয়ার্ড",
    },
    center: { en: union || areaName, bn: union || areaName },
    district,
    upazila,
    union,
  };
}

// Parse a single voter block (already trimmed) into fields.
function parseBlock(block: string): {
  name: string;
  nid: string;
  father: string;
  mother: string;
  occupation: string;
  dob: string;
  address: string;
} | null {
  const get = (re: RegExp) => {
    const m = block.match(re);
    return m ? m[1].trim().replace(/\s+/g, " ") : "";
  };
  const name = get(/নাম\s*[:：]\s*([^\n]+)/);
  const nid = get(/ভোটার\s*(?:নং|নম্বর)\s*[:：]\s*([০-৯0-9]{6,20})/);
  const father = get(/(?:পিতা|স্বামী)\s*[:：]\s*([^\n]+)/);
  const mother = get(/মাতা\s*[:：]\s*([^\n]+)/);
  const occupation = get(/পেশা\s*[:：]\s*([^,\n]+)/);
  const dob = get(/জন্ম\s*তারিখ\s*[:：]\s*([০-৯0-9\/\-\.]{4,12})/);
  const address = get(/ঠিকানা\s*[:：]\s*([^\n]+)/);

  if (!name || !nid) return null;
  return { name, nid, father, mother, occupation, dob, address };
}

// Split the document text into individual voter blocks.
// Voter blocks always start with "নাম:" and the segment containing
// নাম / ভোটার নং / পিতা / মাতা / পেশা / ঠিকানা is what we want to capture.
function splitIntoBlocks(text: string): string[] {
  const cleaned = cleanText(text);
  // Anchor on "নাম:" — every voter row has it.
  const indices: number[] = [];
  const re = /নাম\s*[:：]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(cleaned)) !== null) indices.push(m.index);
  if (indices.length === 0) return [];
  const blocks: string[] = [];
  for (let i = 0; i < indices.length; i++) {
    const start = Math.max(0, indices[i] - 20);
    const end = indices[i + 1] ?? cleaned.length;
    blocks.push(cleaned.slice(start, end));
  }
  return blocks;
}

function parseVotersFromText(
  text: string,
  header: ReturnType<typeof detectHeader>,
  fileName: string,
  startSerial: number,
  defaultGender: "Male" | "Female",
): Voter[] {
  const voters: Voter[] = [];
  const blocks = splitIntoBlocks(text);
  let serial = startSerial;
  const seen = new Set<string>();
  for (const block of blocks) {
    const data = parseBlock(block);
    if (!data) continue;
    if (seen.has(data.nid)) continue; // skip dupes within same file
    seen.add(data.nid);

    voters.push({
      id: `${Date.now()}-${serial}-${Math.random().toString(36).slice(2, 6)}`,
      serial: serial++,
      name: data.name,
      nameBn: data.name,
      nid: data.nid,
      fatherHusbandName: data.father || "—",
      fatherHusbandNameBn: data.father || "—",
      motherName: data.mother || "—",
      motherNameBn: data.mother || "—",
      dateOfBirth: data.dob,
      gender: defaultGender,
      occupation: data.occupation || "—",
      address: data.address || header.area.bn,
      addressBn: data.address || header.area.bn,
      area: header.area.en,
      areaBn: header.area.bn,
      ward: header.ward.en,
      wardBn: header.ward.bn,
      votingCenter: header.center.en,
      votingCenterBn: header.center.bn,
      sourceFile: fileName,
    });
  }
  return voters;
}

// Detect gender from filename hints (e.g. "_male_", "_female_", "পুরুষ", "মহিলা")
function detectGenderFromName(fileName: string, text: string): "Male" | "Female" {
  const hay = `${fileName} ${text.slice(0, 600)}`.toLowerCase();
  if (/female|মহিলা|নারী/.test(hay)) return "Female";
  if (/male|পুরুষ/.test(hay)) return "Male";
  return "Male";
}

export async function ingestPdf(
  file: File,
  opts: ExtractOptions = {},
): Promise<{ added: number; uploadId: string; area: string; usedOcr: boolean }> {
  hydrate();
  const { text, usedOcr } = await extractTextFromPdf(file, opts);
  const header = detectHeader(text);
  const gender = detectGenderFromName(file.name, text);
  const startSerial = state.nextSerial;
  const voters = parseVotersFromText(text, header, file.name, startSerial, gender);


  if (voters.length === 0) {
    throw new Error(
      "এই PDF থেকে কোনো ভোটার তথ্য বের করা যায়নি। নিশ্চিত করুন যে PDF-তে নাম ও ভোটার নং আছে।",
    );
  }

  const upload: UploadRecord = {
    id: `up-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    fileName: file.name,
    uploadedAt: Date.now(),
    voterCount: voters.length,
    area: header.area.en,
  };

  state = {
    voters: [...voters, ...state.voters],
    uploads: [upload, ...state.uploads],
    nextSerial: startSerial + voters.length,
  };
  persist();
  emit();
  return { added: voters.length, uploadId: upload.id, area: header.area.en, usedOcr };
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
