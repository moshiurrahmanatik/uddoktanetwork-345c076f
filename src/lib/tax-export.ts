// Excel + PDF export for tax records — used for year-end office reporting.
// Builds a colorful per-year breakdown (Dues / Paid / Balance) so the
// উদ্যোক্তা can hand a single statement to the union office.
import * as XLSX from "xlsx";
import {
  NIKOSH_FONT_CSS, PRINT_FONT_FAMILY, ORG_PRINT_CSS,
  renderOrgPrintHeader, renderOrgPrintFooter,
  buildOrgExcelHeaderRows, datedFileName,
} from "@/lib/org-store";
import type { TaxRecord } from "@/lib/tax-store";

const BN = "০১২৩৪৫৬৭৮৯";
const toBn = (s: string | number) =>
  String(s).replace(/\d/g, (d) => BN[Number(d)] ?? d);
const tk = (n: number) => "৳ " + toBn(Math.round(Number(n) || 0).toLocaleString("en-US"));

// Strip em/en dashes — Nikosh font shows them as garbled Bangla chars.
const clean = (v: unknown) => String(v ?? "").replace(/[—–]/g, "-");
const esc = (v: unknown) =>
  clean(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

// Collect distinct fiscal-year keys across the supplied records.
function collectYears(records: TaxRecord[]): string[] {
  const set = new Set<string>();
  records.forEach((r) => {
    Object.keys(r.yearly_dues ?? {}).forEach((y) => set.add(y));
    Object.keys(r.yearly_paid ?? {}).forEach((y) => set.add(y));
  });
  const sortKey = (s: string) => {
    const m = s.replace(/[০-৯]/g, (d) => String(BN.indexOf(d))).match(/(\d{4})/);
    return m ? parseInt(m[1], 10) : 0;
  };
  return Array.from(set).sort((a, b) => sortKey(a) - sortKey(b));
}

function sumByYear(records: TaxRecord[], years: string[]) {
  const dues: Record<string, number> = {};
  const paid: Record<string, number> = {};
  for (const y of years) { dues[y] = 0; paid[y] = 0; }
  for (const r of records) {
    for (const y of years) {
      dues[y] += Number((r.yearly_dues ?? {})[y]) || 0;
      paid[y] += Number((r.yearly_paid ?? {})[y]) || 0;
    }
  }
  return { dues, paid };
}

export type TaxExportOptions = {
  title?: string;
  scopeLabel?: string;   // e.g. "ওয়ার্ড ১" or "সব ওয়ার্ড"
  onlyPaid?: boolean;    // skip records that have no paid amount
};

// ============== Excel ==============
export function exportTaxExcel(records: TaxRecord[], opts: TaxExportOptions = {}) {
  const title = opts.title ?? "কর আদায় প্রতিবেদন";
  const list = opts.onlyPaid ? records.filter((r) => (Number(r.paid_amount) || 0) > 0) : records;
  const years = collectYears(list);

  const rows = list.map((r, i) => {
    const base: Record<string, unknown> = {
      "ক্রমিক": toBn(i + 1),
      "হোল্ডিং": clean(r.holding_no ?? ""),
      "করদাতার নাম": clean(r.taxpayer_name ?? ""),
      "পিতা/স্বামী": clean(r.father_name ?? ""),
      "ঠিকানা": clean(r.address ?? ""),
      "ওয়ার্ড": clean(r.ward ?? ""),
      "মোবাইল": clean(r.mobile ?? ""),
      "এনআইডি": clean(r.nid ?? ""),
    };
    for (const y of years) {
      const d = Number((r.yearly_dues ?? {})[y]) || 0;
      const p = Number((r.yearly_paid ?? {})[y]) || 0;
      base[`${y} ধার্য`] = d || "";
      base[`${y} আদায়`] = p || "";
      base[`${y} বাকি`] = d - p > 0 ? d - p : "";
    }
    base["মোট ধার্য"] = Number(r.total_tax) || 0;
    base["মোট আদায়"] = Number(r.paid_amount) || 0;
    base["মোট বাকি"] = Number(r.due_amount) || 0;
    return base;
  });

  const totals = sumByYear(list, years);
  const totalRow: Record<string, unknown> = {
    "ক্রমিক": "",
    "হোল্ডিং": "",
    "করদাতার নাম": "সর্বমোট",
    "পিতা/স্বামী": "",
    "ঠিকানা": "",
    "ওয়ার্ড": "",
    "মোবাইল": "",
    "এনআইডি": "",
  };
  for (const y of years) {
    totalRow[`${y} ধার্য`] = totals.dues[y] || "";
    totalRow[`${y} আদায়`] = totals.paid[y] || "";
    totalRow[`${y} বাকি`] = Math.max(0, totals.dues[y] - totals.paid[y]) || "";
  }
  totalRow["মোট ধার্য"] = list.reduce((s, r) => s + (Number(r.total_tax) || 0), 0);
  totalRow["মোট আদায়"] = list.reduce((s, r) => s + (Number(r.paid_amount) || 0), 0);
  totalRow["মোট বাকি"] = list.reduce((s, r) => s + (Number(r.due_amount) || 0), 0);
  rows.push(totalRow);

  const subtitle = `${opts.scopeLabel ?? "সকল রেকর্ড"} · মোট: ${toBn(list.length)} টি · তৈরি: ${new Date().toLocaleString("bn-BD")}`;
  const header = buildOrgExcelHeaderRows(`${title} — ${subtitle}`);
  const ws = XLSX.utils.aoa_to_sheet(header);
  XLSX.utils.sheet_add_json(ws, rows, { origin: `A${header.length + 1}`, skipHeader: false });

  // Column widths — base 8 cols + 3 per year + 3 totals
  const cols = [
    { wch: 8 }, { wch: 12 }, { wch: 22 }, { wch: 20 }, { wch: 24 },
    { wch: 10 }, { wch: 14 }, { wch: 18 },
  ];
  for (let i = 0; i < years.length; i++) cols.push({ wch: 12 }, { wch: 12 }, { wch: 12 });
  cols.push({ wch: 12 }, { wch: 12 }, { wch: 12 });
  ws["!cols"] = cols;

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "কর আদায়");
  XLSX.writeFile(wb, datedFileName(title, "xlsx"));
}

