// Voter store — Lovable Cloud backed.
// Public API (`useVoterStore`, `voterStore`, `ingestPdf`, `extractTextFromPdf`)
// preserved; internally persists to Supabase per-user.
import { useSyncExternalStore } from "react";
import { supabase } from "@/integrations/supabase/client";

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
  loading: boolean;
};

const EMPTY: State = { voters: [], uploads: [], nextSerial: 1, loading: false };
let state: State = EMPTY;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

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

  // Only the columns we actually map below — smaller payload than select("*").
  const VOTER_COLS = "id,serial,name,nid,father_name,mother_name,date_of_birth,occupation,address,area,source_file";
  async function fetchAllVoters() {
    const PAGE = 1000;
    // First page + exact count in one round-trip.
    const first = await supabase
      .from("voter_records")
      .select(VOTER_COLS, { count: "exact" })
      .order("created_at", { ascending: true })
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
            .from("voter_records")
            .select(VOTER_COLS)
            .order("created_at", { ascending: true })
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
    supabase.from("uploads").select("*").eq("kind", "voter").order("uploaded_at", { ascending: false }),
    fetchAllVoters(),
  ]);

  const uploads: UploadRecord[] = (ups ?? []).map((u: any) => ({
    id: u.id,
    fileName: u.file_name,
    uploadedAt: new Date(u.uploaded_at).getTime(),
    voterCount: u.record_count,
    area: u.area ?? "",
  }));
  const voters: Voter[] = (recs ?? []).map((r: any, i: number) => ({
    id: r.id,
    serial: Number(r.serial) || i + 1,
    name: r.name ?? "",
    nameBn: r.name ?? "",
    nid: r.nid ?? "",
    fatherHusbandName: r.father_name ?? "",
    fatherHusbandNameBn: r.father_name ?? "",
    motherName: r.mother_name ?? "",
    motherNameBn: r.mother_name ?? "",
    dateOfBirth: r.date_of_birth ?? "",
    gender: "Male",
    occupation: r.occupation ?? "",
    address: r.address ?? "",
    addressBn: r.address ?? "",
    area: r.area ?? "",
    areaBn: r.area ?? "",
    ward: "",
    wardBn: "",
    votingCenter: "",
    votingCenterBn: "",
    sourceFile: r.source_file ?? "",
  }));
  state = {
    voters,
    uploads,
    nextSerial: voters.length + 1,
    loading: false,
  };
  loadedForUser = user.id;
  emit();
}

function ensureLoaded() {
  if (typeof window === "undefined") return;
  if (!loadingPromise) loadingPromise = loadFromCloud().finally(() => { loadingPromise = null; });
}

if (typeof window !== "undefined") {
  supabase.auth.onAuthStateChange(() => {
    loadedForUser = null;
    loadFromCloud(true);
  });
}

// ---------- PDF parsing (unchanged) ----------

async function loadPdfJs() {
  const pdfjs = await import("pdfjs-dist");
  const workerUrl = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  return pdfjs;
}

export type ExtractOptions = {
  ocrEnabled?: boolean;
  ocrAlwaysOn?: boolean;
  ocrLang?: string;
  lowConfidenceThreshold?: number;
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

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";
function toBnNumber(n: number | string): string {
  return String(n).split("").map((c) => (/[0-9]/.test(c) ? BN_DIGITS[+c] : c)).join("");
}
function bnToEn(s: string): string {
  return s.replace(/[০-৯]/g, (c) => String(BN_DIGITS.indexOf(c)));
}
function cleanText(s: string): string {
  return s
    .replace(/\*\*/g, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/?(?:td|tr|table|img)[^>]*>/gi, "\n")
    .replace(/<img[^>]*>/gi, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{2,}/g, "\n");
}

function detectHeader(text: string) {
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
    district, upazila, union,
  };
}

