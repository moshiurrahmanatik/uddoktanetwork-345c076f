// Simple in-memory voter store with simulated PDF extraction
import { useSyncExternalStore } from "react";

export type Voter = {
  id: string;
  name: string;
  nid: string;
  fatherHusbandName: string;
  dateOfBirth: string;
  address: string;
  area: string;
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
};

const SAMPLE_AREAS = [
  "Dhanmondi-12",
  "Gulshan-2",
  "Mirpur-10",
  "Uttara Sector-7",
  "Banani-11",
  "Mohammadpur",
];

const FIRST_NAMES = ["Rahim", "Karim", "Sadia", "Nusrat", "Tanvir", "Imran", "Fatima", "Ayesha", "Jamal", "Sabrina", "Hasan", "Mehedi", "Rumana", "Shahid", "Nazmul", "Tasnim"];
const LAST_NAMES = ["Ahmed", "Khan", "Hossain", "Rahman", "Islam", "Chowdhury", "Akter", "Begum", "Siddique", "Mahmud"];
const FATHERS = ["Abdul Karim", "Mohammad Ali", "Nurul Islam", "Shafiqul Haque", "Aminul Hoque", "Jahangir Alam", "Mostafa Kamal", "Anwar Hossain"];
const STREETS = ["Road 5, House 12", "Block C, Lane 4", "Plot 21, Sector 3", "Holding 88, Ward 9", "House 7, Road 11"];

function randomItem<T>(arr: T[]) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomNID() {
  return Array.from({ length: 13 }, () => Math.floor(Math.random() * 10)).join("");
}

function randomDOB() {
  const y = 1960 + Math.floor(Math.random() * 45);
  const m = String(1 + Math.floor(Math.random() * 12)).padStart(2, "0");
  const d = String(1 + Math.floor(Math.random() * 28)).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function generateVotersFromPdf(fileName: string, count = 25): { voters: Voter[]; area: string } {
  const area = randomItem(SAMPLE_AREAS);
  const voters: Voter[] = Array.from({ length: count }, (_, i) => ({
    id: `${Date.now()}-${i}-${Math.random().toString(36).slice(2, 7)}`,
    name: `${randomItem(FIRST_NAMES)} ${randomItem(LAST_NAMES)}`,
    nid: randomNID(),
    fatherHusbandName: randomItem(FATHERS),
    dateOfBirth: randomDOB(),
    address: `${randomItem(STREETS)}, ${area}`,
    area,
  }));
  return { voters, area };
}

// seed initial data
const seed = (() => {
  const all: Voter[] = [];
  const uploads: UploadRecord[] = [];
  ["voter-list-dhanmondi.pdf", "gulshan-roll.pdf", "mirpur-electoral.pdf"].forEach((f, idx) => {
    const { voters, area } = generateVotersFromPdf(f, 18 + idx * 4);
    all.push(...voters);
    uploads.push({
      id: `seed-${idx}`,
      fileName: f,
      uploadedAt: Date.now() - (idx + 1) * 1000 * 60 * 60 * 6,
      voterCount: voters.length,
      area,
    });
  });
  return { voters: all, uploads };
})();

let state: State = seed;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

export const voterStore = {
  getState: () => state,
  subscribe: (l: () => void) => {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  addUpload(fileName: string) {
    const { voters, area } = generateVotersFromPdf(fileName, 15 + Math.floor(Math.random() * 20));
    const upload: UploadRecord = {
      id: `up-${Date.now()}`,
      fileName,
      uploadedAt: Date.now(),
      voterCount: voters.length,
      area,
    };
    state = {
      voters: [...voters, ...state.voters],
      uploads: [upload, ...state.uploads],
    };
    emit();
    return upload;
  },
};

export function useVoterStore<T>(selector: (s: State) => T): T {
  return useSyncExternalStore(
    voterStore.subscribe,
    () => selector(voterStore.getState()),
    () => selector(voterStore.getState()),
  );
}
