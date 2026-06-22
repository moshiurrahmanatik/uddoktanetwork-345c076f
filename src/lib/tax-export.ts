// Excel + PDF export for tax records — formatted as the traditional
// "ওয়ার্ডভিত্তিক ট্যাক্স আদায় রেজিষ্টার" (ward-wise annual register) used
// by ইউনিয়ন পরিষদ অফিস. Supports two modes:
//   1) Register mode (default): fixed columns + N fiscal years (3/5/7…)
//   2) Template mode: mirror the column order/headers of the uploaded Excel
//      by reading each record.raw keys.
// xlsx is loaded dynamically inside exportTaxExcel to keep it out of the main bundle.
import {
  NIKOSH_FONT_CSS, PRINT_FONT_FAMILY, ORG_PRINT_CSS,
  renderOrgPrintFooter, datedFileName, orgStore,
} from "@/lib/org-store";
import type { TaxRecord } from "@/lib/tax-store";

const BN = "০১২৩৪৫৬৭৮৯";
export const toBn = (s: string | number) =>
  String(s).replace(/\d/g, (d) => BN[Number(d)] ?? d);
const enToBnDigits = (s: string) => s.replace(/\d/g, (d) => BN[Number(d)] ?? d);
const tk = (n: number) =>
  toBn(Math.round(Number(n) || 0).toLocaleString("en-US"));

