// Tax receipt — designed to match the birth-registration print style
// (gradient badge header + bordered panel + label/value table rows).
// Supports two print modes:
//   • "color" — full gradient & accents (matches জন্ম নিবন্ধন print exactly)
//   • "bw"    — pure black-and-white variant of the same layout
// qrcode is loaded dynamically inside the receipt builder to keep it out of the main bundle.
import {
  NIKOSH_FONT_CSS, PRINT_FONT_FAMILY, ORG_PRINT_CSS,
  renderOrgPrintHeader, renderOrgPrintFooter, orgStore,
} from "@/lib/org-store";
import type { TaxRecord } from "@/lib/tax-store";
import { formatReceiptNo } from "@/lib/utils";

export type PaperWidth = "80mm" | "a5" | "a4";
export type PrintMode = "print" | "download";
export type ColorMode = "bw" | "color";

export type TaxReceiptOptions = {
  paperWidth?: PaperWidth;
  mode?: PrintMode;
  colorMode?: ColorMode;
};

function san(value: unknown): string {
  return String(value ?? "")
    .replace(/[—–]/g, "-")
    .replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}
const bn = (n: number | string) => Number(n || 0).toLocaleString("bn-BD");
const bnTk = (n: number | string) => "৳ " + bn(n);
const enToBn = (s: string) => s.replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]);

function currentFiscalYear(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = d.getMonth();
  const start = m >= 6 ? y : y - 1;
  return `${enToBn(String(start))}-${enToBn(String(start + 1))}`;
}
function normFY(s: string): string {
  const bnDigits = "০১২৩৪৫৬৭৮৯";
  let en = "";
  for (const ch of s) {
    const i = bnDigits.indexOf(ch);
    en += i >= 0 ? "0123456789"[i] : ch;
  }
  return en.replace(/\s/g, "").replace(/[–—/]/g, "-");
}
function pickAnnualTax(r: TaxRecord): { amount: number; year: string } {
  const yearly = (r.yearly_dues ?? {}) as Record<string, number>;
  const cur = currentFiscalYear();
  const curN = normFY(cur);
  for (const [k, v] of Object.entries(yearly)) {
    if (normFY(k) === curN && Number(v) > 0) return { amount: Number(v), year: k };
  }
  if (r.year && Number(yearly[r.year]) > 0) return { amount: Number(yearly[r.year]), year: r.year };
  const sorted = Object.entries(yearly)
    .filter(([, v]) => Number(v) > 0)
    .sort((a, b) => normFY(b[0]).localeCompare(normFY(a[0])));
  if (sorted.length) return { amount: Number(sorted[0][1]), year: sorted[0][0] };
  return { amount: Number(r.total_tax) || 0, year: r.year || cur };
}

function row(label: string, value: unknown, mono = false) {
  const v = san(value);
  return `<tr><td class="label">${san(label)}</td><td${mono ? ' class="mono"' : ""}>${v || "-"}</td></tr>`;
}

