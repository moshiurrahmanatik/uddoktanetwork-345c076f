// Printable tax receipt / holding card with QR code.
// Supports 80mm thermal & A4 paper, optional yearly-dues table, multi-print,
// and a "save as PDF" mode (no auto-print trigger).
import QRCode from "qrcode";
import {
  NIKOSH_FONT_CSS, PRINT_FONT_FAMILY, ORG_PRINT_CSS,
  renderOrgPrintHeader, orgStore,
} from "@/lib/org-store";
import type { TaxRecord } from "@/lib/tax-store";
import { formatReceiptNo } from "@/lib/utils";

export type PaperWidth = "80mm" | "a5" | "a4";
export type PrintMode = "print" | "download";

export type TaxReceiptOptions = {
  paperWidth?: PaperWidth;        // default "80mm"
  showYearlyDues?: boolean;       // default true
  mode?: PrintMode;               // default "print" (auto window.print)
  annualYear?: string;            // override fiscal year for "annual tax" + totals
};

function esc(s: unknown) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}

const bn = (n: number | string) => Number(n || 0).toLocaleString("bn-BD");
const bnTk = (n: number | string) => "৳ " + bn(n);

async function buildReceiptBody(r: TaxRecord, opts: Required<TaxReceiptOptions>): Promise<string> {
  const verifyUrl = `${window.location.origin}/verify/${r.id}`;
  let qrDataUrl = "";
  try {
    qrDataUrl = await QRCode.toDataURL(verifyUrl, { width: 220, margin: 1 });
  } catch { /* ignore */ }

  const yearly = (r.yearly_dues ?? {}) as Record<string, number>;
  const yearlyPaid = (r.yearly_paid ?? {}) as Record<string, number>;
  const yearKeys = Array.from(new Set([...Object.keys(yearly), ...Object.keys(yearlyPaid)]))
    .filter((k) => (Number(yearly[k]) || 0) > 0 || (Number(yearlyPaid[k]) || 0) > 0);

  const selYear = opts.annualYear || r.year || "";
  const hasSel = !!selYear && (Number(yearly[selYear]) > 0 || Number(yearlyPaid[selYear]) > 0);

  // If a fiscal year is selected, totals reflect that year only; otherwise overall record totals.
  const total = hasSel
    ? Number(yearly[selYear]) || 0
    : Number(r.total_tax) || 0;
  const paid = hasSel
    ? Number(yearlyPaid[selYear]) || 0
    : Number(r.paid_amount) || 0;
  const due = hasSel
    ? Math.max(0, total - paid)
    : (Number(r.due_amount) || Math.max(0, total - paid));
  const pct = total > 0 ? Math.min(100, Math.round((paid / total) * 100)) : (due <= 0 ? 100 : 0);

  let sumDemand = 0, sumPaid = 0, sumBal = 0;
  const yearRows = opts.showYearlyDues && yearKeys.length
    ? yearKeys.map((k) => {
        const d = Number(yearly[k]) || 0;
        const p = Number(yearlyPaid[k]) || 0;
        const bal = Math.max(0, d - p);
        sumDemand += d; sumPaid += p; sumBal += bal;
        const cls = bal <= 0 && d > 0 ? "yr-ok" : (p > 0 ? "yr-part" : "yr-due");
        const sel = k === selYear ? " yr-sel" : "";
        return `<tr class="${cls}${sel}"><td class="l">${esc(k)}${k === selYear ? " ●" : ""}</td><td class="r">${bnTk(d)}</td><td class="r">${bnTk(p)}</td><td class="r">${bnTk(bal)}</td></tr>`;
      }).join("") + `<tr class="yr-total"><td class="l"><b>মোট (বছরভিত্তিক + বকেয়া)</b></td><td class="r"><b>${bnTk(sumDemand)}</b></td><td class="r"><b>${bnTk(sumPaid)}</b></td><td class="r"><b>${bnTk(sumBal)}</b></td></tr>`
    : "";

  // Annual tax = selected-year demand if present, else total_tax
  const annualTax = hasSel ? Number(yearly[selYear]) || 0 : (Number(r.total_tax) || 0);

  return `
    <div class="receipt">
      ${renderOrgPrintHeader(orgStore.get())}
      <div class="title-wrap">
        <span class="title-badge">কর রসিদ</span>
        <div class="title">ইউনিয়ন কর / হোল্ডিং ট্যাক্স</div>
      </div>
      <div class="meta-grid">
        <div class="meta-cell"><span class="meta-l">রসিদ নং</span><span class="meta-r mono">${esc(formatReceiptNo(r.id))}</span></div>
        <div class="meta-cell"><span class="meta-l">তারিখ</span><span class="meta-r">${esc(new Date().toLocaleDateString("bn-BD"))}</span></div>
        ${r.holding_no ? `<div class="meta-cell"><span class="meta-l">হোল্ডিং</span><span class="meta-r">${esc(r.holding_no)}</span></div>` : ""}
        ${r.ward ? `<div class="meta-cell"><span class="meta-l">ওয়ার্ড</span><span class="meta-r">${esc(r.ward)}</span></div>` : ""}
        ${r.year ? `<div class="meta-cell"><span class="meta-l">অর্থবছর</span><span class="meta-r">${esc(r.year)}</span></div>` : ""}
      </div>
      <div class="sec sec-blue">করদাতার তথ্য</div>
      <table class="kv">
        ${r.taxpayer_name ? `<tr><td class="l">নাম</td><td class="r">${esc(r.taxpayer_name)}</td></tr>` : ""}
        ${r.father_name ? `<tr><td class="l">পিতা/স্বামী</td><td class="r">${esc(r.father_name)}</td></tr>` : ""}
        ${r.address ? `<tr><td class="l">ঠিকানা</td><td class="r">${esc(r.address)}</td></tr>` : ""}
        ${r.mobile ? `<tr><td class="l">মোবাইল</td><td class="r">${esc(r.mobile)}</td></tr>` : ""}
        ${r.nid ? `<tr><td class="l">NID</td><td class="r">${esc(r.nid)}</td></tr>` : ""}
      </table>
      <div class="sec sec-indigo">বার্ষিক কর${selYear ? ` — ${esc(selYear)}` : ""}</div>
      <div class="annual-box">
        <div class="annual-l">${selYear ? `${esc(selYear)} অর্থবছরের ধার্য কর` : "এই বছরের ধার্য কর"}</div>
        <div class="annual-v">${bnTk(annualTax)}</div>
      </div>
      ${yearRows ? `<div class="sec sec-amber">বছরভিত্তিক হিসাব ও বকেয়া</div><table class="kv yr"><thead><tr><th class="l">অর্থবছর</th><th class="r">ধার্য</th><th class="r">জমা</th><th class="r">বকেয়া</th></tr></thead><tbody>${yearRows}</tbody></table>` : ""}
      <div class="sec sec-green">সর্বমোট হিসাব</div>
      <div class="amount-grid">
        <div class="amt amt-total"><div class="amt-l">মোট কর</div><div class="amt-v">${bnTk(total)}</div></div>
        <div class="amt amt-paid"><div class="amt-l">আদায়কৃত</div><div class="amt-v">${bnTk(paid)}</div></div>
        <div class="amt ${due > 0 ? "amt-due" : "amt-clear"}"><div class="amt-l">বকেয়া</div><div class="amt-v">${bnTk(due)}</div></div>
      </div>
      <div class="progress"><div class="progress-bar" style="width:${pct}%"></div></div>
      <div class="progress-label">${pct}% পরিশোধিত</div>
      <div class="status-wrap">
        <span class="status ${due <= 0 ? "ok" : "bad-bg"}">
          ${due <= 0 ? "✓ সম্পূর্ণ পরিশোধিত" : "⚠ বকেয়া রয়েছে"}
        </span>
      </div>
      ${qrDataUrl ? `<div class="qr"><img src="${qrDataUrl}" alt="QR"/></div>
      <div class="verify">যাচাই করুন:<br/>${esc(verifyUrl)}</div>` : ""}
      <div class="foot">${esc(new Date().toLocaleString("bn-BD"))}<br/><b>${esc(orgStore.get().name || "ইউনিয়ন পরিষদ")}</b></div>
    </div>
  `;
}