// ============== PDF ==============
export function exportTaxPdf(records: TaxRecord[], opts: TaxExportOptions = {}) {
  const title = opts.title ?? "কর আদায় প্রতিবেদন";
  const list = opts.onlyPaid ? records.filter((r) => (Number(r.paid_amount) || 0) > 0) : records;
  const years = collectYears(list);
  const totals = sumByYear(list, years);

  const grandTotal = list.reduce((s, r) => s + (Number(r.total_tax) || 0), 0);
  const grandPaid = list.reduce((s, r) => s + (Number(r.paid_amount) || 0), 0);
  const grandDue = list.reduce((s, r) => s + (Number(r.due_amount) || 0), 0);

  const yearCols = years
    .map((y) => `<th colspan="3" class="yh">${esc(y)}</th>`)
    .join("");
  const subColsHeader = years
    .map(() => `<th class="sub">ধার্য</th><th class="sub">আদায়</th><th class="sub">বাকি</th>`)
    .join("");

  const bodyRows = list.map((r, i) => {
    const yearCells = years.map((y) => {
      const d = Number((r.yearly_dues ?? {})[y]) || 0;
      const p = Number((r.yearly_paid ?? {})[y]) || 0;
      const bal = d - p;
      const paidCls = p > 0 ? (bal <= 0 ? "ok" : "part") : "";
      return `<td class="num">${d ? tk(d) : "-"}</td><td class="num ${paidCls}">${p ? tk(p) : "-"}</td><td class="num ${bal > 0 ? "bad" : ""}">${bal > 0 ? tk(bal) : "-"}</td>`;
    }).join("");
    return `<tr>
      <td>${toBn(i + 1)}</td>
      <td>${esc(r.holding_no ?? "-")}</td>
      <td><b>${esc(r.taxpayer_name ?? "-")}</b><div class="sm">${esc(r.father_name ?? "")}</div></td>
      <td>${esc(r.address ?? "-")}<div class="sm">${esc(r.ward ?? "")}</div></td>
      ${yearCells}
      <td class="num"><b>${tk(Number(r.total_tax) || 0)}</b></td>
      <td class="num ok"><b>${tk(Number(r.paid_amount) || 0)}</b></td>
      <td class="num bad"><b>${tk(Number(r.due_amount) || 0)}</b></td>
    </tr>`;
  }).join("");

  const totalsCells = years.map((y) => {
    const d = totals.dues[y]; const p = totals.paid[y]; const bal = Math.max(0, d - p);
    return `<td class="num">${d ? tk(d) : "-"}</td><td class="num ok">${p ? tk(p) : "-"}</td><td class="num bad">${bal > 0 ? tk(bal) : "-"}</td>`;
  }).join("");

  const grandSummary = `
    <div class="kpi-grid">
      <div class="kpi kpi-total"><div class="kpi-lbl">মোট রেকর্ড</div><div class="kpi-val">${toBn(list.length)}</div></div>
      <div class="kpi kpi-demand"><div class="kpi-lbl">মোট ধার্য কর</div><div class="kpi-val">${tk(grandTotal)}</div></div>
      <div class="kpi kpi-paid"><div class="kpi-lbl">মোট আদায়</div><div class="kpi-val">${tk(grandPaid)}</div></div>
      <div class="kpi kpi-due"><div class="kpi-lbl">মোট বকেয়া</div><div class="kpi-val">${tk(grandDue)}</div></div>
    </div>`;

  const subtitle = `${opts.scopeLabel ?? "সকল রেকর্ড"} · তৈরি: ${esc(new Date().toLocaleString("bn-BD"))}`;
  const orgHeader = renderOrgPrintHeader();
  const orgFooter = renderOrgPrintFooter(undefined, { signatureCount: 2 });
  const docTitle = datedFileName(title, "pdf").replace(/\.pdf$/, "");

  const w = window.open("", "_blank");
  if (!w) { alert("পপআপ অনুমতি দিন"); return; }
  w.document.write(`<!doctype html><html lang="bn"><head>
  <meta charset="utf-8"/><title>${esc(docTitle)}</title>
  <style>
    ${NIKOSH_FONT_CSS}
    @page { size: A4 landscape; margin: 8mm; }
    *{box-sizing:border-box}
    body{font-family:${PRINT_FONT_FAMILY};color:#0f172a;margin:0;padding:4mm;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    h1{margin:6px 0 2px;font-size:18px;text-align:center;color:#0e3b22;background:linear-gradient(90deg,#ecfdf5,#e0f2fe,#fef3c7);padding:8px 12px;border-radius:10px;border-left:5px solid #16a34a;border-right:5px solid #0ea5e9;font-weight:800}
    .meta{font-size:11px;color:#475569;text-align:center;margin:4px 0 10px}
    .kpi-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:8px 0 12px}
    .kpi{padding:10px 12px;border-radius:10px;border:1px solid #e2e8f0;background:#fff;box-shadow:0 2px 6px -3px rgba(15,23,42,.15)}
    .kpi-lbl{font-size:10px;color:#64748b;font-weight:600;letter-spacing:.4px;text-transform:uppercase}
    .kpi-val{font-size:18px;font-weight:800;margin-top:2px}
    .kpi-total{background:linear-gradient(135deg,#eff6ff,#dbeafe);border-color:#bfdbfe}
    .kpi-total .kpi-val{color:#1e40af}
    .kpi-demand{background:linear-gradient(135deg,#fefce8,#fef3c7);border-color:#fde68a}
    .kpi-demand .kpi-val{color:#92400e}
    .kpi-paid{background:linear-gradient(135deg,#ecfdf5,#d1fae5);border-color:#a7f3d0}
    .kpi-paid .kpi-val{color:#047857}
    .kpi-due{background:linear-gradient(135deg,#fef2f2,#fee2e2);border-color:#fecaca}
    .kpi-due .kpi-val{color:#b91c1c}
    table{width:100%;border-collapse:collapse;font-size:10px;table-layout:auto}
    thead{display:table-header-group}
    th,td{border:1px solid #cbd5e1;padding:4px 5px;text-align:left;vertical-align:top;word-wrap:break-word;overflow-wrap:anywhere}
    thead th{background:linear-gradient(180deg,#0e7c4a,#16a34a);color:#fff;font-weight:700;text-align:center}
    thead th.yh{background:linear-gradient(180deg,#0369a1,#0ea5e9)}
    thead th.sub{background:#0e7c4a;color:#fff;font-weight:600;font-size:9px}
    td.num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
    td.ok{background:#dcfce7;color:#065f46;font-weight:600}
    td.part{background:#fef3c7;color:#92400e;font-weight:600}
    td.bad{background:#fee2e2;color:#991b1b;font-weight:600}
    tbody tr:nth-child(even) td:not(.ok):not(.part):not(.bad){background:#f8fafc}
    .sm{font-size:9px;color:#64748b;margin-top:2px}
    tfoot td{background:linear-gradient(180deg,#fef3c7,#fde68a);font-weight:800;color:#78350f;border-top:2px solid #d97706}
    ${ORG_PRINT_CSS}
    @media print{.noprint{display:none}}
  </style></head><body>
  ${orgHeader}
  <h1>${esc(title)}</h1>
  <div class="meta">${subtitle}</div>
  ${grandSummary}
  <table>
    <thead>
      <tr>
        <th rowspan="2">ক্রমিক</th>
        <th rowspan="2">হোল্ডিং</th>
        <th rowspan="2">করদাতা / পিতা</th>
        <th rowspan="2">ঠিকানা / ওয়ার্ড</th>
        ${yearCols}
        <th rowspan="2">মোট ধার্য</th>
        <th rowspan="2">মোট আদায়</th>
        <th rowspan="2">মোট বকেয়া</th>
      </tr>
      <tr>${subColsHeader}</tr>
    </thead>
    <tbody>${bodyRows || `<tr><td colspan="${4 + years.length * 3 + 3}" style="text-align:center;padding:24px;color:#64748b">কোনো রেকর্ড নেই</td></tr>`}</tbody>
    <tfoot>
      <tr>
        <td colspan="4" style="text-align:right">সর্বমোট</td>
        ${totalsCells}
        <td class="num">${tk(grandTotal)}</td>
        <td class="num">${tk(grandPaid)}</td>
        <td class="num">${tk(grandDue)}</td>
      </tr>
    </tfoot>
  </table>
  ${orgFooter}
  <button class="noprint" onclick="window.print()" style="margin-top:14px;padding:8px 14px">প্রিন্ট / Save as PDF</button>
  <script>setTimeout(()=>window.print(),700);</script>
  </body></html>`);
  w.document.close();
}
