// Modern, minimal tax receipt — ইউনিয়ন কর / হোল্ডিং ট্যাক্স
// Layout:
//   • বার্ষিক কর (current FY, auto-detected)
//   • আগের বকেয়া (Excel-এর বকেয়া কলাম)
//   • মোট কর = বার্ষিক কর + আগের বকেয়া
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
  paperWidth?: PaperWidth;
  mode?: PrintMode;
};

function esc(s: unknown) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}
const bn = (n: number | string) => Number(n || 0).toLocaleString("bn-BD");
const bnTk = (n: number | string) => "৳ " + bn(n);

// Convert english digits → bengali
const enToBn = (s: string) => s.replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]);

// Current Bangladesh fiscal year (July → June). Returns e.g. "২০২৫-২০২৬".
function currentFiscalYear(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = d.getMonth(); // 0 = Jan
  const start = m >= 6 ? y : y - 1; // July onwards = new FY
  return `${enToBn(String(start))}-${enToBn(String(start + 1))}`;
}

// Normalize a fiscal-year-ish string for loose matching.
function normFY(s: string): string {
  const bn = "০১২৩৪৫৬৭৮৯";
  let en = "";
  for (const ch of s) {
    const i = bn.indexOf(ch);
    en += i >= 0 ? "0123456789"[i] : ch;
  }
  return en.replace(/\s/g, "").replace(/[–—/]/g, "-");
}

// Pick the current-year demand from yearly_dues; fallback to record-level fields.
function pickAnnualTax(r: TaxRecord): { amount: number; year: string } {
  const yearly = (r.yearly_dues ?? {}) as Record<string, number>;
  const cur = currentFiscalYear();
  const curN = normFY(cur);
  // 1) exact / normalized match for current FY
  for (const [k, v] of Object.entries(yearly)) {
    if (normFY(k) === curN && Number(v) > 0) return { amount: Number(v), year: k };
  }
  // 2) record's own year
  if (r.year && Number(yearly[r.year]) > 0) return { amount: Number(yearly[r.year]), year: r.year };
  // 3) latest fiscal year present
  const sorted = Object.entries(yearly)
    .filter(([, v]) => Number(v) > 0)
    .sort((a, b) => normFY(b[0]).localeCompare(normFY(a[0])));
  if (sorted.length) return { amount: Number(sorted[0][1]), year: sorted[0][0] };
  // 4) record-level total
  return { amount: Number(r.total_tax) || 0, year: r.year || cur };
}

