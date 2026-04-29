// Simple in-memory voter store with simulated PDF extraction (Bengali + English)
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
};

const AREAS: Array<{ en: string; bn: string }> = [
  { en: "Dhanmondi-12", bn: "ধানমন্ডি-১২" },
  { en: "Gulshan-2", bn: "গুলশান-২" },
  { en: "Mirpur-10", bn: "মিরপুর-১০" },
  { en: "Uttara Sector-7", bn: "উত্তরা সেক্টর-৭" },
  { en: "Banani-11", bn: "বনানী-১১" },
  { en: "Mohammadpur", bn: "মোহাম্মদপুর" },
  { en: "Old Dhaka", bn: "পুরান ঢাকা" },
  { en: "Tejgaon", bn: "তেজগাঁও" },
];

const MALE_NAMES: Array<{ en: string; bn: string }> = [
  { en: "Rahim Uddin", bn: "রহিম উদ্দিন" },
  { en: "Karim Hossain", bn: "করিম হোসেন" },
  { en: "Tanvir Ahmed", bn: "তানভীর আহমেদ" },
  { en: "Imran Khan", bn: "ইমরান খান" },
  { en: "Jamal Mia", bn: "জামাল মিয়া" },
  { en: "Hasan Mahmud", bn: "হাসান মাহমুদ" },
  { en: "Mehedi Hasan", bn: "মেহেদী হাসান" },
  { en: "Shahidul Islam", bn: "শহীদুল ইসলাম" },
  { en: "Nazmul Huda", bn: "নাজমুল হুদা" },
  { en: "Abdullah Al Mamun", bn: "আব্দুল্লাহ আল মামুন" },
  { en: "Rafiqul Islam", bn: "রফিকুল ইসলাম" },
  { en: "Mizanur Rahman", bn: "মিজানুর রহমান" },
];

const FEMALE_NAMES: Array<{ en: string; bn: string }> = [
  { en: "Sadia Akter", bn: "সাদিয়া আক্তার" },
  { en: "Nusrat Jahan", bn: "নুসরাত জাহান" },
  { en: "Fatima Begum", bn: "ফাতিমা বেগম" },
  { en: "Ayesha Siddiqua", bn: "আয়েশা সিদ্দিকা" },
  { en: "Sabrina Sultana", bn: "সাবরিনা সুলতানা" },
  { en: "Rumana Khatun", bn: "রুমানা খাতুন" },
  { en: "Tasnim Ara", bn: "তাসনিম আরা" },
  { en: "Marjana Islam", bn: "মারজানা ইসলাম" },
  { en: "Shahana Parvin", bn: "শাহানা পারভীন" },
  { en: "Rehana Akhtar", bn: "রেহানা আখতার" },
];

const FATHERS: Array<{ en: string; bn: string }> = [
  { en: "Abdul Karim", bn: "আব্দুল করিম" },
  { en: "Mohammad Ali", bn: "মোহাম্মদ আলী" },
  { en: "Nurul Islam", bn: "নূরুল ইসলাম" },
  { en: "Shafiqul Haque", bn: "শফিকুল হক" },
  { en: "Aminul Hoque", bn: "আমিনুল হক" },
  { en: "Jahangir Alam", bn: "জাহাঙ্গীর আলম" },
  { en: "Mostafa Kamal", bn: "মোস্তফা কামাল" },
  { en: "Anwar Hossain", bn: "আনোয়ার হোসেন" },
];

const MOTHERS: Array<{ en: string; bn: string }> = [
  { en: "Rokeya Begum", bn: "রোকেয়া বেগম" },
  { en: "Salma Khatun", bn: "সালমা খাতুন" },
  { en: "Hasina Akter", bn: "হাসিনা আক্তার" },
  { en: "Jahanara Begum", bn: "জাহানারা বেগম" },
  { en: "Momtaz Begum", bn: "মমতাজ বেগম" },
  { en: "Sufia Khatun", bn: "সুফিয়া খাতুন" },
];

const STREETS: Array<{ en: string; bn: string }> = [
  { en: "Road 5, House 12", bn: "রোড ৫, বাড়ি ১২" },
  { en: "Block C, Lane 4", bn: "ব্লক সি, লেন ৪" },
  { en: "Plot 21, Sector 3", bn: "প্লট ২১, সেক্টর ৩" },
  { en: "Holding 88, Ward 9", bn: "হোল্ডিং ৮৮, ওয়ার্ড ৯" },
  { en: "House 7, Road 11", bn: "বাড়ি ৭, রোড ১১" },
];

const OCCUPATIONS = ["Service", "Business", "Teacher", "Student", "Housewife", "Farmer", "Engineer", "Doctor"];

function pick<T>(arr: T[]): T {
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

let serialCounter = 1;

const WARDS: Array<{ en: string; bn: string }> = [
  { en: "Ward 1", bn: "ওয়ার্ড ১" },
  { en: "Ward 2", bn: "ওয়ার্ড ২" },
  { en: "Ward 3", bn: "ওয়ার্ড ৩" },
  { en: "Ward 4", bn: "ওয়ার্ড ৪" },
  { en: "Ward 5", bn: "ওয়ার্ড ৫" },
];

const CENTERS: Array<{ en: string; bn: string }> = [
  { en: "Govt. Primary School", bn: "সরকারি প্রাথমিক বিদ্যালয়" },
  { en: "City High School", bn: "সিটি উচ্চ বিদ্যালয়" },
  { en: "Community Center", bn: "কমিউনিটি সেন্টার" },
  { en: "Model College", bn: "মডেল কলেজ" },
  { en: "Town Hall", bn: "টাউন হল" },
];

export function generateVotersFromPdf(fileName: string, count = 25): { voters: Voter[]; area: string } {
  const area = pick(AREAS);
  const voters: Voter[] = Array.from({ length: count }, (_, i) => {
    const gender: "Male" | "Female" = Math.random() > 0.5 ? "Male" : "Female";
    const nm = gender === "Male" ? pick(MALE_NAMES) : pick(FEMALE_NAMES);
    const father = pick(FATHERS);
    const mother = pick(MOTHERS);
    const street = pick(STREETS);
    const ward = pick(WARDS);
    const center = pick(CENTERS);
    return {
      id: `${Date.now()}-${i}-${Math.random().toString(36).slice(2, 7)}`,
      serial: serialCounter++,
      name: nm.en,
      nameBn: nm.bn,
      nid: randomNID(),
      fatherHusbandName: father.en,
      fatherHusbandNameBn: father.bn,
      motherName: mother.en,
      motherNameBn: mother.bn,
      dateOfBirth: randomDOB(),
      gender,
      occupation: pick(OCCUPATIONS),
      address: `${street.en}, ${area.en}`,
      addressBn: `${street.bn}, ${area.bn}`,
      area: area.en,
      areaBn: area.bn,
      ward: ward.en,
      wardBn: ward.bn,
      votingCenter: `${center.en} - ${area.en}`,
      votingCenterBn: `${center.bn} - ${area.bn}`,
      sourceFile: fileName,
    };
  });
  return { voters, area: area.en };
}

const seed = (() => {
  const all: Voter[] = [];
  const uploads: UploadRecord[] = [];
  ["voter-list-dhanmondi.pdf", "gulshan-roll.pdf", "mirpur-electoral.pdf"].forEach((f, idx) => {
    const { voters, area } = generateVotersFromPdf(f, 22 + idx * 6);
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
    const { voters, area } = generateVotersFromPdf(fileName, 18 + Math.floor(Math.random() * 22));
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