function parseBlock(block: string) {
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

function splitIntoBlocks(text: string): string[] {
  const cleaned = cleanText(text);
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

export async function ingestPdf(
  file: File,
  opts: ExtractOptions = {},
): Promise<{ added: number; uploadId: string; area: string; usedOcr: boolean }> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("লগইন প্রয়োজন। দয়া করে আগে লগইন করুন।");

  const { text, usedOcr } = await extractTextFromPdf(file, opts);
  const header = detectHeader(text);
  const blocks = splitIntoBlocks(text);
  const seen = new Set<string>();
  const parsed: Array<{
    nid: string; name: string; father: string; mother: string;
    occupation: string; dob: string; address: string;
  }> = [];
  for (const b of blocks) {
    const d = parseBlock(b);
    if (!d) continue;
    if (seen.has(d.nid)) continue;
    seen.add(d.nid);
    parsed.push(d);
  }

  if (parsed.length === 0) {
    throw new Error(
      "এই PDF থেকে কোনো ভোটার তথ্য বের করা যায়নি। নিশ্চিত করুন যে PDF-তে নাম ও ভোটার নং আছে।",
    );
  }

  const { data: up, error: upErr } = await supabase
    .from("uploads")
    .insert({
      user_id: user.id,
      kind: "voter",
      file_name: file.name,
      record_count: parsed.length,
      area: header.area.bn,
    })
    .select()
    .single();
  if (upErr || !up) throw new Error(upErr?.message ?? "আপলোড সেভ করা যায়নি");

  const startSerial = state.nextSerial;
  const rows = parsed.map((p, idx) => ({
    user_id: user.id,
    upload_id: up.id,
    serial: String(startSerial + idx),
    nid: p.nid,
    name: p.name,
    father_name: p.father || "",
    mother_name: p.mother || "",
    occupation: p.occupation || "",
    date_of_birth: p.dob || "",
    address: p.address || header.area.bn,
    area: header.area.bn,
    source_file: file.name,
  }));
  const CHUNK = 500;
  await insertParallel(rows, CHUNK);

  await loadFromCloud(true);
  return { added: parsed.length, uploadId: up.id, area: header.area.en, usedOcr };
}

// ---------- Excel ingestion ----------

function normKey(s: string): string {
  return s.toLowerCase().replace(/[\s_\-./\\()।:：]+/g, "");
}
function pick(obj: Record<string, any>, keys: string[]): string {
  const normKeys = keys.map(normKey);
  for (const key of Object.keys(obj)) {
    const nk = normKey(key);
    for (const target of normKeys) {
      // substring match either direction (e.g. "পিতারনাম" contains "পিতা")
      if (nk === target || nk.includes(target) || target.includes(nk)) {
        const v = obj[key];
        if (v !== undefined && v !== null && String(v).trim() !== "") return String(v).trim();
      }
    }
  }
  return "";
}

function deriveAreaFromAddress(address: string): string {
  if (!address) return "";
  // Try to pick "ওয়ার্ড …", "গ্রাম …", "ইউনিয়ন …" piece, or last 1–2 segments
  const m = address.match(/(?:ওয়ার্ড|গ্রাম|ইউনিয়ন|পাড়া|মহল্লা)[^,।\n]{1,40}/);
  if (m) return m[0].trim();
  const parts = address.split(/[,।]/).map((s) => s.trim()).filter(Boolean);
  if (parts.length >= 2) return parts.slice(-2).join(", ");
  return parts[0] || "";
}

export type VoterIngestProgress = { stage: "parse" | "insert" | "done"; processed: number; total: number };

export async function ingestExcel(
  file: File,
  onProgress?: (p: VoterIngestProgress) => void,
): Promise<{ added: number; uploadId: string; area: string }> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("লগইন প্রয়োজন। দয়া করে আগে লগইন করুন।");

  onProgress?.({ stage: "parse", processed: 0, total: 0 });
  const XLSX = await import("xlsx");
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: "array" });
  const allRows: Record<string, any>[] = [];
  for (const sheetName of wb.SheetNames) {
    const ws = wb.Sheets[sheetName];
    const json = XLSX.utils.sheet_to_json<Record<string, any>>(ws, { defval: "" });
    allRows.push(...json);
  }

  const seen = new Set<string>();
  const parsed = allRows.map((r) => {
    const name = pick(r, ["name", "নাম", "ভোটারের নাম", "ভোটার নাম", "voter name"]);
    const nid = pick(r, ["nid", "voter no", "voter number", "ভোটার নং", "ভোটার নম্বর", "এনআইডি", "এন আই ডি", "জাতীয় পরিচয়"]);
    const father = pick(r, ["father", "পিতা", "পিতার নাম", "পিতা/স্বামী", "পিতা স্বামী", "father/husband", "father name", "father_name"]);
    const mother = pick(r, ["mother", "মাতা", "মাতার নাম", "mother name", "mother_name"]);
    const dob = pick(r, ["date of birth", "dob", "জন্ম তারিখ", "জন্মতারিখ", "জন্ম"]);
    const occupation = pick(r, ["occupation", "পেশা"]);
    const address = pick(r, ["address", "ঠিকানা", "বাসা"]);
    const area = pick(r, ["area", "এলাকা", "ভোটার এলাকা", "ward", "ওয়ার্ড", "ইউনিয়ন", "গ্রাম", "মহল্লা"]);
    return { name, nid, father, mother, dob, occupation, address, area };
  }).filter((x) => x.name && x.nid && !seen.has(x.nid) && (seen.add(x.nid), true));

  if (parsed.length === 0) {
    throw new Error("এক্সেল থেকে কোনো ভোটার তথ্য বের করা যায়নি। কলামগুলো পরীক্ষা করুন (Name, NID, Father, Mother, DOB, Address)।");
  }

  // Best-effort area: explicit column → derive from any address → filename
  const baseName = file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
  const areaName =
    parsed.find((p) => p.area)?.area
    || deriveAreaFromAddress(parsed.find((p) => p.address)?.address || "")
    || baseName
    || "অনির্ধারিত এলাকা";

  const { data: up, error: upErr } = await supabase
    .from("uploads")
    .insert({
      user_id: user.id,
      kind: "voter",
      file_name: file.name,
      record_count: parsed.length,
      area: areaName,
    })
    .select()
    .single();
  if (upErr || !up) throw new Error(upErr?.message ?? "আপলোড সেভ করা যায়নি");

  const startSerial = state.nextSerial;
  const rows = parsed.map((p, idx) => ({
    user_id: user.id,
    upload_id: up.id,
    serial: String(startSerial + idx),
    nid: p.nid,
    name: p.name,
    father_name: p.father,
    mother_name: p.mother,
    occupation: p.occupation,
    date_of_birth: p.dob,
    address: p.address || areaName,
    area: p.area || areaName,
    source_file: file.name,
  }));
  const CHUNK = 500;
  onProgress?.({ stage: "insert", processed: 0, total: rows.length });
  await insertParallel(rows, CHUNK, (done) =>
    onProgress?.({ stage: "insert", processed: done, total: rows.length }),
  );

  onProgress?.({ stage: "done", processed: rows.length, total: rows.length });
  await loadFromCloud(true);
  return { added: parsed.length, uploadId: up.id, area: areaName };
}

