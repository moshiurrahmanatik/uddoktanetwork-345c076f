// Organization + officials info used in print/PDF outputs.
// Stored in localStorage so each user customizes their own.
import { useSyncExternalStore } from "react";

export type Official = {
  id: string;
  name: string;
  designation: string; // চেয়ারম্যান, সচিব, মেয়র, ইউএনও, ইত্যাদি
  phone?: string;
};

export type OrgInfo = {
  name: string;            // প্রতিষ্ঠানের নাম
  address: string;
  union: string;
  upazila: string;
  district: string;
  phone: string;
  email: string;
  website: string;
  logoUrl: string;         // optional
  printHeader: string;     // top line above title in print
  printFooter: string;     // bottom line in print
  officials: Official[];
  includeInExports: boolean; // PDF/Excel এ প্রতিষ্ঠানের তথ্য দেখাবে কিনা
};

const DEFAULTS: OrgInfo = {
  name: "",
  address: "",
  union: "",
  upazila: "",
  district: "",
  phone: "",
  email: "",
  website: "",
  logoUrl: "",
  printHeader: "",
  printFooter: "",
  officials: [],
  includeInExports: true,
};

const KEY = "udc:org-info:v1";

let state: OrgInfo = DEFAULTS;
const listeners = new Set<() => void>();
let hydrated = false;

function hydrate() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) state = { ...DEFAULTS, ...JSON.parse(raw) };
  } catch { /* ignore */ }
}

function persist() {
  if (typeof window === "undefined") return;
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* ignore */ }
}

export const orgStore = {
  get: () => { hydrate(); return state; },
  set: (patch: Partial<OrgInfo>) => {
    hydrate();
    state = { ...state, ...patch };
    persist();
    listeners.forEach((l) => l());
  },
  upsertOfficial: (o: Official) => {
    hydrate();
    const idx = state.officials.findIndex((x) => x.id === o.id);
    const next = [...state.officials];
    if (idx >= 0) next[idx] = o; else next.push(o);
    state = { ...state, officials: next };
    persist();
    listeners.forEach((l) => l());
  },
  removeOfficial: (id: string) => {
    hydrate();
    state = { ...state, officials: state.officials.filter((o) => o.id !== id) };
    persist();
    listeners.forEach((l) => l());
  },
  subscribe: (l: () => void) => { hydrate(); listeners.add(l); return () => listeners.delete(l); },
};

export function useOrg(): OrgInfo {
  return useSyncExternalStore(orgStore.subscribe, () => orgStore.get(), () => DEFAULTS);
}

// ---- Print helpers (shared by all PDF/print exports) ----

/**
 * Bornomala font CSS — same font as used in the main website UI.
 * Loaded with absolute URLs so print/PDF windows can resolve the @font-face files.
 */
export const NIKOSH_FONT_CSS = `
@font-face{font-family:'Bornomala';src:url('https://banglawebfonts.pages.dev/fonts/bornomala/bornomala-regular.woff2') format('woff2');font-weight:400;font-style:normal;font-display:swap}
@font-face{font-family:'Bornomala';src:url('https://banglawebfonts.pages.dev/fonts/bornomala/bornomala-bold.woff2') format('woff2');font-weight:700;font-style:normal;font-display:swap}
`;

export const PRINT_FONT_FAMILY = `'Bornomala', 'Noto Sans Bengali', 'SolaimanLipi', system-ui, sans-serif`;


/** HTML for the standard print header (org name + address line). */
export function renderOrgPrintHeader(org: OrgInfo = orgStore.get()): string {
  if (!org.includeInExports) return "";
  if (!org.name && !org.printHeader) return "";
  const parts = [org.union && `${org.union} ইউনিয়ন`, org.upazila, org.district].filter(Boolean).join(", ");
  return `
    <div class="org-header">
      ${org.logoUrl ? `<img src="${escAttr(org.logoUrl)}" alt="logo" class="org-logo"/>` : ""}
      <div class="org-h-text">
        ${org.printHeader ? `<div class="org-pre">${escHtml(org.printHeader)}</div>` : ""}
        ${org.name ? `<div class="org-name">${escHtml(org.name)}</div>` : ""}
        ${parts ? `<div class="org-sub">${escHtml(parts)}</div>` : ""}
        ${(org.phone || org.email) ? `<div class="org-sub">${[org.phone, org.email].filter(Boolean).map(escHtml).join(" · ")}</div>` : ""}
      </div>
    </div>
  `;
}