function buildStyles(paperWidth: PaperWidth): string {
  const is80 = paperWidth === "80mm";
  const isA5 = paperWidth === "a5"; // half-A4: two receipts per A4 portrait page
  const pageSize = is80 ? "80mm auto" : "A4";
  const pageMargin = is80 ? "4mm" : isA5 ? "0" : "12mm";
  const baseFont = is80 ? "12px" : isA5 ? "11px" : "13px";
  const maxW = is80 ? "72mm" : isA5 ? "100%" : "190mm";
  const recW = is80 ? "calc(80mm - 8mm)" : "100%";
  const innerPad = is80 ? "0" : isA5 ? "6mm 8mm" : "8mm";
  return `
    ${NIKOSH_FONT_CSS}
    @page { size: ${pageSize}; margin: ${pageMargin}; }
    *{box-sizing:border-box;margin:0;padding:0}
    html,body{background:${isA5 ? "#fff" : "#f1f5f9"}}
    body{font-family:${PRINT_FONT_FAMILY};color:#111;padding:${is80 ? "6px" : "0"};font-size:${baseFont};line-height:1.4;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .receipt{width:${isA5 ? "210mm" : recW};max-width:${maxW};${isA5 ? "height:148.5mm;" : ""}margin:0 auto ${is80 ? "0" : isA5 ? "0" : "10mm"};padding:${innerPad};background:#fff;${is80 || isA5 ? "" : "border-radius:14px;border:1px solid #cbd5e1;box-shadow:0 4px 20px rgba(14,124,74,0.10);"}${isA5 ? "border-bottom:1.5px dashed #555;page-break-inside:avoid;overflow:hidden;" : "page-break-after:always;"}position:relative}
    ${isA5 ? ".receipt:nth-child(2n){border-bottom:none;page-break-after:always}" : ".receipt:last-child{page-break-after:auto}"}
    ${is80 || isA5 ? "" : `.receipt::before{content:"";position:absolute;top:0;left:0;right:0;height:6px;background:linear-gradient(90deg,#16a34a,#0ea5e9,#f59e0b,#ef4444);border-radius:14px 14px 0 0}`}
    .title-wrap{text-align:center;margin:${isA5 ? "2px" : "10px"} 0 ${isA5 ? "4px" : "8px"};padding:${isA5 ? "4px 6px" : "8px 6px"};background:linear-gradient(135deg,#ecfdf5,#e0f2fe);border-radius:8px;border:1px dashed #16a34a}
    .title-badge{display:inline-block;background:linear-gradient(90deg,#16a34a,#0ea5e9);color:#fff;font-size:10px;font-weight:700;padding:1px 9px;border-radius:99px;letter-spacing:.5px}
    .title{font-size:${is80 ? "13px" : isA5 ? "13px" : "17px"};font-weight:800;margin-top:2px;color:#0e3b22;letter-spacing:.3px}
    .meta-grid{display:grid;grid-template-columns:${is80 ? "1fr" : "1fr 1fr"};gap:2px 10px;margin:${isA5 ? "4px 0" : "8px 0"};padding:${isA5 ? "4px 8px" : "6px 8px"};background:#f8fafc;border-radius:6px;border:1px solid #e2e8f0}
    .meta-cell{display:flex;justify-content:space-between;font-size:${is80 ? "11px" : isA5 ? "10px" : "12px"};padding:1px 0;border-bottom:1px dotted #cbd5e1}
    .meta-cell:last-child{border-bottom:none}
    .meta-l{color:#64748b;font-weight:500}
    .meta-r{font-weight:700;color:#0f172a}
    .meta-r.mono{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;color:#0ea5e9}
    table.kv{width:100%;font-size:${is80 ? "11px" : isA5 ? "10px" : "12px"};margin-top:3px;border-collapse:collapse}
    table.kv td{padding:${isA5 ? "2px 6px" : "4px 6px"};vertical-align:top;line-height:1.35;border-bottom:1px dotted #e2e8f0}
    table.kv tr:last-child td{border-bottom:none}
    td.l{color:#64748b;width:42%;padding-right:4px;font-weight:500}
    td.r{text-align:right;font-weight:700;word-break:break-word;color:#0f172a}
    .sec{margin-top:${isA5 ? "5px" : "10px"};padding:${isA5 ? "3px 8px" : "5px 10px"};font-size:${is80 ? "11px" : isA5 ? "10px" : "12px"};font-weight:700;letter-spacing:.3px;color:#fff;border-radius:5px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .sec-blue{background:linear-gradient(90deg,#0ea5e9,#0284c7)}
    .sec-green{background:linear-gradient(90deg,#16a34a,#059669)}
    .sec-amber{background:linear-gradient(90deg,#f59e0b,#d97706)}
    .sec-indigo{background:linear-gradient(90deg,#6366f1,#4f46e5)}
    .annual-box{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:3px;padding:${isA5 ? "6px 10px" : "10px 14px"};background:linear-gradient(135deg,#eef2ff,#e0e7ff);border:1px solid #c7d2fe;border-radius:8px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .annual-l{font-size:${is80 ? "11px" : isA5 ? "10px" : "12px"};color:#3730a3;font-weight:600}
    .annual-v{font-size:${is80 ? "14px" : isA5 ? "13px" : "18px"};font-weight:800;color:#312e81}
    table.kv.yr thead th{background:#fef3c7;color:#92400e;font-size:${is80 ? "10px" : isA5 ? "9px" : "11px"};padding:${isA5 ? "2px 6px" : "4px 6px"};text-align:right;border-bottom:1px solid #fcd34d}
    table.kv.yr thead th.l{text-align:left}
    table.kv.yr tr.yr-ok td{background:#ecfdf5}
    table.kv.yr tr.yr-part td{background:#fffbeb}
    table.kv.yr tr.yr-due td{background:#fef2f2}
    table.kv.yr tr.yr-total td{background:#0e3b22;color:#fff;border-top:2px solid #0e3b22;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    table.kv.yr tr.yr-sel td{outline:2px solid #4f46e5;outline-offset:-2px}
    .amount-grid{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;margin-top:${isA5 ? "5px" : "8px"}}
    .amt{padding:${isA5 ? "5px 6px" : "8px 6px"};border-radius:6px;text-align:center;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .amt-l{font-size:${is80 ? "9px" : isA5 ? "9px" : "10px"};font-weight:600;opacity:.85;text-transform:uppercase;letter-spacing:.3px}
    .amt-v{font-size:${is80 ? "11px" : isA5 ? "11px" : "13px"};font-weight:800;margin-top:1px}
    .amt-total{background:linear-gradient(135deg,#dbeafe,#bfdbfe);color:#1e40af}
    .amt-paid{background:linear-gradient(135deg,#d1fae5,#a7f3d0);color:#065f46}
    .amt-due{background:linear-gradient(135deg,#fee2e2,#fecaca);color:#991b1b}
    .amt-clear{background:linear-gradient(135deg,#dcfce7,#bbf7d0);color:#166534}
    .progress{margin-top:${isA5 ? "4px" : "8px"};height:${isA5 ? "5px" : "8px"};background:#e2e8f0;border-radius:99px;overflow:hidden}
    .progress-bar{height:100%;background:linear-gradient(90deg,#16a34a,#0ea5e9);border-radius:99px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .progress-label{font-size:${isA5 ? "9px" : "10px"};color:#64748b;text-align:center;margin-top:2px;font-weight:600}
    .status-wrap{text-align:center;margin-top:${isA5 ? "4px" : "8px"}}
    .status{display:inline-block;padding:${isA5 ? "3px 12px" : "5px 16px"};border-radius:99px;font-size:${isA5 ? "10px" : "11px"};font-weight:700;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .status.ok{background:linear-gradient(90deg,#16a34a,#059669);color:#fff;box-shadow:0 2px 6px rgba(22,163,74,0.3)}
    .status.bad-bg{background:linear-gradient(90deg,#ef4444,#dc2626);color:#fff;box-shadow:0 2px 6px rgba(239,68,68,0.3)}
    .qr{margin:${isA5 ? "4px" : "10px"} auto 2px;text-align:center;display:flex;justify-content:center;padding:${isA5 ? "3px" : "6px"};background:#fff;border:${isA5 ? "1px" : "2px"} dashed #16a34a;border-radius:8px;width:fit-content}
    .qr img{width:${is80 ? "110px" : isA5 ? "70px" : "130px"};height:${is80 ? "110px" : isA5 ? "70px" : "130px"};display:block;image-rendering:pixelated}
    .verify{font-size:${isA5 ? "8px" : "10px"};color:#64748b;text-align:center;word-break:break-all;line-height:1.3;margin-top:2px}
    .foot{margin-top:${isA5 ? "4px" : "10px"};text-align:center;font-size:${isA5 ? "9px" : "10px"};color:#475569;padding:${isA5 ? "4px" : "8px"};background:linear-gradient(90deg,#ecfdf5,#e0f2fe);border-radius:6px;line-height:1.4}
    ${ORG_PRINT_CSS}
    ${isA5 ? ".org-header{padding:4px 8px;margin-bottom:4px}.org-name{font-size:14px}.org-sub{font-size:9px}.org-logo{width:36px;height:36px}" : ""}
    .toolbar{position:sticky;top:0;background:#fff;border-bottom:1px solid #ddd;padding:8px;display:flex;gap:8px;justify-content:center;z-index:10}
    .toolbar button{padding:6px 14px;border:1px solid #0e7c4a;background:#fff;color:#0e7c4a;border-radius:6px;cursor:pointer;font-size:13px;font-weight:600}
    .toolbar button.primary{background:linear-gradient(90deg,#16a34a,#0ea5e9);color:#fff;border-color:transparent}
    .hint{text-align:center;font-size:11px;color:#666;padding:4px 8px 8px}
    @media print{.toolbar,.hint{display:none}body{background:#fff}.receipt{box-shadow:none;border-radius:0}}
  `;
}

export async function printTaxReceipt(
  records: TaxRecord | TaxRecord[],
  options: TaxReceiptOptions = {},
) {
  const opts: Required<TaxReceiptOptions> = {
    paperWidth: options.paperWidth ?? "80mm",
    showYearlyDues: options.showYearlyDues ?? true,
    mode: options.mode ?? "print",
    annualYear: options.annualYear ?? "",
  };
  const list = Array.isArray(records) ? records : [records];
  if (list.length === 0) return;

  const winWidth = opts.paperWidth === "80mm" ? 420 : opts.paperWidth === "a5" ? 640 : 820;
  const w = window.open("", "_blank", `width=${winWidth},height=820`);
  if (!w) { alert("পপআপ অনুমতি দিন"); return; }

  const bodies = await Promise.all(list.map((r) => buildReceiptBody(r, opts)));
  const title = list.length === 1
    ? `কর রসিদ — ${list[0].taxpayer_name || list[0].holding_no || "Tax Receipt"}`
    : `কর রসিদ — ${list.length} টি`;

  const downloadHint = opts.mode === "download"
    ? `<div class="hint">PDF সেভ করতে: প্রিন্ট ডায়ালগে "Destination" থেকে <b>Save as PDF</b> বেছে নিন।</div>`
    : "";

  w.document.write(`<!doctype html><html lang="bn"><head>
    <meta charset="utf-8"/>
    <title>${esc(title)}</title>
    <style>${buildStyles(opts.paperWidth)}</style>
  </head><body>
    <div class="toolbar">
      <button class="primary" onclick="window.print()">${opts.mode === "download" ? "PDF সেভ করুন" : "প্রিন্ট"}</button>
      <button onclick="window.close()">বন্ধ</button>
    </div>
    ${downloadHint}
    ${bodies.join("\n")}
    <script>
      ${opts.mode === "print" ? "setTimeout(()=>window.print(),500);" : ""}
    </script>
  </body></html>`);
  w.document.close();
}