const clean = (v: unknown) => (v == null ? "" : String(v).replace(/[—–]/g, "-"));
const esc = (v: unknown) =>
  clean(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

// ---------- Fiscal year helpers ----------
export function currentFyStart(): number {
  const d = new Date();
  return d.getMonth() >= 6 ? d.getFullYear() : d.getFullYear() - 1;
}
export function fyLabel(startYear: number): string {
  return `${enToBnDigits(String(startYear))}-${enToBnDigits(String(startYear + 1))}`;
}
export function yearLabels(count: number, startFy?: number): string[] {
  const start = startFy ?? currentFyStart();
  const n = Math.max(1, Math.min(20, Math.floor(count || 5)));
  return Array.from({ length: n }, (_, i) => fyLabel(start + i));
}

function paidForYear(rec: TaxRecord, label: string): number {
  const yp = rec.yearly_paid ?? {};
  if (yp[label] != null) return Number(yp[label]) || 0;
  const en = label.replace(/[০-৯]/g, (d) => String(BN.indexOf(d)));
  if (yp[en] != null) return Number(yp[en]) || 0;
  // Also try matching by leading year only (e.g. "2025-26")
  const startYr = label.match(/^[০-৯]{4}/)?.[0];
  if (startYr) {
    const enYr = startYr.replace(/[০-৯]/g, (d) => String(BN.indexOf(d)));
    for (const k of Object.keys(yp)) {
      if (k.startsWith(startYr) || k.startsWith(enYr)) return Number(yp[k]) || 0;
    }
  }
  return 0;
}

function wardKey(s: string | null | undefined): string {
  if (!s) return "";
  const en = String(s).replace(/[০-৯]/g, (d) => String(BN.indexOf(d)));
  const m = en.match(/\d+/);
  return m ? String(parseInt(m[0], 10)) : String(s);
}
function wardBnDigit(s: string | null | undefined): string {
  const k = wardKey(s);
  return k ? toBn(k).padStart(2, "০") : "—";
}
export function groupByWard(records: TaxRecord[]): Array<{ ward: string; items: TaxRecord[] }> {
  const map = new Map<string, TaxRecord[]>();
  for (const r of records) {
    const k = wardKey(r.ward) || "—";
    if (!map.has(k)) map.set(k, []);
    map.get(k)!.push(r);
  }
  const keys = Array.from(map.keys()).sort((a, b) => (parseInt(a) || 0) - (parseInt(b) || 0));
  return keys.map((k) => ({ ward: k, items: map.get(k)! }));
}

function orgTitleLines(): { line1: string; line2: string } {
  const o = orgStore.get();
  const name = o.name || (o.union ? `${o.union} ইউনিয়ন পরিষদ` : "");
  const upa = o.upazila ? `উপজেলাঃ-${o.upazila}` : "";
  const dis = o.district ? `জেলাঃ-${o.district}` : "";
  return { line1: name, line2: [upa, dis].filter(Boolean).join(", ") };
}
function wardRegisterTitle(ward: string): string {
  return `${wardBnDigit(ward)} নং ওয়ার্ডের ট্যাক্স আদায় রেজিষ্টার`;
}

export type TaxExportOptions = {
  title?: string;
  scopeLabel?: string;
  onlyPaid?: boolean;
  /** Number of fiscal-year columns (default 5) */
  yearCount?: number;
  /** First fiscal year (calendar year start, e.g. 2025). Defaults to current. */
  yearStart?: number;
  /** Mirror the uploaded Excel's column order/headers from record.raw */
  useTemplate?: boolean;
};

// ---------- Template-mode column derivation ----------
function deriveTemplateColumns(records: TaxRecord[]): string[] {
  const seen = new Set<string>();
  const cols: string[] = [];
  for (const r of records) {
    const raw = (r.raw ?? {}) as Record<string, unknown>;
    for (const k of Object.keys(raw)) {
      if (!k) continue;
      if (!seen.has(k)) { seen.add(k); cols.push(k); }
    }
    if (cols.length >= 40) break; // safety cap
  }
  return cols;
}
function templateCell(r: TaxRecord, col: string): string {
  const raw = (r.raw ?? {}) as Record<string, unknown>;
  const v = raw[col];
  if (v == null || v === "") return "";
  return clean(v);
}

// ============== Excel ==============
export async function exportTaxExcel(records: TaxRecord[], opts: TaxExportOptions = {}) {
  const XLSX = await import("xlsx");
  const list = opts.onlyPaid ? records.filter((r) => (Number(r.paid_amount) || 0) > 0) : records;
  const groups = groupByWard(list);
  const years = yearLabels(opts.yearCount ?? 5, opts.yearStart);
  const templateCols = opts.useTemplate ? deriveTemplateColumns(list) : null;
  const wb = XLSX.utils.book_new();
  const { line1, line2 } = orgTitleLines();

  const renderSheet = (ward: string, items: TaxRecord[]) => {
    const aoa: (string | number)[][] = [];
    if (line1) aoa.push([line1]);
    if (line2) aoa.push([line2]);
    aoa.push([wardRegisterTitle(ward)]);
    aoa.push([]);

    let header: string[];
    if (templateCols && templateCols.length > 0) {
      header = templateCols;
    } else {
      header = ["ক্রমিক নং", "করদাতার নাম", "পিতার নাম", "গ্রাম", "হোল্ডিং নং", "বার্ষিক কর", "বকেয়া", ...years];
    }
    aoa.push(header);

    items.forEach((r, i) => {
      if (templateCols && templateCols.length > 0) {
        aoa.push(templateCols.map((c) => templateCell(r, c)));
      } else {
        const yearCells = years.map((y) => paidForYear(r, y) || "");
        aoa.push([
          toBn(i + 1),
          clean(r.taxpayer_name),
          clean(r.father_name),
          clean(r.address),
          clean(r.holding_no),
          Number(r.total_tax) || "",
          Number(r.due_amount) || "",
          ...yearCells,
        ]);
      }
    });

    const ws = XLSX.utils.aoa_to_sheet(aoa);
    const lastCol = header.length - 1;
    ws["!merges"] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: lastCol } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: lastCol } },
      { s: { r: 2, c: 0 }, e: { r: 2, c: lastCol } },
    ];
    ws["!cols"] = header.map((h) => ({ wch: Math.max(10, Math.min(28, h.length + 4)) }));
    return ws;
  };

  if (groups.length === 0) {
    XLSX.utils.book_append_sheet(wb, renderSheet("", []), "খালি");
  } else {
    for (const g of groups) {
      const sheetName = `WARD- ${wardKey(g.ward) || "?"}`.slice(0, 31);
      XLSX.utils.book_append_sheet(wb, renderSheet(g.ward, g.items), sheetName);
    }
  }

  const fname = opts.title ?? "ট্যাক্স_আদায়_রেজিষ্টার";
  XLSX.writeFile(wb, datedFileName(fname, "xlsx"));
}