async function buildReceiptBody(r: TaxRecord, opts: Required<TaxReceiptOptions>): Promise<string> {
  const verifyUrl = `${window.location.origin}/verify/${r.id}`;
  let qrDataUrl = "";
  try {
    const QRCode = (await import("qrcode")).default;
    qrDataUrl = await QRCode.toDataURL(verifyUrl, { width: 200, margin: 1 });
  } catch { /* noop */ }

  const annual = pickAnnualTax(r);
  const arrears = Math.max(0, Number(r.due_amount) || 0);
  const totalDue = annual.amount + arrears;
  const paid = Math.max(0, Number(r.paid_amount) || 0);

  return `
    <div class="head">
      <div class="head-inner">
        <div class="head-badge">কর</div>
        <div>
          <h1>কর রসিদ / ট্যাক্স রশিদ</h1>
          <div class="subtitle">${san(r.taxpayer_name) || "-"}</div>
          <span class="ribbon">রসিদ নং: ${san(formatReceiptNo(r.id))}</span>
        </div>
      </div>
    </div>

    <div class="panel">
      <div class="panel-title">করদাতার তথ্য</div>
      <table>
        ${row("নাম", r.taxpayer_name)}
        ${r.father_name ? row("পিতা/স্বামী", r.father_name) : ""}
        ${row("হোল্ডিং নম্বর", r.holding_no, true)}
        ${row("ওয়ার্ড", r.ward)}
        ${r.mobile ? row("মোবাইল", r.mobile, true) : ""}
        ${row("ঠিকানা", r.address)}
      </table>
    </div>

    <div class="panel" style="margin-top:14px">
      <div class="panel-title">কর বিবরণী</div>
      <table>
        ${row("অর্থবছর", annual.year)}
        <tr><td class="label">বার্ষিক কর</td><td class="mono num">${bnTk(annual.amount)}</td></tr>
        <tr><td class="label">আগের বকেয়া</td><td class="mono num">${bnTk(arrears)}</td></tr>
        ${paid > 0 ? `<tr><td class="label">পরিশোধিত</td><td class="mono num">${bnTk(paid)}</td></tr>` : ""}
        <tr class="total"><td class="label">মোট প্রদেয় কর</td><td class="mono num">${bnTk(totalDue)}</td></tr>
        ${row("ইস্যুর তারিখ", new Date().toLocaleDateString("bn-BD"))}
      </table>
    </div>

    ${qrDataUrl ? `
      <div class="panel" style="margin-top:14px">
        <div class="panel-title">যাচাই</div>
        <div class="qr-row">
          <img src="${qrDataUrl}" alt="QR"/>
          <div class="qr-note">QR কোড স্ক্যান করে এই রসিদটি যাচাই করুন।<br/><span class="mono">${san(verifyUrl)}</span></div>
        </div>
      </div>
    ` : ""}

    <div class="signs">
      <div class="sign-box"><div class="sign-line"></div><div class="sign-l">করদাতার স্বাক্ষর</div></div>
      <div class="sign-box"><div class="sign-line"></div><div class="sign-l">কর আদায়কারী</div></div>
    </div>
  `;
}

