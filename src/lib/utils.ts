import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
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