// ============== PDF section HTML (also used for preview) ==============
export function renderTaxSectionHtml(
  ward: string,
  items: TaxRecord[],
  opts: TaxExportOptions = {},
  idx = 0,
  templateColsOverride?: string[] | null,
): string {
  const { line1, line2 } = orgTitleLines();
  const years = yearLabels(opts.yearCount ?? 5, opts.yearStart);
  const templateCols = templateColsOverride !== undefined
    ? templateColsOverride
    : (opts.useTemplate ? deriveTemplateColumns(items) : null);

  let theadHtml: string;
  let bodyHtml: string;
  let colCount: number;

  if (templateCols && templateCols.length > 0) {
    theadHtml = `<tr>${templateCols.map((c) => `<th>${esc(c)}</th>`).join("")}</tr>`;
    colCount = templateCols.length;
    bodyHtml = items.map((r) => {
      const cells = templateCols.map((c) => `<td>${esc(templateCell(r, c)) || "—"}</td>`).join("");
      return `<tr>${cells}</tr>`;
    }).join("");
  } else {
    const yearHeads = years.map((y) => `<th>${esc(y)}</th>`).join("");
    theadHtml = `<tr>
      <th style="width:6%">ক্রমিক নং</th>
      <th style="width:16%">করদাতার নাম</th>
      <th style="width:14%">পিতার নাম</th>
      <th style="width:11%">গ্রাম</th>
      <th style="width:8%">হোল্ডিং নং</th>
      <th style="width:9%">বার্ষিক কর</th>
      <th style="width:9%">বকেয়া</th>
      ${yearHeads}
    </tr>`;
    colCount = 7 + years.length;
    bodyHtml = items.map((r, i) => {
      const yearCells = years.map((y) => {
        const v = paidForYear(r, y);
        return `<td class="num">${v ? tk(v) : "—"}</td>`;
      }).join("");
      return `<tr>
        <td class="ctr">${toBn(i + 1)}</td>
        <td>${esc(r.taxpayer_name) || "—"}</td>
        <td>${esc(r.father_name) || "—"}</td>
        <td>${esc(r.address) || "—"}</td>
        <td class="ctr">${esc(r.holding_no) || "—"}</td>
        <td class="num">${(Number(r.total_tax) || 0) ? tk(r.total_tax) : "—"}</td>
        <td class="num">${(Number(r.due_amount) || 0) ? tk(r.due_amount) : "—"}</td>
        ${yearCells}
      </tr>`;
    }).join("");
  }

  return `
    <section class="ward-section ${idx > 0 ? "page-break" : ""}">
      <div class="title-block">
        ${line1 ? `<div class="t1">${esc(line1)}</div>` : ""}
        ${line2 ? `<div class="t2">${esc(line2)}</div>` : ""}
        <div class="t3">${esc(wardRegisterTitle(ward))}</div>
      </div>
      <table>
        <thead>${theadHtml}</thead>
        <tbody>${bodyHtml || `<tr><td colspan="${colCount}" class="ctr" style="padding:20px;color:#666">কোনো রেকর্ড নেই</td></tr>`}</tbody>
      </table>
    </section>
  `;
}

export const TAX_PRINT_CSS = `
  *{box-sizing:border-box}
  .title-block{text-align:center;margin:0 0 8px}
  .t1{font-size:16px;font-weight:800}
  .t2{font-size:12px;margin-top:2px}
  .t3{font-size:14px;font-weight:700;margin-top:4px;text-decoration:underline}
  table{width:100%;border-collapse:collapse;font-size:11px;table-layout:fixed}
  thead{display:table-header-group}
  th,td{border:1px solid #000;padding:4px 5px;vertical-align:middle;word-wrap:break-word;overflow-wrap:anywhere}
  th{background:#f0f0f0;font-weight:700;text-align:center}
  td.num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
  td.ctr{text-align:center}
  tbody tr{page-break-inside:avoid}
  .page-break{page-break-before:always}
  .ward-section{margin-bottom:12px}
`;

// ============== PDF — print window ==============
export function exportTaxPdf(records: TaxRecord[], opts: TaxExportOptions = {}) {
  const list = opts.onlyPaid ? records.filter((r) => (Number(r.paid_amount) || 0) > 0) : records;
  const groups = groupByWard(list);
  const docTitle = datedFileName(opts.title ?? "ট্যাক্স_আদায়_রেজিষ্টার", "pdf").replace(/\.pdf$/, "");
  const orgFooter = renderOrgPrintFooter(undefined, { signatureCount: 2 });
  const templateCols = opts.useTemplate ? deriveTemplateColumns(list) : null;

  const sectionsHtml = groups.length === 0
    ? renderTaxSectionHtml("", [], opts, 0, templateCols)
    : groups.map((g, i) => renderTaxSectionHtml(g.ward, g.items, opts, i, templateCols)).join("");

  const w = window.open("", "_blank");
  if (!w) { alert("পপআপ অনুমতি দিন"); return; }
  w.document.write(`<!doctype html><html lang="bn"><head>
  <meta charset="utf-8"/><title>${esc(docTitle)}</title>
  <style>
    ${NIKOSH_FONT_CSS}
    @page { size: A4 landscape; margin: 10mm; }
    body{font-family:${PRINT_FONT_FAMILY};color:#000;margin:0;padding:4mm;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    ${TAX_PRINT_CSS}
    ${ORG_PRINT_CSS}
    @media print{.noprint{display:none}}
  </style></head><body>
  ${sectionsHtml}
  ${orgFooter}
  <button class="noprint" onclick="window.print()" style="margin-top:14px;padding:8px 14px">প্রিন্ট / Save as PDF</button>
  <script>setTimeout(()=>window.print(),700);</script>
  </body></html>`);
  w.document.close();
}
