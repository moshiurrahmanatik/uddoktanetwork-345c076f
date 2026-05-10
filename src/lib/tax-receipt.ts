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

export type PaperWidth = "80mm" | "a4";
export type PrintMode = "print" | "download";

export type TaxReceiptOptions = {
  paperWidth?: PaperWidth;        // default "80mm"
  showYearlyDues?: boolean;       // default true
  mode?: PrintMode;               // default "print" (auto window.print)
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

  const total = Number(r.total_tax) || 0;
  const paid = Number(r.paid_amount) || 0;
  const due = Number(r.due_amount) || Math.max(0, total - paid);

  const yearly = (r.yearly_dues ?? {}) as Record<string, number>;
  const yearEntries = Object.entries(yearly).filter(([, v]) => Number(v) > 0);
  const yearRows = opts.showYearlyDues && yearEntries.length
    ? yearEntries.map(([k, v]) => `<tr><td class="l">${esc(k)}</td><td class="r">${bnTk(v)}</td></tr>`).join("")
    : "";

  return `
    <div class="receipt">
      ${renderOrgPrintHeader(orgStore.get())}
      <div class="title">ইউনিয়ন কর রসিদ</div>
      <table class="kv">
        <tr><td class="l">রসিদ নং</td><td class="r mono">${esc(formatReceiptNo(r.id))}</td></tr>
        <tr><td class="l">তারিখ</td><td class="r">${esc(new Date().toLocaleDateString("bn-BD"))}</td></tr>
        ${r.holding_no ? `<tr><td class="l">হোল্ডিং নং</td><td class="r">${esc(r.holding_no)}</td></tr>` : ""}
        ${r.ward ? `<tr><td class="l">ওয়ার্ড</td><td class="r">${esc(r.ward)}</td></tr>` : ""}
        ${r.year ? `<tr><td class="l">অর্থবছর</td><td class="r">${esc(r.year)}</td></tr>` : ""}
      </table>
      <div class="sec">করদাতার তথ্য</div>
      <table class="kv">
        ${r.taxpayer_name ? `<tr><td class="l">নাম</td><td class="r">${esc(r.taxpayer_name)}</td></tr>` : ""}
        ${r.father_name ? `<tr><td class="l">পিতা/স্বামী</td><td class="r">${esc(r.father_name)}</td></tr>` : ""}
        ${r.address ? `<tr><td class="l">ঠিকানা</td><td class="r">${esc(r.address)}</td></tr>` : ""}
        ${r.mobile ? `<tr><td class="l">মোবাইল</td><td class="r">${esc(r.mobile)}</td></tr>` : ""}
        ${r.nid ? `<tr><td class="l">NID</td><td class="r">${esc(r.nid)}</td></tr>` : ""}
      </table>
      ${yearRows ? `<div class="sec">বার্ষিক ধার্য</div><table class="kv">${yearRows}</table>` : ""}
      <div class="sec">হিসাব</div>
      <table class="kv">
        <tr><td class="l">মোট কর</td><td class="r">${bnTk(total)}</td></tr>
        <tr><td class="l">আদায়কৃত</td><td class="r">${bnTk(paid)}</td></tr>
      </table>
      <div class="due-row"><span>বকেয়া</span><span class="${due > 0 ? "bad" : "good"}">${bnTk(due)}</span></div>
      <div class="status-wrap">
        <span class="status ${due <= 0 ? "ok" : "bad-bg"}">
          ${due <= 0 ? "✓ সম্পূর্ণ পরিশোধিত" : "বকেয়া রয়েছে"}
        </span>
      </div>
      ${qrDataUrl ? `<div class="qr"><img src="${qrDataUrl}" alt="QR"/></div>
      <div class="verify">যাচাই করুন:<br/>${esc(verifyUrl)}</div>` : ""}
      <div class="foot">${esc(new Date().toLocaleString("bn-BD"))}<br/>${esc(orgStore.get().name || "ইউনিয়ন পরিষদ")}</div>
    </div>
  `;
}

function buildStyles(paperWidth: PaperWidth): string {
  const is80 = paperWidth === "80mm";
  return `
    ${NIKOSH_FONT_CSS}
    @page { size: ${is80 ? "80mm auto" : "A4"}; margin: ${is80 ? "4mm" : "12mm"}; }
    *{box-sizing:border-box;margin:0;padding:0}
    html,body{background:#fff}
    body{font-family:${PRINT_FONT_FAMILY};color:#111;padding:${is80 ? "6px" : "0"};font-size:${is80 ? "12px" : "13px"};line-height:1.45;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .receipt{width:${is80 ? "calc(80mm - 8mm)" : "100%"};max-width:${is80 ? "72mm" : "190mm"};margin:0 auto ${is80 ? "0" : "10mm"};padding:${is80 ? "0" : "6mm"};${is80 ? "" : "border:1px solid #000;border-radius:4px;"}page-break-after:always}
    .receipt:last-child{page-break-after:auto}
    .title{font-size:${is80 ? "13px" : "16px"};font-weight:700;margin:8px 0 6px;text-align:center;border-top:1px dashed #555;border-bottom:1px dashed #555;padding:5px 0;letter-spacing:.5px}
    table.kv{width:100%;font-size:${is80 ? "11px" : "12px"};margin-top:4px;border-collapse:collapse}
    table.kv td{padding:2px 0;vertical-align:top;line-height:1.4}
    td.l{color:#555;width:42%;padding-right:4px}
    td.r{text-align:right;font-weight:600;word-break:break-word}
    td.r.mono{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.5px}
    .sec{margin-top:8px;border-top:1px dashed #555;padding-top:5px;font-size:${is80 ? "11px" : "12px"};font-weight:700;letter-spacing:.3px}
    .due-row{margin-top:6px;border-top:1px dashed #555;padding-top:5px;display:flex;justify-content:space-between;font-weight:700;font-size:${is80 ? "13px" : "14px"}}
    .due-row .bad{color:#b91c1c}
    .due-row .good{color:#047857}
    .status-wrap{text-align:center;margin-top:6px}
    .status{display:inline-block;padding:3px 12px;border-radius:99px;font-size:11px;font-weight:600}
    .status.ok{background:#d1fae5;color:#047857}
    .status.bad-bg{background:#fee2e2;color:#b91c1c}
    .qr{margin:10px auto 4px;text-align:center;display:flex;justify-content:center}
    .qr img{width:${is80 ? "110px" : "130px"};height:${is80 ? "110px" : "130px"};display:block;image-rendering:pixelated}
    .verify{font-size:10px;color:#555;text-align:center;word-break:break-all;line-height:1.35;margin-top:2px}
    .foot{margin-top:8px;text-align:center;font-size:10px;color:#666;border-top:1px dashed #555;padding-top:5px;line-height:1.4}
    ${ORG_PRINT_CSS}
    .org-header{margin-bottom:4px;border-bottom-width:1px}
    .org-name{font-size:${is80 ? "13px" : "15px"}}
    .org-sub{font-size:${is80 ? "10px" : "11px"}}
    .toolbar{position:sticky;top:0;background:#fff;border-bottom:1px solid #ddd;padding:8px;display:flex;gap:8px;justify-content:center;z-index:10}
    .toolbar button{padding:6px 14px;border:1px solid #333;background:#fff;border-radius:6px;cursor:pointer;font-size:13px}
    .toolbar button.primary{background:#111;color:#fff}
    .hint{text-align:center;font-size:11px;color:#666;padding:4px 8px 8px}
    @media print{.toolbar,.hint{display:none}}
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
