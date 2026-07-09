import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const BN_MONTHS = [
  "জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন",
  "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর",
];
const toBn = (s: string | number) =>
  String(s).replace(/[0-9]/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]);

/** Convert any string/number's ASCII digits to Bangla digits. */
export function bnNum(s: string | number | null | undefined): string {
  if (s === null || s === undefined) return "";
  return toBn(s);
}

/** Format a date as "দিন মাস বছর" (e.g. ০৮ জুলাই ২০২৬). Defaults to now. */
export function formatBnDate(input?: string | number | Date | null): string {
  const d = input === undefined || input === null || input === ""
    ? new Date()
    : input instanceof Date ? input : new Date(input);
  if (isNaN(d.getTime())) return "";
  return `${toBn(String(d.getDate()).padStart(2, "0"))} ${BN_MONTHS[d.getMonth()]} ${toBn(d.getFullYear())}`;
}

/** Format a date+time as "দিন মাস বছর, ঘ:ম AM/PM". Defaults to now. */
export function formatBnDateTime(input?: string | number | Date | null): string {
  const d = input === undefined || input === null || input === ""
    ? new Date()
    : input instanceof Date ? input : new Date(input);
  if (isNaN(d.getTime())) return "";
  let h = d.getHours();
  const m = d.getMinutes();
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  const time = `${toBn(String(h).padStart(2, "0"))}:${toBn(String(m).padStart(2, "0"))} ${ampm}`;
  return `${formatBnDate(d)}, ${time}`;
}

/** Bangla month name for a 0-based month index. */
export function bnMonthName(monthIndex: number): string {
  return BN_MONTHS[((monthIndex % 12) + 12) % 12] ?? "";
}

/**
 * Convert UUID (or any string) into a 10-digit numeric receipt/reference number.
 * Uses first 8 hex chars → decimal, zero-padded.
 */
export function formatReceiptNo(id: string | null | undefined): string {
  if (!id) return "";
  const hex = id.replace(/-/g, "").slice(0, 8);
  const n = parseInt(hex, 16);
  if (!isFinite(n)) return "";
  return n.toString().padStart(10, "0");
}

/** Keep only digits (০-৯ are converted to 0-9). */
export function digitsOnly(v: string): string {
  if (!v) return "";
  const bn = "০১২৩৪৫৬৭৮৯";
  return v
    .split("")
    .map((c) => {
      const i = bn.indexOf(c);
      return i >= 0 ? String(i) : c;
    })
    .join("")
    .replace(/[^0-9]/g, "");
}

/**
 * Short 6-digit numeric display code derived from UUID.
 * Stable for the same id, but for display only — DB still uses UUID.
 */
export function shortNumId(id: string | null | undefined): string {
  if (!id) return "";
  const hex = id.replace(/-/g, "").slice(0, 6);
  const n = parseInt(hex, 16);
  if (!isFinite(n)) return "";
  return (n % 1000000).toString().padStart(6, "0");
}

/** Convert ASCII digits to Bengali numerals. */
export function toBnDigits(v: string | number | null | undefined): string {
  if (v === null || v === undefined) return "";
  const map = "০১২৩৪৫৬৭৮৯";
  return String(v).replace(/[0-9]/g, (d) => map[Number(d)]);
}