// Insert rows in chunks, 4 requests at a time (much faster than one-by-one).
async function insertParallel(rows: any[], chunk: number, onDone?: (n: number) => void) {
  const slices: any[][] = [];
  for (let i = 0; i < rows.length; i += chunk) slices.push(rows.slice(i, i + chunk));
  let next = 0, done = 0;
  const worker = async () => {
    while (next < slices.length) {
      const s = slices[next++];
      const { error } = await supabase.from("voter_records").insert(s);
      if (error) throw new Error(error.message);
      done += s.length;
      onDone?.(done);
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, slices.length) }, worker));
}

export type VoterInput = {
  name?: string; nid?: string; fatherName?: string; motherName?: string;
  dob?: string; occupation?: string; address?: string;
};

export async function addVoterRecordsManual(
  inputs: VoterInput[],
  sourceLabel = "manual-text",
): Promise<{ added: number; uploadId: string }> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("লগইন প্রয়োজন");
  const seen = new Set<string>();
  const valid = inputs.filter((r) => {
    if (!r.name || !r.nid) return false;
    if (seen.has(r.nid)) return false;
    seen.add(r.nid); return true;
  });
  if (valid.length === 0) throw new Error("কোনো বৈধ রেকর্ড নেই (নাম + NID প্রয়োজন)");

  const { data: up, error: upErr } = await supabase
    .from("uploads")
    .insert({ user_id: user.id, kind: "voter", file_name: sourceLabel, record_count: valid.length, area: "টেক্সট ইনপুট" })
    .select()
    .single();
  if (upErr || !up) throw new Error(upErr?.message ?? "আপলোড সেভ ব্যর্থ");

  let serial = state.nextSerial;
  const rows = valid.map((p) => ({
    user_id: user.id,
    upload_id: up.id,
    serial: String(serial++),
    nid: p.nid ?? "",
    name: p.name ?? "",
    father_name: p.fatherName ?? "",
    mother_name: p.motherName ?? "",
    occupation: p.occupation ?? "",
    date_of_birth: p.dob ?? "",
    address: p.address ?? "",
    area: "টেক্সট ইনপুট",
    source_file: sourceLabel,
  }));
  const CHUNK = 500;
  for (let i = 0; i < rows.length; i += CHUNK) {
    const { error } = await supabase.from("voter_records").insert(rows.slice(i, i + CHUNK));
    if (error) throw new Error(error.message);
  }
  await loadFromCloud(true);
  return { added: valid.length, uploadId: up.id };
}

export const voterStore = {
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
    await supabase.from("uploads").delete().eq("user_id", user.id).eq("kind", "voter");
    await loadFromCloud(true);
  },
  async removeUpload(uploadId: string) {
    await supabase.from("uploads").delete().eq("id", uploadId);
    await loadFromCloud(true);
  },
  reload: () => loadFromCloud(true),
};

export function useVoterStore<T>(selector: (s: State) => T): T {
  return useSyncExternalStore(
    voterStore.subscribe,
    () => selector(voterStore.getState()),
    () => selector(EMPTY),
  );
}
