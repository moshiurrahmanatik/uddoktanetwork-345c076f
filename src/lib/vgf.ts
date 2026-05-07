// VGF utilities — Bangla numerals, fiscal year, status labels.

export const WARDS = ["১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"] as const;
export type Ward = (typeof WARDS)[number];

const BN = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
export function toBn(n: number | string): string {
  return String(n).replace(/\d/g, (d) => BN[+d]);
}
export function bnToEn(s: string): string {
  return (s ?? "").replace(/[০-৯]/g, (d) => String(BN.indexOf(d)));
}

export type ProgramStatus = "draft" | "active" | "completed";
export const STATUS_LABELS: Record<ProgramStatus, string> = {
  draft: "খসড়া",
  active: "সক্রিয়",
  completed: "সমাপ্ত",
};
export const STATUS_TONE: Record<ProgramStatus, string> = {
  draft: "bg-muted text-foreground",
  active: "bg-success/15 text-success",
  completed: "bg-destructive/10 text-destructive",
};

export type WardLimits = Record<string, number>;

export type VgfProgram = {
  id: string;
  user_id: string;
  name: string;
  fiscal_year: string | null;
  status: ProgramStatus;
  description: string | null;
  ward_limits: WardLimits;
  created_at: string;
  updated_at: string;
};

export type VgfBeneficiary = {
  id: string;
  program_id: string;
  user_id: string;
  token_no: number;
  name: string;
  parent_name: string | null;
  village: string | null;
  ward: string;
  date_of_birth: string | null;
  nid: string | null;
  distributed: boolean;
  distributed_at: string | null;
  created_at: string;
  updated_at: string;
};
