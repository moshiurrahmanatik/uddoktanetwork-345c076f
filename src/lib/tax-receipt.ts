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
      <div class="r-accent"></div>
      ${renderOrgPrintHeader(orgStore.get())}
      <div class="r-head">
        <div class="r-head-left">
          <div class="r-title">কর রসিদ</div>
          <div class="r-sub">ইউনিয়ন কর / হোল্ডিং ট্যাক্স</div>
        </div>
        <div class="r-pill"><span class="r-dot"></span>ডিজিটাল রসিদ</div>
      </div>

      <div class="r-meta">
        <div><span class="ml">রসিদ নং</span><span class="mv mono">${esc(formatReceiptNo(r.id))}</span></div>
        <div><span class="ml">তারিখ</span><span class="mv">${esc(new Date().toLocaleDateString("bn-BD"))}</span></div>
        <div><span class="ml">অর্থবছর</span><span class="mv">${esc(annual.year)}</span></div>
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

      <div class="calc">
        <div class="calc-row">
          <span>বার্ষিক কর (${esc(annual.year)})</span>
          <span class="mono">${bnTk(annual.amount)}</span>
        </div>
        <div class="calc-row">
          <span>আগের বকেয়া</span>
          <span class="mono">${bnTk(arrears)}</span>
        </div>
        <div class="calc-row total">
          <span>মোট প্রদেয় কর</span>
          <span class="mono">${bnTk(totalDue)}</span>
        </div>
      </div>

      <div class="sign">
        <div class="sign-box"><div class="sign-line"></div><div class="sign-l">করদাতার স্বাক্ষর</div></div>
        <div class="sign-box"><div class="sign-line"></div><div class="sign-l">কর আদায়কারী</div></div>
      </div>

      ${qrDataUrl ? `<div class="qr-row">
        <img src="${qrDataUrl}" alt="QR"/>
        <div class="qr-note">
          <div class="qr-title">অনলাইনে যাচাই করুন</div>
          <div class="qr-link mono">${esc(verifyUrl)}</div>
        </div>
        <div class="qr-badge">✓ যাচাইযোগ্য</div>
      </div>` : ""}

      <div class="foot">
        <span>${esc(orgStore.get().name || "ইউনিয়ন পরিষদ")}</span>
        <span class="foot-sep">•</span>
        <span>${esc(new Date().toLocaleString("bn-BD"))}</span>
      </div>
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
    html,body{background:${isA5 ? "#fff" : "#f8fafc"}}
    body{font-family:${PRINT_FONT_FAMILY};color:#0f172a;font-size:${baseFont};line-height:1.45;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .receipt{
      width:${isA5 ? "210mm" : recW};
      ${isA5 ? "height:148.5mm;" : ""}
      margin:0 auto ${is80 ? "0" : isA5 ? "0" : "10mm"};
      padding:${innerPad};
      background:#fff;
      ${isA5 ? "border-bottom:1.5px dashed #94a3b8;page-break-inside:avoid;overflow:hidden;" : "page-break-after:always;"}
      ${is80 || isA5 ? "" : "border:1px solid #e2e8f0;border-radius:14px;box-shadow:0 1px 2px rgba(15,23,42,.04);overflow:hidden;"}
      position:relative;
    }
    ${isA5 ? ".receipt:nth-child(2n){border-bottom:none;page-break-after:always}" : ".receipt:last-child{page-break-after:auto}"}

    .r-accent{position:absolute;top:0;left:0;right:0;height:${is80 ? "3px" : "4px"};background:linear-gradient(90deg,#0ea5e9 0%,#6366f1 50%,#0f172a 100%);-webkit-print-color-adjust:exact;print-color-adjust:exact}

    .r-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:${isA5 ? "4px 0 6px" : "6px 0 9px"};margin-bottom:${isA5 ? "6px" : "10px"};border-bottom:1px solid #e2e8f0}
    .r-head-left{text-align:left}
    .r-title{font-size:${is80 ? "14px" : isA5 ? "15px" : "20px"};font-weight:800;color:#0f172a;letter-spacing:.2px;background:linear-gradient(90deg,#0f172a,#334155);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .r-sub{font-size:${is80 ? "10px" : isA5 ? "10px" : "12px"};color:#64748b;margin-top:2px;font-weight:500}
    .r-pill{display:inline-flex;align-items:center;gap:5px;padding:${isA5 ? "3px 8px" : "4px 10px"};border-radius:999px;background:#ecfeff;color:#0e7490;border:1px solid #a5f3fc;font-size:${is80 ? "9px" : isA5 ? "9px" : "10.5px"};font-weight:700;letter-spacing:.3px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .r-dot{width:6px;height:6px;border-radius:50%;background:#06b6d4;box-shadow:0 0 0 3px rgba(6,182,212,.18)}

    .r-meta{display:grid;grid-template-columns:repeat(3,1fr);gap:${isA5 ? "5px" : "7px"};margin-bottom:${isA5 ? "6px" : "10px"};font-size:${is80 ? "10px" : isA5 ? "10px" : "11.5px"}}
    .r-meta > div{display:flex;flex-direction:column;padding:${isA5 ? "5px 9px" : "7px 11px"};background:linear-gradient(180deg,#f8fafc,#f1f5f9);border-radius:7px;border:1px solid #e2e8f0;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .r-meta .ml{font-size:${isA5 ? "8.5px" : "9.5px"};color:#64748b;font-weight:600;text-transform:uppercase;letter-spacing:.5px}
    .r-meta .mv{font-weight:700;color:#0f172a;margin-top:2px}

    .who{border:1px solid #e2e8f0;border-radius:8px;padding:${isA5 ? "7px 10px" : "9px 12px"};margin-bottom:${isA5 ? "6px" : "10px"};font-size:${is80 ? "11px" : isA5 ? "10.5px" : "12px"};background:#fff}
    .who-row{display:flex;gap:8px;padding:3px 0;border-bottom:1px dotted #e2e8f0}
    .who-row:last-child{border-bottom:none}
    .who-grid{display:grid;grid-template-columns:${is80 ? "1fr" : "repeat(3,1fr)"};gap:2px 14px;padding:3px 0;border-bottom:1px dotted #e2e8f0}
    .who-grid > div{display:flex;gap:6px;padding:1px 0}
    .who-l{color:#64748b;min-width:${is80 ? "70px" : "62px"};font-weight:500}
    .who-r{font-weight:700;color:#0f172a;flex:1;word-break:break-word}

    .calc{border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;margin-bottom:${isA5 ? "6px" : "10px"}}
    .calc-row{display:flex;justify-content:space-between;align-items:center;padding:${isA5 ? "7px 13px" : "10px 15px"};font-size:${is80 ? "11px" : isA5 ? "11px" : "13px"};border-bottom:1px solid #f1f5f9;background:#fff}
    .calc-row:last-child{border-bottom:none}
    .calc-row span:first-child{color:#475569;font-weight:500}
    .calc-row span:last-child{font-weight:700;color:#0f172a}
    .calc-row.total{background:linear-gradient(135deg,#0f172a 0%,#1e293b 60%,#312e81 100%);-webkit-print-color-adjust:exact;print-color-adjust:exact;position:relative}
    .calc-row.total::before{content:"";position:absolute;left:0;top:0;bottom:0;width:3px;background:#06b6d4}
    .calc-row.total span{color:#fff;font-size:${is80 ? "13px" : isA5 ? "13px" : "15px"};font-weight:800;letter-spacing:.3px}
    .calc-row.total span:first-child{color:#cbd5e1;font-weight:600}

    .mono{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-variant-numeric:tabular-nums}

    .sign{display:${is80 ? "none" : "grid"};grid-template-columns:1fr 1fr;gap:${isA5 ? "20px" : "40px"};margin:${isA5 ? "10px 0 6px" : "16px 0 10px"}}
    .sign-box{text-align:center}
    .sign-line{border-top:1px dashed #94a3b8;margin-bottom:3px;height:${isA5 ? "18px" : "26px"}}
    .sign-l{font-size:${isA5 ? "9px" : "10px"};color:#64748b}

    .qr-row{display:flex;align-items:center;gap:${isA5 ? "10px" : "14px"};padding:${isA5 ? "7px 10px" : "10px 12px"};background:linear-gradient(135deg,#f0f9ff,#f8fafc);border:1px solid #bae6fd;border-radius:8px;position:relative;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .qr-row img{width:${is80 ? "70px" : isA5 ? "58px" : "78px"};height:${is80 ? "70px" : isA5 ? "58px" : "78px"};image-rendering:pixelated;background:#fff;padding:3px;border-radius:5px;border:1px solid #e0f2fe}
    .qr-note{font-size:${isA5 ? "9px" : "10.5px"};color:#475569;line-height:1.4;word-break:break-all;flex:1}
    .qr-title{font-weight:700;color:#0c4a6e;margin-bottom:2px;font-size:${isA5 ? "9.5px" : "11px"}}
    .qr-link{color:#0369a1;font-size:${isA5 ? "8.5px" : "9.5px"}}
    .qr-badge{position:absolute;top:${isA5 ? "5px" : "7px"};right:${isA5 ? "7px" : "10px"};font-size:${isA5 ? "8px" : "9px"};color:#047857;background:#d1fae5;border:1px solid #6ee7b7;padding:1px 7px;border-radius:999px;font-weight:700;letter-spacing:.3px}

    .foot{margin-top:${isA5 ? "5px" : "9px"};text-align:center;font-size:${isA5 ? "8.5px" : "10px"};color:#64748b;display:flex;justify-content:center;align-items:center;gap:6px;flex-wrap:wrap}
    .foot-sep{color:#cbd5e1}


    ${ORG_PRINT_CSS}
    ${isA5 ? ".org-header{padding:4px 8px;margin-bottom:6px}.org-name{font-size:14px}.org-sub{font-size:9px}.org-logo{width:38px;height:38px}" : ""}

    .toolbar{position:sticky;top:0;background:#fff;border-bottom:1px solid #e2e8f0;padding:8px;display:flex;gap:8px;justify-content:center;z-index:10}
    .toolbar button{padding:6px 14px;border:1px solid #0f172a;background:#fff;color:#0f172a;border-radius:6px;cursor:pointer;font-size:13px;font-weight:600}
    .toolbar button.primary{background:#0f172a;color:#fff}
    .hint{text-align:center;font-size:11px;color:#64748b;padding:4px 8px 8px}
    @media print{.toolbar,.hint{display:none}body{background:#fff}.receipt{border:none;border-radius:0}}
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