async function buildReceiptBody(r: TaxRecord, opts: Required<TaxReceiptOptions>): Promise<string> {
  const verifyUrl = `${window.location.origin}/verify/${r.id}`;
  let qrDataUrl = "";
  try { qrDataUrl = await QRCode.toDataURL(verifyUrl, { width: 200, margin: 1 }); } catch {}

  const annual = pickAnnualTax(r);
  const arrears = Math.max(0, Number(r.due_amount) || 0);
  const totalDue = annual.amount + arrears;

  return `
    <div class="receipt">
      <div class="r-stripe"></div>
      ${renderOrgPrintHeader(orgStore.get())}
      <div class="r-head">
        <div class="r-tag-wrap">
          <span class="r-tag">কর রসিদ</span>
          <span class="r-fy">অর্থবছর ${esc(annual.year)}</span>
        </div>
        <div class="r-title">ইউনিয়ন কর / হোল্ডিং ট্যাক্স</div>
        <div class="r-meta">
          <span><b>রসিদ নং</b> <span class="mono">${esc(formatReceiptNo(r.id))}</span></span>
          <span><b>তারিখ</b> ${esc(new Date().toLocaleDateString("bn-BD"))}</span>
        </div>
      </div>

      <div class="who">
        <div class="who-row"><span class="who-l">নাম</span><span class="who-r">${esc(r.taxpayer_name || "—")}</span></div>
        ${r.father_name ? `<div class="who-row"><span class="who-l">পিতা/স্বামী</span><span class="who-r">${esc(r.father_name)}</span></div>` : ""}
        <div class="who-grid">
          ${r.holding_no ? `<div><span class="who-l">হোল্ডিং</span><span class="who-r">${esc(r.holding_no)}</span></div>` : ""}
          ${r.ward ? `<div><span class="who-l">ওয়ার্ড</span><span class="who-r">${esc(r.ward)}</span></div>` : ""}
          ${r.mobile ? `<div><span class="who-l">মোবাইল</span><span class="who-r">${esc(r.mobile)}</span></div>` : ""}
        </div>
        ${r.address ? `<div class="who-row"><span class="who-l">ঠিকানা</span><span class="who-r">${esc(r.address)}</span></div>` : ""}
      </div>

      <div class="annual">
        <div class="annual-glow"></div>
        <div class="annual-text">
          <div class="annual-l">বার্ষিক কর — ${esc(annual.year)}</div>
          <div class="annual-sub">এ বছরের ধার্য কর</div>
        </div>
        <div class="annual-v">${bnTk(annual.amount)}</div>
      </div>

      <div class="calc">
        <div class="calc-row">
          <span class="calc-dot dot-blue"></span>
          <span class="calc-lbl">বার্ষিক কর (${esc(annual.year)})</span>
          <span class="calc-amt mono">${bnTk(annual.amount)}</span>
        </div>
        <div class="calc-row">
          <span class="calc-dot dot-orange"></span>
          <span class="calc-lbl">আগের বকেয়া</span>
          <span class="calc-amt mono">${bnTk(arrears)}</span>
        </div>
        <div class="calc-row total">
          <span class="calc-dot dot-white"></span>
          <span class="calc-lbl">মোট প্রদেয় কর</span>
          <span class="calc-amt mono">${bnTk(totalDue)}</span>
        </div>
      </div>

      <div class="sign">
        <div class="sign-box"><div class="sign-line"></div><div class="sign-l">করদাতার স্বাক্ষর</div></div>
        <div class="sign-box"><div class="sign-line"></div><div class="sign-l">কর আদায়কারী</div></div>
      </div>

      ${qrDataUrl ? `<div class="qr-row">
        <img src="${qrDataUrl}" alt="QR"/>
        <div class="qr-note"><b>অনলাইনে যাচাই করুন</b><br/><span class="mono">${esc(verifyUrl)}</span></div>
      </div>` : ""}

      <div class="foot">${esc(orgStore.get().name || "ইউনিয়ন পরিষদ")} • ${esc(new Date().toLocaleString("bn-BD"))}</div>
    </div>
  `;
}

