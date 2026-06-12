// Modern tax receipt — ইউনিয়ন কর / হোল্ডিং ট্যাক্স
// Two print-optimized variants:
//   • "bw"    — pure black-and-white, ink-light, prints crisply on any laser/inkjet
//   • "color" — single-accent modern color design (emerald), tasteful color usage
import QRCode from "qrcode";
import {
  NIKOSH_FONT_CSS, PRINT_FONT_FAMILY, ORG_PRINT_CSS,
  renderOrgPrintHeader, orgStore,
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

function esc(s: unknown) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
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
  const bn = "০১২৩৪৫৬৭৮৯";
  let en = "";
  for (const ch of s) {
    const i = bn.indexOf(ch);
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

async function buildReceiptBody(r: TaxRecord, opts: Required<TaxReceiptOptions>): Promise<string> {
  const verifyUrl = `${window.location.origin}/verify/${r.id}`;
  let qrDataUrl = "";
  try { qrDataUrl = await QRCode.toDataURL(verifyUrl, { width: 200, margin: 1 }); } catch {}

  const annual = pickAnnualTax(r);
  const arrears = Math.max(0, Number(r.due_amount) || 0);
  const totalDue = annual.amount + arrears;
  const org = orgStore.get();
  const showOrgHeader = opts.colorMode === "color"; // color mode keeps gradient org-header; BW uses its own header

  return `
    <div class="receipt ${opts.colorMode === "bw" ? "is-bw" : "is-color"}">
      ${opts.colorMode === "bw" ? `
        <!-- Decorative corner ornaments (B&W only) -->
        <span class="bw-corner tl"></span>
        <span class="bw-corner tr"></span>
        <span class="bw-corner bl"></span>
        <span class="bw-corner br"></span>
      ` : ""}

      ${showOrgHeader ? renderOrgPrintHeader(org) : ""}

      ${opts.colorMode === "bw" ? `
        <div class="bw-head">
          <div class="bw-head-rule"></div>
          <div class="bw-monogram" aria-hidden="true">
            <svg viewBox="0 0 48 48" width="42" height="42">
              <polygon points="24,3 44,14 44,34 24,45 4,34 4,14" fill="none" stroke="#000" stroke-width="2"/>
              <polygon points="24,9 39,17 39,31 24,39 9,31 9,17" fill="none" stroke="#000" stroke-width="1"/>
              <text x="24" y="30" text-anchor="middle" font-family="serif" font-size="16" font-weight="800" fill="#000">কর</text>
            </svg>
          </div>
          ${org.name ? `<div class="bw-org">${esc(org.name)}</div>` : ""}
          ${[org.union && `${org.union} ইউনিয়ন`, org.upazila, org.district].filter(Boolean).length
            ? `<div class="bw-sub">${esc([org.union && `${org.union} ইউনিয়ন`, org.upazila, org.district].filter(Boolean).join(" • "))}</div>` : ""}
          <div class="bw-ribbon"><span class="bw-ribbon-inner">কর রসিদ</span></div>
          <div class="bw-stitle">ইউনিয়ন কর &nbsp;◆&nbsp; হোল্ডিং ট্যাক্স</div>
          <div class="bw-head-rule"></div>
        </div>
      ` : `
        <div class="r-head">
          <div class="r-title">কর রসিদ</div>
          <div class="r-sub">ইউনিয়ন কর / হোল্ডিং ট্যাক্স</div>
        </div>
      `}

      ${opts.colorMode === "bw" ? `<div class="bw-divider"><span></span><span class="dot"></span><span></span></div>` : ""}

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
          ${opts.colorMode === "bw" ? `<span class="bw-bracket lt"></span><span class="bw-bracket rt"></span><span class="bw-bracket lb"></span><span class="bw-bracket rb"></span>` : ""}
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
        <div class="qr-note">যাচাই করুন<br/><span class="mono">${esc(verifyUrl)}</span></div>
      </div>` : ""}

      ${opts.colorMode === "bw" ? `<div class="bw-divider"><span></span><span class="dot"></span><span></span></div>` : ""}

      <div class="foot">${esc(org.name || "ইউনিয়ন পরিষদ")} • ${esc(new Date().toLocaleString("bn-BD"))}</div>
    </div>
  `;
}

function buildStyles(paperWidth: PaperWidth, colorMode: ColorMode): string {
  const is80 = paperWidth === "80mm";
  const isA5 = paperWidth === "a5";
  const pageSize = is80 ? "80mm auto" : "A4";
  const pageMargin = is80 ? "4mm" : isA5 ? "0" : "12mm";
  const baseFont = is80 ? "12px" : isA5 ? "11px" : "13px";
  const recW = is80 ? "calc(80mm - 8mm)" : isA5 ? "100%" : "190mm";
  const innerPad = is80 ? "6px" : isA5 ? "7mm 9mm" : "10mm";

  // ---- Theme tokens (color vs black-and-white) ----
  const isBW = colorMode === "bw";
  const accent     = isBW ? "#000000" : "#0e7c4a"; // emerald
  const accentSoft = isBW ? "#000000" : "#16a34a";
  const ink        = isBW ? "#000000" : "#0f172a";
  const mute       = isBW ? "#000000" : "#64748b";
  const muteSoft   = isBW ? "#000000" : "#94a3b8";
  const ruleStrong = isBW ? "#000000" : "#cbd5e1";
  const ruleSoft   = isBW ? "#000000" : "#e2e8f0";
  const ruleHair   = isBW ? "#666666" : "#f1f5f9";
  const chipBg     = isBW ? "#ffffff" : "#f8fafc";
  const totalBg    = isBW ? "#ffffff" : "#ecfdf5";
  const totalInk   = isBW ? "#000000" : "#064e3b";
  const headBand   = isBW ? "transparent" : "linear-gradient(90deg,#0e7c4a 0%,#16a34a 60%,#0ea5e9 100%)";
  const headInk    = isBW ? "#000000" : "#ffffff";

  return `
    ${NIKOSH_FONT_CSS}
    @page { size: ${pageSize}; margin: ${pageMargin}; }
    *{box-sizing:border-box;margin:0;padding:0}
    html,body{background:${isA5 && !isBW ? "#fff" : "#fff"}}
    body{font-family:${PRINT_FONT_FAMILY};color:${ink};font-size:${baseFont};line-height:1.45;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .receipt{
      width:${isA5 ? "210mm" : recW};
      ${isA5 ? "height:148.5mm;" : ""}
      margin:0 auto ${is80 ? "0" : isA5 ? "0" : "10mm"};
      padding:${innerPad};
      background:#fff;
      ${isA5
        ? `border-bottom:${isBW ? "1.5px dashed #000" : "1.5px dashed #94a3b8"};page-break-inside:avoid;overflow:hidden;`
        : "page-break-after:always;"}
      ${is80 || isA5 ? "" : `border:${isBW ? "1.5px solid #000" : "1px solid #e2e8f0"};border-radius:${isBW ? "0" : "12px"};`}
      position:relative;
    }
    ${isA5 ? ".receipt:nth-child(2n){border-bottom:none;page-break-after:always}" : ".receipt:last-child{page-break-after:auto}"}

    /* ===== Color-mode head (kept minimal — org-header above already shows the band) ===== */
    .r-head{text-align:center;padding-bottom:${isA5 ? "5px" : "8px"};margin-bottom:${isA5 ? "6px" : "10px"};border-bottom:${isBW ? "2px solid #000" : `1px solid ${ruleSoft}`}}
    .r-title{font-size:${is80 ? "14px" : isA5 ? "15px" : "19px"};font-weight:700;color:${ink};letter-spacing:.3px}
    .r-sub{font-size:${is80 ? "10px" : isA5 ? "10px" : "12px"};color:${mute};margin-top:2px;font-weight:500}

    /* ===== B&W mode header (modern, layered shapes) ===== */
    .bw-head{text-align:center;padding:${isA5 ? "8px 6px 10px" : "12px 8px 14px"};margin-bottom:${isA5 ? "6px" : "10px"};position:relative}
    .bw-head-rule{height:0;border-top:2px solid #000;position:relative;margin:2px 0}
    .bw-head-rule:first-child::before,.bw-head-rule:last-child::before{content:"";position:absolute;left:50%;top:50%;width:8px;height:8px;background:#000;transform:translate(-50%,-50%) rotate(45deg)}
    .bw-head-rule:first-child{margin-bottom:${isA5 ? "6px" : "8px"}}
    .bw-head-rule:last-child{margin-top:${isA5 ? "6px" : "8px"}}
    .bw-monogram{display:flex;justify-content:center;margin-bottom:${isA5 ? "3px" : "5px"}}
    .bw-monogram svg{width:${isA5 ? "34px" : "44px"};height:${isA5 ? "34px" : "44px"}}
    .bw-org{font-size:${is80 ? "13px" : isA5 ? "14px" : "17px"};font-weight:800;letter-spacing:.4px;color:#000}
    .bw-sub{font-size:${is80 ? "9.5px" : isA5 ? "10px" : "11px"};color:#000;margin-top:2px;letter-spacing:.3px}
    .bw-ribbon{display:flex;justify-content:center;margin-top:${isA5 ? "5px" : "8px"}}
    .bw-ribbon-inner{position:relative;display:inline-block;padding:${isA5 ? "3px 22px" : "5px 28px"};font-size:${is80 ? "13px" : isA5 ? "14px" : "17px"};font-weight:800;letter-spacing:3px;color:#000;border:2px solid #000;background:#fff}
    .bw-ribbon-inner::before,.bw-ribbon-inner::after{content:"";position:absolute;top:50%;width:0;height:0;border:${isA5 ? "8px" : "10px"} solid transparent}
    .bw-ribbon-inner::before{left:-${isA5 ? "16px" : "20px"};border-right-color:#000;transform:translateY(-50%)}
    .bw-ribbon-inner::after{right:-${isA5 ? "16px" : "20px"};border-left-color:#000;transform:translateY(-50%)}
    .bw-stitle{font-size:${is80 ? "9.5px" : isA5 ? "10px" : "11px"};color:#000;margin-top:${isA5 ? "4px" : "6px"};font-style:italic;letter-spacing:.5px}

    /* Decorative corner ornaments */
    .bw-corner{position:absolute;width:${isA5 ? "16px" : "22px"};height:${isA5 ? "16px" : "22px"};pointer-events:none}
    .bw-corner.tl{top:6px;left:6px;border-top:2px solid #000;border-left:2px solid #000}
    .bw-corner.tr{top:6px;right:6px;border-top:2px solid #000;border-right:2px solid #000}
    .bw-corner.bl{bottom:6px;left:6px;border-bottom:2px solid #000;border-left:2px solid #000}
    .bw-corner.br{bottom:6px;right:6px;border-bottom:2px solid #000;border-right:2px solid #000}

    /* Diamond-dot divider */
    .bw-divider{display:flex;align-items:center;gap:6px;margin:${isA5 ? "4px 0" : "8px 0"}}
    .bw-divider > span{flex:1;height:1px;background:#000}
    .bw-divider .dot{flex:0 0 auto;width:7px;height:7px;background:#000;transform:rotate(45deg);border-radius:1px}

    /* ===== Meta row ===== */
    .r-meta{display:grid;grid-template-columns:repeat(3,1fr);gap:${isA5 ? "4px" : "6px"};margin-bottom:${isA5 ? "6px" : "10px"};font-size:${is80 ? "10px" : isA5 ? "10px" : "11.5px"}}
    .r-meta > div{position:relative;display:flex;flex-direction:column;padding:${isA5 ? "4px 8px" : "6px 10px"};background:${chipBg};border-radius:${isBW ? "0" : "5px"};border:${isBW ? "1px solid #000" : `1px solid ${ruleHair}`}}
    ${isBW ? `.r-meta > div::before{content:"";position:absolute;top:-1px;left:-1px;width:6px;height:6px;border-top:2px solid #000;border-left:2px solid #000}
              .r-meta > div::after{content:"";position:absolute;bottom:-1px;right:-1px;width:6px;height:6px;border-bottom:2px solid #000;border-right:2px solid #000}` : ""}
    .r-meta .ml{font-size:${isA5 ? "8.5px" : "9.5px"};color:${isBW ? "#000" : muteSoft};font-weight:${isBW ? "700" : "500"};text-transform:uppercase;letter-spacing:.4px}
    .r-meta .mv{font-weight:700;color:${ink};margin-top:1px}

    /* ===== Who block ===== */
    .who{border:${isBW ? "1.5px solid #000" : `1px solid ${ruleSoft}`};border-radius:${isBW ? "0" : "6px"};padding:${isA5 ? "6px 8px" : "8px 10px"};margin-bottom:${isA5 ? "6px" : "10px"};font-size:${is80 ? "11px" : isA5 ? "10.5px" : "12px"}}
    .who-row{display:flex;gap:8px;padding:2px 0;border-bottom:${isBW ? "1px dotted #000" : `1px dotted ${ruleSoft}`}}
    .who-row:last-child{border-bottom:none}
    .who-grid{display:grid;grid-template-columns:${is80 ? "1fr" : "repeat(3,1fr)"};gap:2px 12px;padding:3px 0;border-bottom:${isBW ? "1px dotted #000" : `1px dotted ${ruleSoft}`}}
    .who-grid > div{display:flex;gap:6px;padding:1px 0}
    .who-l{color:${isBW ? "#000" : mute};min-width:${is80 ? "70px" : "62px"};font-weight:${isBW ? "600" : "500"}}
    .who-r{font-weight:700;color:${ink};flex:1;word-break:break-word}

    /* ===== Calculation block ===== */
    .calc{border:${isBW ? "1.5px solid #000" : `1px solid ${ruleSoft}`};border-radius:${isBW ? "0" : "6px"};overflow:hidden;margin-bottom:${isA5 ? "6px" : "10px"}}
    .calc-row{display:flex;justify-content:space-between;align-items:center;padding:${isA5 ? "6px 12px" : "9px 14px"};font-size:${is80 ? "11px" : isA5 ? "11px" : "13px"};border-bottom:${isBW ? "1px solid #000" : `1px solid ${ruleHair}`}}
    .calc-row:last-child{border-bottom:none}
    .calc-row span:first-child{color:${isBW ? "#000" : "#475569"};font-weight:${isBW ? "600" : "500"}}
    .calc-row span:last-child{font-weight:700;color:${ink}}
    .calc-row.total{
      position:relative;
      background:${totalBg};
      border-top:${isBW ? "2.5px double #000" : `2px solid ${accent}`};
      ${isBW ? `border-bottom:2.5px double #000;` : ""}
      -webkit-print-color-adjust:exact;print-color-adjust:exact;
    }
    .calc-row.total span{color:${totalInk};font-size:${is80 ? "13px" : isA5 ? "13px" : "15px"};font-weight:800;letter-spacing:.3px}
    ${isBW ? `
      .calc-row.total .bw-bracket{position:absolute;width:10px;height:10px}
      .calc-row.total .bw-bracket.lt{top:2px;left:2px;border-top:2px solid #000;border-left:2px solid #000}
      .calc-row.total .bw-bracket.rt{top:2px;right:2px;border-top:2px solid #000;border-right:2px solid #000}
      .calc-row.total .bw-bracket.lb{bottom:2px;left:2px;border-bottom:2px solid #000;border-left:2px solid #000}
      .calc-row.total .bw-bracket.rb{bottom:2px;right:2px;border-bottom:2px solid #000;border-right:2px solid #000}
    ` : ""}

    .mono{font-family:ui-monospace,SFMono-Regular,Menlo,monospace}

    /* ===== Signature ===== */
    .sign{display:${is80 ? "none" : "grid"};grid-template-columns:1fr 1fr;gap:${isA5 ? "20px" : "40px"};margin:${isA5 ? "10px 0 6px" : "16px 0 10px"}}
    .sign-box{text-align:center}
    .sign-line{border-top:${isBW ? "1px solid #000" : `1px dashed ${muteSoft}`};margin-bottom:3px;height:${isA5 ? "18px" : "26px"}}
    .sign-l{font-size:${isA5 ? "9px" : "10px"};color:${isBW ? "#000" : mute};font-weight:${isBW ? "600" : "400"}}

    /* ===== QR ===== */
    .qr-row{display:flex;align-items:center;gap:${isA5 ? "8px" : "12px"};padding:${isA5 ? "5px 8px" : "8px 10px"};background:${isBW ? "#fff" : chipBg};border:${isBW ? "1.5px solid #000" : `1px dashed ${ruleStrong}`};border-radius:${isBW ? "0" : "6px"}}
    .qr-row img{width:${is80 ? "70px" : isA5 ? "56px" : "78px"};height:${is80 ? "70px" : isA5 ? "56px" : "78px"};image-rendering:pixelated}
    .qr-note{font-size:${isA5 ? "9px" : "10px"};color:${isBW ? "#000" : "#475569"};line-height:1.4;word-break:break-all;flex:1}

    .foot{margin-top:${isA5 ? "4px" : "8px"};text-align:center;font-size:${isA5 ? "8.5px" : "10px"};color:${isBW ? "#000" : mute};${isBW ? "border-top:1px solid #000;padding-top:4px;" : ""}}

    ${ORG_PRINT_CSS}
    ${isA5 ? ".org-header{padding:4px 8px;margin-bottom:6px}.org-name{font-size:14px}.org-sub{font-size:9px}.org-logo{width:38px;height:38px}" : ""}
    ${isBW ? `
      /* Override the colorful org header gradient for B&W (not used, but defensive) */
      .org-header{display:none}
    ` : `
      .org-header{background:${headBand};color:${headInk}}
    `}

    .toolbar{position:sticky;top:0;background:#fff;border-bottom:1px solid #e2e8f0;padding:8px;display:flex;gap:8px;justify-content:center;z-index:10;flex-wrap:wrap}
    .toolbar button{padding:6px 14px;border:1px solid #0f172a;background:#fff;color:#0f172a;border-radius:6px;cursor:pointer;font-size:13px;font-weight:600}
    .toolbar button.primary{background:#0f172a;color:#fff}
    .hint{text-align:center;font-size:11px;color:#64748b;padding:4px 8px 8px}
    @media print{.toolbar,.hint{display:none}body{background:#fff}.receipt{${is80 || isA5 ? "" : "border:none;"}border-radius:0}}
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
    <style>${buildStyles(opts.paperWidth, opts.colorMode)}</style>
  </head><body>
    <div class="toolbar">
      <button class="primary" onclick="window.print()">${opts.mode === "download" ? "PDF সেভ করুন" : "প্রিন্ট"}</button>
      <button onclick="window.close()">বন্ধ</button>
      <span style="font-size:12px;color:#64748b;align-self:center">${opts.colorMode === "bw" ? "সাদা-কালো প্রিন্ট মোড" : "রঙ্গিন প্রিন্ট মোড"}</span>
    </div>
    ${downloadHint}
    ${bodies.join("\n")}
    <script>
      ${opts.mode === "print" ? "setTimeout(()=>window.print(),500);" : ""}
    </script>
  </body></html>`);
  w.document.close();
}
