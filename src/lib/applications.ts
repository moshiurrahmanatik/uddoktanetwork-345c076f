import { formatBnDate } from "@/lib/utils";
export type AppStatus =
  | "new"
  | "docs_collected"
  | "submitted_online"
  | "verifying"
  | "approved"
  | "delivered";

export const STATUS_FLOW: AppStatus[] = [
  "new",
  "docs_collected",
  "submitted_online",
  "verifying",
  "approved",
  "delivered",
];

export const STATUS_LABEL: Record<AppStatus, string> = {
  new: "নতুন",
  docs_collected: "কাগজ সংগ্রহ",
  submitted_online: "অনলাইনে জমা",
  verifying: "যাচাই চলছে",
  approved: "অনুমোদিত",
  delivered: "ডেলিভারি",
};

export const STATUS_TONE: Record<AppStatus, string> = {
  new: "bg-muted text-foreground",
  docs_collected: "bg-blue-500/15 text-blue-600 dark:text-blue-400",
  submitted_online: "bg-indigo-500/15 text-indigo-600 dark:text-indigo-400",
  verifying: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
  approved: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
  delivered: "bg-primary/15 text-primary",
};

export const APP_TYPES = [
  { value: "birth_new", label: "জন্মনিবন্ধন (নতুন)" },
  { value: "birth_correction", label: "জন্মনিবন্ধন (সংশোধন)" },
  { value: "nid_new", label: "NID (নতুন)" },
  { value: "nid_correction", label: "NID (সংশোধন)" },
  { value: "nid_reissue", label: "NID (রিইস্যু)" },
  { value: "warish", label: "ওয়ারিশ সনদ" },
  { value: "character", label: "চারিত্রিক সনদ" },
  { value: "citizenship", label: "নাগরিকত্ব সনদ" },
  { value: "trade_license", label: "ট্রেড লাইসেন্স" },
  { value: "trade_license_online", label: "অনলাইন ট্রেড লাইসেন্স" },
  { value: "passport", label: "পাসপোর্ট আবেদন" },
  { value: "e_namjari", label: "ই-নামজারি / ভূমি সেবা" },
  { value: "palli_bidyut", label: "পল্লী বিদ্যুৎ বিল" },
  { value: "bkash_agent", label: "বিকাশ এজেন্ট" },
  { value: "nagad_agent", label: "নগদ এজেন্ট" },
  { value: "rocket_agent", label: "রকেট/উপায় এজেন্ট" },
  { value: "brta", label: "বিআরটিএ / ড্রাইভিং লাইসেন্স" },
  { value: "tin", label: "টিন সার্টিফিকেট" },
  { value: "other", label: "অন্যান্য (কাস্টম)" },
];

export const APP_TYPE_LABEL: Record<string, string> = Object.fromEntries(
  APP_TYPES.map((t) => [t.value, t.label]),
);

export type Application = {
  id: string;
  user_id: string;
  app_type: string;
  custom_type: string | null;
  applicant_name: string;
  applicant_phone: string | null;
  applicant_nid: string | null;
  status: AppStatus;
  customer_fee: number;
  govt_fee: number;
  paid: boolean;
  tracking_no: string | null;
  expected_date: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  customer_id?: string | null;
};

export type LedgerEntry = {
  id: string;
  user_id: string;
  entry_date: string;
  kind: "service" | "expense";
  label: string;
  quantity: number;
  customer_fee: number;
  govt_fee: number;
  expense_amount: number;
  customer_name: string | null;
  customer_phone: string | null;
  paid: boolean;
  due_amount: number;
  application_id: string | null;
  notes: string | null;
  created_at: string;
};

export const bn = (n: number) => n.toLocaleString("bn-BD");
export const bnTk = (n: number) => `৳${bn(Math.round(n))}`;

export type DeliveryAlert = "overdue" | "today" | "soon" | "later" | null;

export function deliveryAlert(expected: string | null, status: AppStatus): DeliveryAlert {
  if (!expected || status === "delivered") return null;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const target = new Date(expected); target.setHours(0, 0, 0, 0);
  const diff = Math.round((target.getTime() - today.getTime()) / 86400000);
  if (diff < 0) return "overdue";
  if (diff === 0) return "today";
  if (diff <= 3) return "soon";
  return "later";
}

export const ALERT_TONE: Record<Exclude<DeliveryAlert, null>, string> = {
  overdue: "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30",
  today: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30",
  soon: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30",
  later: "bg-muted text-muted-foreground border-border",
};

export function alertLabel(a: Exclude<DeliveryAlert, null>, expected: string): string {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const target = new Date(expected); target.setHours(0, 0, 0, 0);
  const diff = Math.round((target.getTime() - today.getTime()) / 86400000);
  if (a === "overdue") return `${bn(Math.abs(diff))} দিন বিলম্ব`;
  if (a === "today") return "আজ ডেলিভারি";
  if (a === "soon") return `${bn(diff)} দিনে ডেলিভারি`;
  return formatBnDate(expected);
}
