// Government certificate presets for common record types.
// Each helper builds CertificateData and opens the preview window.
import { printGovtCertificate, type CertificateData } from "@/lib/certificate-template";

const today = () => new Date().toLocaleDateString("bn-BD", { day: "numeric", month: "long", year: "numeric" });
const refNo = (prefix: string) => {
  const d = new Date();
  const yy = d.getFullYear().toString().slice(-2);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const rnd = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}/${yy}${mm}/${rnd}`;
};

export type VoterRec = {
  name?: string | null; nid?: string | null; father_name?: string | null;
  mother_name?: string | null; date_of_birth?: string | null; address?: string | null;
  area?: string | null; serial?: string | null; occupation?: string | null;
};

export function previewVoterCertificate(v: VoterRec) {
  const data: CertificateData = {
    title: "ভোটার প্রত্যয়ন পত্র",
    refNo: refNo("VOTER"),
    date: today(),
    recipientName: v.name || "—",
    recipientNid: v.nid || undefined,
    recipientFather: v.father_name || undefined,
    recipientMother: v.mother_name || undefined,
    recipientAddress: v.address || undefined,
    fields: [
      { label: "জন্ম তারিখ", value: v.date_of_birth || undefined },
      { label: "ভোটার এলাকা", value: v.area || undefined },
      { label: "সিরিয়াল নং", value: v.serial || undefined },
      { label: "পেশা", value: v.occupation || undefined },
    ].filter((f) => f.value),
    body:
      `এই মর্মে প্রত্যয়ন করা যাইতেছে যে, উপরোক্ত ব্যক্তি আমার ইউনিয়নের একজন স্থায়ী বাসিন্দা এবং বাংলাদেশের ভোটার তালিকায় তাহার নাম অন্তর্ভুক্ত রহিয়াছে। আমার জানামতে তিনি একজন সৎ ও আইন মান্যকারী নাগরিক। তাহার সর্বাঙ্গীণ মঙ্গল ও উন্নতি কামনা করি।`,
    footerNote: "এই প্রত্যয়ন পত্রটি সরকারি/বেসরকারি কাজে ব্যবহারের জন্য ইস্যু করা হইল।",
  };
  printGovtCertificate(data);
}

export type BirthRec = {
  name?: string | null; nid?: string | null; brn?: string | null;
  parent_name?: string | null; father_name?: string | null; mother_name?: string | null;
  date_of_birth?: string | null; gender?: string | null;
  ward?: string | null; address?: string | null;
};

export function previewBirthCertificate(b: BirthRec) {
  const father = b.father_name || b.parent_name || undefined;
  const data: CertificateData = {
    title: "জন্ম নিবন্ধন সনদ",
    refNo: refNo("BRN"),
    date: today(),
    recipientName: b.name || "—",
    recipientNid: b.brn || b.nid || undefined,
    recipientFather: father,
    recipientMother: b.mother_name || undefined,
    recipientAddress: b.address || undefined,
    fields: [
      { label: "জন্ম তারিখ", value: b.date_of_birth || undefined },
      { label: "লিঙ্গ", value: b.gender || undefined },
      { label: "ওয়ার্ড", value: b.ward || undefined },
    ].filter((f) => f.value),
    body:
      `এই মর্মে প্রত্যয়ন করা যাইতেছে যে, উপরোক্ত তথ্য অনুযায়ী নামধারী ব্যক্তির জন্ম সংক্রান্ত তথ্যাবলী জন্ম ও মৃত্যু নিবন্ধন আইন, ২০০৪ অনুযায়ী যথাযথভাবে নিবন্ধিত হইয়াছে। এই সনদ সরকারি/বেসরকারি প্রয়োজনে ব্যবহারের জন্য ইস্যু করা হইল।`,
    footerNote: "Birth & Death Registration Act, 2004",
  };
  printGovtCertificate(data);
}

export type CitizenRec = {
  name?: string | null; nid?: string | null; father_name?: string | null;
  mother_name?: string | null; date_of_birth?: string | null;
  address?: string | null; ward?: string | null; occupation?: string | null;
};

export function previewCitizenshipCertificate(c: CitizenRec) {
  const data: CertificateData = {
    title: "নাগরিকত্ব সনদ",
    refNo: refNo("CITIZEN"),
    date: today(),
    recipientName: c.name || "—",
    recipientNid: c.nid || undefined,
    recipientFather: c.father_name || undefined,
    recipientMother: c.mother_name || undefined,
    recipientAddress: c.address || undefined,
    fields: [
      { label: "জন্ম তারিখ", value: c.date_of_birth || undefined },
      { label: "ওয়ার্ড", value: c.ward || undefined },
      { label: "পেশা", value: c.occupation || undefined },
    ].filter((f) => f.value),
    body:
      `এই মর্মে প্রত্যয়ন করা যাইতেছে যে, উপরোক্ত ব্যক্তি জন্মসূত্রে বাংলাদেশের একজন নাগরিক এবং আমার ইউনিয়নের স্থায়ী বাসিন্দা। আমার জানামতে তিনি কোনো রাষ্ট্র বা সমাজবিরোধী কর্মকাণ্ডে জড়িত নন। তাহার সর্বাঙ্গীণ মঙ্গল ও উন্নতি কামনা করি।`,
    footerNote: "এই সনদটি সরকারি/বেসরকারি কাজে ব্যবহারের জন্য ইস্যু করা হইল।",
  };
  printGovtCertificate(data);
}