/** HTML for the standard print footer (officials signature blocks + footer text). */
export function renderOrgPrintFooter(org: OrgInfo = orgStore.get(), opts?: { signatureCount?: number }): string {
  if (!org.includeInExports) return "";
  const n = Math.max(0, opts?.signatureCount ?? Math.min(3, org.officials.length));
  const sigs = org.officials.slice(0, n).map((o) => `
    <div class="sig-block">
      <div class="sig-line"></div>
      <div class="sig-name">${escHtml(o.name)}</div>
      <div class="sig-role">${escHtml(o.designation)}</div>
    </div>
  `).join("");
  return `
    ${sigs ? `<div class="sig-row">${sigs}</div>` : ""}
    ${org.printFooter ? `<div class="org-footer">${escHtml(org.printFooter)}</div>` : ""}
  `;
}

export const ORG_PRINT_CSS = `
  .org-header { display:flex; align-items:center; gap:12px; padding:10px 14px; margin-bottom:12px; border-radius:10px; background:linear-gradient(135deg,#0e7c4a 0%,#16a34a 45%,#0ea5e9 100%); color:#fff; box-shadow:0 2px 0 rgba(0,0,0,0.08); -webkit-print-color-adjust:exact; print-color-adjust:exact; }
  .org-logo { width:56px; height:56px; object-fit:contain; background:#fff; border-radius:8px; padding:4px; }
  .org-h-text { flex:1; text-align:center; }
  .org-pre { font-size:11px; color:#e6fff2; opacity:.95; }
  .org-name { font-size:19px; font-weight:800; color:#fff; letter-spacing:.3px; }
  .org-sub { font-size:11px; color:#eafff4; }
  .sig-row { margin-top:36px; display:flex; justify-content:space-around; gap:12px; }
  .sig-block { text-align:center; min-width:140px; }
  .sig-line { border-top:1.5px solid #0e7c4a; margin-bottom:4px; padding-top:24px; }
  .sig-name { font-weight:700; font-size:12px; color:#0e3b22; }
  .sig-role { font-size:11px; color:#16a34a; }
  .org-footer { margin-top:14px; padding:8px 10px; border-radius:8px; background:linear-gradient(90deg,#ecfdf5,#e0f2fe); text-align:center; font-size:11px; color:#0f3b22; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
`;

function escHtml(s: string) {
  return String(s ?? "")
    .replace(/[—–]/g, "-")
    .replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}
function escAttr(s: string) { return escHtml(s); }

/** Standard dated filename for exports — `{slug}_{YYYY-MM-DD}.{ext}` */
export function datedFileName(title: string, ext: "xlsx" | "pdf" | "csv" = "xlsx"): string {
  const d = new Date();
  const stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const slug = String(title).replace(/[^\p{L}\p{N}_-]+/gu, "_").replace(/^_+|_+$/g, "").slice(0, 80) || "export";
  return `${slug}_${stamp}.${ext}`;
}

/** Build Excel header rows (AOA) to prepend before data — includes org name, address line, contact. */
export function buildOrgExcelHeaderRows(title?: string, org: OrgInfo = orgStore.get()): string[][] {
  const rows: string[][] = [];
  if (!org.includeInExports) return rows;
  if (org.printHeader) rows.push([org.printHeader]);
  if (org.name) rows.push([org.name]);
  const addr = [org.union && `${org.union} ইউনিয়ন`, org.upazila, org.district].filter(Boolean).join(", ");
  if (addr) rows.push([addr]);
  const contact = [org.phone, org.email, org.website].filter(Boolean).join(" · ");
  if (contact) rows.push([contact]);
  if (title) rows.push([title]);
  if (rows.length) rows.push([""]); // spacer
  return rows;
}