function buildStyles(paperWidth: PaperWidth): string {
  const is80 = paperWidth === "80mm";
  const isA5 = paperWidth === "a5"; // half-A4: two per A4 portrait
  const pageSize = is80 ? "80mm auto" : "A4";
  const pageMargin = is80 ? "4mm" : isA5 ? "0" : "12mm";
  const baseFont = is80 ? "12px" : isA5 ? "11px" : "13px";
  const recW = is80 ? "calc(80mm - 8mm)" : isA5 ? "100%" : "190mm";
  const innerPad = is80 ? "6px" : isA5 ? "7mm 9mm" : "10mm";
  return `
    ${NIKOSH_FONT_CSS}
    @page { size: ${pageSize}; margin: ${pageMargin}; }
    *{box-sizing:border-box;margin:0;padding:0}
    html,body{background:${isA5 ? "#fff" : "#f1f5f9"}}
    body{font-family:${PRINT_FONT_FAMILY};color:#0f172a;font-size:${baseFont};line-height:1.45;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .receipt{
      width:${isA5 ? "210mm" : recW};
      ${isA5 ? "height:148.5mm;" : ""}
      margin:0 auto ${is80 ? "0" : isA5 ? "0" : "10mm"};
      padding:${innerPad};
      background:#fff;
      ${isA5 ? "border-bottom:1.5px dashed #94a3b8;page-break-inside:avoid;overflow:hidden;" : "page-break-after:always;"}
      ${is80 || isA5 ? "" : "border:1px solid #e2e8f0;border-radius:14px;box-shadow:0 1px 3px rgba(15,23,42,.06);"}
      position:relative;
    }
    ${isA5 ? ".receipt:nth-child(2n){border-bottom:none;page-break-after:always}" : ".receipt:last-child{page-break-after:auto}"}

    .r-stripe{position:absolute;top:0;left:0;right:0;height:${isA5 ? "5px" : "7px"};background:linear-gradient(90deg,#6366f1 0%,#8b5cf6 25%,#ec4899 55%,#f59e0b 80%,#10b981 100%);${is80 || isA5 ? "" : "border-radius:14px 14px 0 0;"}-webkit-print-color-adjust:exact;print-color-adjust:exact}

    .r-head{text-align:center;padding:${isA5 ? "6px 0 6px" : "10px 0 10px"};margin-bottom:${isA5 ? "6px" : "10px"};border-bottom:1.5px dashed #cbd5e1;position:relative}
    .r-tag-wrap{display:flex;justify-content:center;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:${isA5 ? "3px" : "5px"}}
    .r-tag{display:inline-block;background:linear-gradient(135deg,#6366f1,#8b5cf6);color:#fff;font-size:${isA5 ? "9px" : "10px"};font-weight:700;letter-spacing:1px;padding:3px 12px;border-radius:99px;text-transform:uppercase;box-shadow:0 2px 6px rgba(99,102,241,.3);-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .r-fy{display:inline-block;background:#fef3c7;color:#92400e;font-size:${isA5 ? "9px" : "10px"};font-weight:700;padding:3px 10px;border-radius:99px;border:1px solid #fde68a;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .r-title{font-size:${is80 ? "13px" : isA5 ? "14px" : "19px"};font-weight:800;letter-spacing:.3px;background:linear-gradient(135deg,#1e293b,#475569);-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .r-meta{display:flex;flex-wrap:wrap;justify-content:center;gap:${is80 ? "6px" : "16px"};font-size:${is80 ? "10px" : isA5 ? "10px" : "11px"};color:#64748b;margin-top:${isA5 ? "3px" : "5px"}}
    .r-meta b{color:#475569;font-weight:600;margin-right:3px}

    .who{background:linear-gradient(135deg,#f8fafc,#f1f5f9);border:1px solid #e2e8f0;border-left:3px solid #6366f1;border-radius:8px;padding:${isA5 ? "6px 10px" : "9px 12px"};margin-bottom:${isA5 ? "6px" : "10px"};font-size:${is80 ? "11px" : isA5 ? "10.5px" : "12px"};-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .who-row{display:flex;gap:8px;padding:2px 0;border-bottom:1px dotted #cbd5e1}
    .who-row:last-child{border-bottom:none}
    .who-grid{display:grid;grid-template-columns:${is80 ? "1fr" : "repeat(3,1fr)"};gap:2px 12px;padding:3px 0;border-bottom:1px dotted #cbd5e1}
    .who-grid > div{display:flex;gap:6px;padding:1px 0}
    .who-l{color:#64748b;min-width:${is80 ? "70px" : "62px"};font-weight:500}
    .who-r{font-weight:700;color:#0f172a;flex:1;word-break:break-word}

    .annual{position:relative;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:${isA5 ? "10px 14px" : "14px 18px"};background:linear-gradient(135deg,#6366f1 0%,#8b5cf6 50%,#ec4899 100%);color:#fff;border-radius:10px;margin-bottom:${isA5 ? "6px" : "10px"};overflow:hidden;box-shadow:0 4px 12px rgba(99,102,241,.25);-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .annual-glow{position:absolute;top:-30px;right:-30px;width:120px;height:120px;background:radial-gradient(circle,rgba(255,255,255,.25),transparent 70%);border-radius:50%}
    .annual-text{position:relative;z-index:1}
    .annual-l{font-size:${is80 ? "11px" : isA5 ? "11px" : "13px"};font-weight:700;letter-spacing:.3px}
    .annual-sub{font-size:${is80 ? "9px" : isA5 ? "9px" : "10px"};opacity:.85;margin-top:1px;font-weight:500}
    .annual-v{position:relative;z-index:1;font-size:${is80 ? "18px" : isA5 ? "19px" : "26px"};font-weight:800;letter-spacing:.5px;text-shadow:0 1px 2px rgba(0,0,0,.15)}

    .calc{border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;margin-bottom:${isA5 ? "6px" : "10px"};background:#fff}
    .calc-row{display:flex;align-items:center;gap:8px;padding:${isA5 ? "6px 12px" : "9px 14px"};font-size:${is80 ? "11px" : isA5 ? "11px" : "13px"};border-bottom:1px solid #f1f5f9}
    .calc-row:last-child{border-bottom:none}
    .calc-dot{width:8px;height:8px;border-radius:50%;flex-shrink:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .dot-blue{background:#3b82f6;box-shadow:0 0 0 3px rgba(59,130,246,.15)}
    .dot-orange{background:#f97316;box-shadow:0 0 0 3px rgba(249,115,22,.15)}
    .dot-white{background:#fff;box-shadow:0 0 0 3px rgba(255,255,255,.4)}
    .calc-lbl{flex:1;color:#475569;font-weight:600}
    .calc-amt{font-weight:700;color:#0f172a;font-size:${is80 ? "12px" : isA5 ? "12px" : "14px"}}
    .calc-row.total{background:linear-gradient(135deg,#10b981,#059669);border-top:none;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .calc-row.total .calc-lbl{color:#fff;font-weight:700;letter-spacing:.3px}
    .calc-row.total .calc-amt{color:#fff;font-size:${is80 ? "14px" : isA5 ? "14px" : "17px"};font-weight:800;text-shadow:0 1px 2px rgba(0,0,0,.15)}

    .mono{font-family:ui-monospace,SFMono-Regular,Menlo,monospace}

    .sign{display:${is80 ? "none" : "grid"};grid-template-columns:1fr 1fr;gap:${isA5 ? "24px" : "48px"};margin:${isA5 ? "10px 0 6px" : "18px 0 10px"}}
    .sign-box{text-align:center}
    .sign-line{border-top:1.5px dashed #94a3b8;margin-bottom:4px;height:${isA5 ? "18px" : "28px"}}
    .sign-l{font-size:${isA5 ? "9px" : "10px"};color:#64748b;font-weight:600}

    .qr-row{display:flex;align-items:center;gap:${isA5 ? "10px" : "14px"};padding:${isA5 ? "6px 10px" : "10px 12px"};background:linear-gradient(135deg,#ecfdf5,#f0fdf4);border:1px dashed #86efac;border-radius:8px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .qr-row img{width:${is80 ? "70px" : isA5 ? "56px" : "82px"};height:${is80 ? "70px" : isA5 ? "56px" : "82px"};image-rendering:pixelated;background:#fff;padding:3px;border-radius:6px;border:1px solid #d1fae5}
    .qr-note{font-size:${isA5 ? "9px" : "10.5px"};color:#065f46;line-height:1.5;word-break:break-all;flex:1}
    .qr-note b{color:#047857;font-weight:700}

    .foot{margin-top:${isA5 ? "5px" : "10px"};text-align:center;font-size:${isA5 ? "8.5px" : "10px"};color:#94a3b8;letter-spacing:.3px}

    ${ORG_PRINT_CSS}
    ${isA5 ? ".org-header{padding:4px 8px;margin-bottom:6px}.org-name{font-size:14px}.org-sub{font-size:9px}.org-logo{width:38px;height:38px}" : ""}

    .toolbar{position:sticky;top:0;background:#fff;border-bottom:1px solid #e2e8f0;padding:10px;display:flex;gap:8px;justify-content:center;z-index:10;box-shadow:0 1px 3px rgba(0,0,0,.04)}
    .toolbar button{padding:7px 16px;border:1.5px solid #6366f1;background:#fff;color:#6366f1;border-radius:8px;cursor:pointer;font-size:13px;font-weight:700}
    .toolbar button.primary{background:linear-gradient(135deg,#6366f1,#8b5cf6);color:#fff;border-color:transparent;box-shadow:0 2px 6px rgba(99,102,241,.3)}
    .hint{text-align:center;font-size:11px;color:#64748b;padding:4px 8px 8px}
    @media print{.toolbar,.hint{display:none}body{background:#fff}.receipt{border:none;border-radius:0;box-shadow:none}}
  `;
}


export async function printTaxReceipt(
  records: TaxRecord | TaxRecord[],
  options: TaxReceiptOptions = {},
) {
  const opts: Required<TaxReceiptOptions> = {
    paperWidth: options.paperWidth ?? "a5",
    mode: options.mode ?? "print",
  };
  const list = Array.isArray(records) ? records : [records];
  if (list.length === 0) return;

  const winWidth = opts.paperWidth === "80mm" ? 420 : 820;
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