function buildStyles(paperWidth: PaperWidth, colorMode: ColorMode): string {
  const is80 = paperWidth === "80mm";
  const isA5 = paperWidth === "a5";
  // A5 mode: print on A4 portrait, two A5 receipts per page (stacked vertically).
  const pageSize = is80 ? "80mm auto" : "A4";
  const pageMargin = is80 ? "4mm" : isA5 ? "0" : "12mm";
  const baseFont = is80 ? "12px" : isA5 ? "12px" : "14px";
  const docPad = is80 ? "6px" : isA5 ? "0" : "8px";

  // Mode tokens
  const bw = colorMode === "bw";
  const grad      = bw ? "#ffffff" : "linear-gradient(135deg,#0e7c4a 0%,#16a34a 45%,#0ea5e9 100%)";
  const headInk   = bw ? "#000000" : "#ffffff";
  const headShdw  = bw ? "none"   : "0 10px 25px -10px rgba(14,124,74,.45)";
  const badgeBg   = bw ? "#ffffff" : "rgba(255,255,255,.95)";
  const badgeInk  = bw ? "#000000" : "#0e7c4a";
  const badgeBd   = bw ? "2px solid #000" : "none";
  const ribbonBg  = bw ? "#ffffff" : "rgba(255,255,255,.18)";
  const ribbonBd  = bw ? "1.5px solid #000" : "1px solid rgba(255,255,255,.35)";
  const panelBd   = bw ? "1.5px solid #000" : "1px solid #e2e8f0";
  const panelShd  = bw ? "none" : "0 4px 14px -8px rgba(15,23,42,.12)";
  const panelHdBg = bw ? "#ffffff" : "linear-gradient(90deg,#ecfdf5,#e0f2fe,#fef3c7)";
  const panelHdInk= bw ? "#000000" : "#0e7c4a";
  const panelHdBd = bw ? "2px solid #000" : "1px solid #e2e8f0";
  const cellBd    = bw ? "1px solid #000" : "1px solid #f1f5f9";
  const rowAlt    = bw ? "#ffffff" : "#f8fafc";
  const labelBg   = bw ? "#ffffff" : "#f1f9f4";
  const labelInk  = bw ? "#000000" : "#475569";
  const labelLft  = bw ? "3px solid #000" : "3px solid #16a34a";
  const monoInk   = bw ? "#000000" : "#0e7c4a";
  const totalBg   = bw ? "#ffffff" : "#ecfdf5";
  const totalInk  = bw ? "#000000" : "#064e3b";

  // A5 doc fits exactly half of A4 portrait (A4 = 297mm tall, half ≈ 148.5mm).
  // We force every .doc to that height so two receipts land on one A4 sheet,
  // with a dashed cut line between them.
  const a5DocHeight = "148.5mm";
  const a5DocPad = "10mm 10mm 8mm";

  return `
    ${NIKOSH_FONT_CSS}
    @page { size: ${pageSize}; margin: ${pageMargin}; }
    *{box-sizing:border-box;margin:0;padding:0}
    html,body{background:#fff}
    body{font-family:${PRINT_FONT_FAMILY};color:#0f172a;padding:${docPad};line-height:1.6;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact;font-size:${baseFont}}
    .doc{max-width:${is80 ? "100%" : isA5 ? "100%" : "780px"};margin:0 auto;${isA5 ? `height:${a5DocHeight};padding:${a5DocPad};border-bottom:1px dashed #94a3b8;overflow:hidden;` : "page-break-after:always;"}}
    ${isA5 ? ".doc:nth-of-type(2n){border-bottom:0;page-break-after:always}.doc:last-of-type{border-bottom:0;page-break-after:auto}" : ".doc:last-child{page-break-after:auto}"}

    /* Header (matches print-record.ts head) */
    .head{position:relative;overflow:hidden;border-radius:${bw ? "0" : "18px"};padding:${is80 ? "12px 14px" : isA5 ? "12px 16px" : "20px 24px"};margin-bottom:${is80 ? "12px" : isA5 ? "10px" : "18px"};color:${headInk};background:${grad};box-shadow:${headShdw};${bw ? "border:2.5px solid #000;" : ""}}
    ${bw ? "" : ".head::after{content:\"\";position:absolute;right:-40px;top:-40px;width:180px;height:180px;border-radius:50%;background:rgba(255,255,255,.12)}"}
    .head-inner{position:relative;display:flex;align-items:center;gap:${is80 ? "12px" : "18px"};z-index:1}
    .head-badge{width:${is80 ? "48px" : isA5 ? "50px" : "60px"};height:${is80 ? "48px" : isA5 ? "50px" : "60px"};border-radius:${bw ? "0" : "16px"};background:${badgeBg};color:${badgeInk};display:flex;align-items:center;justify-content:center;font-size:${is80 ? "18px" : isA5 ? "18px" : "22px"};font-weight:800;${bw ? `border:${badgeBd};` : "box-shadow:0 4px 12px rgba(0,0,0,.18);"}}
    .head h1{font-size:${is80 ? "17px" : isA5 ? "18px" : "22px"};font-weight:800;letter-spacing:.3px;margin-bottom:4px;color:${headInk}}
    .subtitle{font-size:${is80 ? "12px" : "13px"};opacity:${bw ? "1" : ".95"};font-weight:500}
    .ribbon{display:inline-block;margin-top:6px;background:${ribbonBg};padding:3px 12px;border-radius:${bw ? "0" : "999px"};font-size:11px;font-weight:600;letter-spacing:.4px;border:${ribbonBd};color:${headInk}}

    /* Panel */
    .panel{border:${panelBd};border-radius:${bw ? "0" : "14px"};overflow:hidden;background:#fff;box-shadow:${panelShd}}
    .panel-title{padding:${is80 ? "8px 12px" : isA5 ? "6px 12px" : "10px 16px"};font-size:${is80 ? "11px" : "12px"};font-weight:700;letter-spacing:.5px;text-transform:uppercase;color:${panelHdInk};background:${panelHdBg};border-bottom:${panelHdBd}}
    table{width:100%;border-collapse:collapse}
    td{padding:${is80 ? "8px 12px" : isA5 ? "5px 12px" : "10px 16px"};border-bottom:${cellBd};font-size:${is80 ? "12px" : isA5 ? "12px" : "13.5px"};vertical-align:top}
    tr:last-child td{border-bottom:0}
    tr:nth-child(even) td{background:${rowAlt}}
    td.label{width:${is80 ? "42%" : "38%"};font-weight:600;color:${labelInk};background:${labelBg} !important;border-right:${labelLft}}
    td.mono{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;color:${monoInk};font-weight:600}
    td.mono.num{text-align:right}
    tr.total td{background:${totalBg} !important;color:${totalInk};font-weight:800;font-size:${is80 ? "13px" : "15px"};border-top:${bw ? "2px solid #000" : "2px solid #16a34a"}}
    tr.total td.label{background:${totalBg} !important;color:${totalInk}}
    tr.total td.mono{color:${totalInk}}

    /* QR row */
    .qr-row{display:flex;gap:${is80 ? "10px" : "14px"};align-items:center;padding:${is80 ? "10px 12px" : isA5 ? "8px 12px" : "12px 16px"}}
    .qr-row img{width:${is80 ? "64px" : isA5 ? "60px" : "80px"};height:${is80 ? "64px" : isA5 ? "60px" : "80px"};image-rendering:pixelated;${bw ? "border:1px solid #000;" : ""}}
    .qr-note{font-size:${is80 ? "10.5px" : "11.5px"};color:${bw ? "#000" : "#475569"};line-height:1.5;word-break:break-all}

    /* Signatures */
    .signs{display:${is80 ? "none" : "grid"};grid-template-columns:1fr 1fr;gap:${isA5 ? "26px" : "44px"};margin-top:${isA5 ? "10px" : "26px"}}
    .sign-box{text-align:center}
    .sign-line{border-top:${bw ? "1.2px solid #000" : "1.4px dashed #94a3b8"};margin-bottom:4px;height:${isA5 ? "16px" : "30px"}}
    .sign-l{font-size:${isA5 ? "10.5px" : "11.5px"};color:${bw ? "#000" : "#475569"};font-weight:600}

    ${ORG_PRINT_CSS}
    ${bw ? ".org-header{filter:grayscale(1) contrast(1.1)}" : ""}
    ${isA5 ? ".org-header{margin-bottom:6px;padding-bottom:6px}" : ""}

    .toolbar{position:sticky;top:0;background:#fff;border-bottom:1px solid #e2e8f0;padding:8px;display:flex;gap:8px;justify-content:center;z-index:10;flex-wrap:wrap}
    .toolbar button{padding:6px 14px;border:1px solid #0f172a;background:#fff;color:#0f172a;border-radius:6px;cursor:pointer;font-size:13px;font-weight:600}
    .toolbar button.primary{background:#0f172a;color:#fff}
    .hint{text-align:center;font-size:11px;color:#64748b;padding:4px 8px 8px}
    @media print{.toolbar,.hint{display:none}body{padding:0}.head{box-shadow:none}${isA5 ? ".doc{border-bottom-style:dashed!important}" : ""}}
  `;
}

export async function printTaxReceipt(
  records: TaxRecord | TaxRecord[],
  options: TaxReceiptOptions = {},
) {
  const opts: Required<TaxReceiptOptions> = {
    paperWidth: options.paperWidth ?? "a5",
    mode: options.mode ?? "print",
    colorMode: options.colorMode ?? "color",
  };
  const list = Array.isArray(records) ? records : [records];
  if (list.length === 0) return;

  const winWidth = opts.paperWidth === "80mm" ? 420 : 820;
  const w = window.open("", "_blank", `width=${winWidth},height=1000`);
  if (!w) { alert("পপআপ অনুমতি দিন"); return; }

  const bodies = await Promise.all(list.map((r) => buildReceiptBody(r, opts)));
  const title = list.length === 1
    ? `কর রসিদ — ${list[0].taxpayer_name || list[0].holding_no || "Tax Receipt"}`
    : `কর রসিদ — ${list.length} টি`;

  const orgHeader = renderOrgPrintHeader(orgStore.get());
  const orgFooter = renderOrgPrintFooter(undefined, { signatureCount: 0 });

  const downloadHint = opts.mode === "download"
    ? `<div class="hint">PDF সেভ করতে: প্রিন্ট ডায়ালগে "Destination" থেকে <b>Save as PDF</b> বেছে নিন।</div>`
    : "";

  const docs = bodies.map((b) => `<div class="doc">${orgHeader}${b}${orgFooter}</div>`).join("\n");

  w.document.write(`<!doctype html><html lang="bn"><head>
    <meta charset="utf-8"/>
    <title>${san(title)}</title>
    <style>${buildStyles(opts.paperWidth, opts.colorMode)}</style>
  </head><body>
    <div class="toolbar">
      <button class="primary" onclick="window.print()">${opts.mode === "download" ? "PDF সেভ করুন" : "প্রিন্ট"}</button>
      <button onclick="window.close()">বন্ধ</button>
      <span style="font-size:12px;color:#64748b;align-self:center">রঙ্গিন প্রিন্ট মোড</span>
    </div>
    ${downloadHint}
    ${docs}
    <script>
      ${opts.mode === "print" ? "setTimeout(()=>window.print(),500);" : ""}
    </script>
  </body></html>`);
  w.document.close();
}
