// Printable tax receipt — official UP "ট্যাক্স, রেট ও বিবিধ প্রাপ্তি রশিদ বই" layout.
// Supports 80mm thermal, A5 (two-per-A4 landscape feel) & A4 paper, multi-print,
// and a "save as PDF" mode (no auto-print trigger).
import QRCode from "qrcode";
import {
  NIKOSH_FONT_CSS, PRINT_FONT_FAMILY, ORG_PRINT_CSS,
  orgStore,
} from "@/lib/org-store";
import type { TaxRecord } from "@/lib/tax-store";
import { formatReceiptNo } from "@/lib/utils";

export type PaperWidth = "80mm" | "a5" | "a4";
export type PrintMode = "print" | "download";

export type TaxReceiptOptions = {
  paperWidth?: PaperWidth;        // default "80mm"
  showYearlyDues?: boolean;       // kept for API compatibility (unused in new layout)
  mode?: PrintMode;               // default "print"
  annualYear?: string;            // selected fiscal year drives col-4 current period
};

function esc(s: unknown) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}

const bn = (n: number | string) => Number(n || 0).toLocaleString("bn-BD");
const enToBn = (s: string) => s.replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]);

// Bengali numerals + slash unit (e.g. "৳ ৩০০/=")
const bnTk = (n: number | string) => {
  const v = Number(n || 0);
  if (v <= 0) return "";
  return bn(v) + "/=";
};

// Simple Bengali "amount in words" — integer taka only.
function amountInWords(n: number): string {
  n = Math.floor(Math.max(0, Number(n) || 0));
  if (n === 0) return "শূন্য টাকা";
  const ones = ["","এক","দুই","তিন","চার","পাঁচ","ছয়","সাত","আট","নয়","দশ","এগারো","বারো","তেরো","চৌদ্দ","পনেরো","ষোলো","সতেরো","আঠারো","উনিশ","বিশ","একুশ","বাইশ","তেইশ","চব্বিশ","পঁচিশ","ছাব্বিশ","সাতাশ","আঠাশ","ঊনত্রিশ","ত্রিশ","একত্রিশ","বত্রিশ","তেত্রিশ","চৌত্রিশ","পঁইত্রিশ","ছত্রিশ","সাঁইত্রিশ","আটত্রিশ","ঊনচল্লিশ","চল্লিশ","একচল্লিশ","বিয়াল্লিশ","তেতাল্লিশ","চুয়াল্লিশ","পঁয়তাল্লিশ","ছেচল্লিশ","সাতচল্লিশ","আটচল্লিশ","ঊনপঞ্চাশ","পঞ্চাশ","একান্ন","বায়ান্ন","তিপ্পান্ন","চুয়ান্ন","পঞ্চান্ন","ছাপ্পান্ন","সাতান্ন","আটান্ন","ঊনষাট","ষাট","একষট্টি","বাষট্টি","তেষট্টি","চৌষট্টি","পঁইষট্টি","ছেষট্টি","সাতষট্টি","আটষট্টি","ঊনসত্তর","সত্তর","একাত্তর","বাহাত্তর","তিয়াত্তর","চুয়াত্তর","পঁচাত্তর","ছিয়াত্তর","সাতাত্তর","আটাত্তর","ঊনআশি","আশি","একাশি","বিরাশি","তিরাশি","চুরাশি","পঁচাশি","ছিয়াশি","সাতাশি","আটাশি","ঊননব্বই","নব্বই","একানব্বই","বিরানব্বই","তিরানব্বই","চুরানব্বই","পঁচানব্বই","ছিয়ানব্বই","সাতানব্বই","আটানব্বই","নিরানব্বই"];
  const seg = (x: number): string => {
    if (x === 0) return "";
    if (x < 100) return ones[x];
    return ones[Math.floor(x / 100)] + "শ" + (x % 100 ? " " + ones[x % 100] : "");
  };
  const parts: string[] = [];
  const crore = Math.floor(n / 10000000); n %= 10000000;
  const lakh = Math.floor(n / 100000); n %= 100000;
  const thou = Math.floor(n / 1000); n %= 1000;
  const rest = n;
  if (crore) parts.push(seg(crore) + " কোটি");
  if (lakh) parts.push(seg(lakh) + " লক্ষ");
  if (thou) parts.push(seg(thou) + " হাজার");
  if (rest) parts.push(seg(rest));
  return parts.join(" ").trim() + " টাকা";
}

const KHAT_ROWS: string[] = [
  "বসতবাড়ীর বাৎসরিক মূল্যের উপর কর",
  "ব্যবসা/ পেশা/ জীবিকার উপর কর",
  "সিনেমা/যাত্রা/থিয়েটার/অন্যান্য বিনোদন মূলক অনুষ্ঠানের উপর কর",
  "লাইসেন্স/ পারমিট ফি",
  "হাট-বাজার/ ফেরীঘাট/জলমহাল ইজারা বাবদ ফি",
  "ভূমি/ইমারত ভাড়া",
  "নিলামে বিক্রয়লব্ধ আয়",
  "জরিমানা (যদি থাকে)",
  "অন্যান্য দাবী আদায় (যদি থাকে)",
  "বিবিধ",
];

async function buildReceiptBody(r: TaxRecord, opts: Required<TaxReceiptOptions>): Promise<string> {
  const verifyUrl = `${window.location.origin}/verify/${r.id}`;
  let qrDataUrl = "";
  try {
    qrDataUrl = await QRCode.toDataURL(verifyUrl, { width: 180, margin: 1 });
  } catch { /* ignore */ }

  const org = orgStore.get();
  const yearly = (r.yearly_dues ?? {}) as Record<string, number>;
  const yearlyPaid = (r.yearly_paid ?? {}) as Record<string, number>;
  const selYear = opts.annualYear || r.year || "";

  // Column allocation for the খাত table (row 1 = বসতবাড়ীর বাৎসরিক মূল্যের উপর কর)
  let arrears = 0;     // col 3 — বিগত বছরের বকেয়া
  let current = 0;     // col 4 — চলতি অর্থবছর
  if (selYear && Number(yearly[selYear]) > 0) {
    current = Number(yearly[selYear]) || 0;
    for (const k of Object.keys(yearly)) {
      if (k === selYear) continue;
      const d = Number(yearly[k]) || 0;
      const p = Number(yearlyPaid[k]) || 0;
      arrears += Math.max(0, d - p);
    }
  } else {
    current = Number(r.total_tax) || 0;
    arrears = Math.max(0, (Number(r.due_amount) || 0) - current);
    if (arrears < 0) arrears = 0;
  }
  const totalRow = arrears + current;
  const assessSerial = r.serial_no != null ? enToBn(String(r.serial_no)) : "";

  // Header row label like "২০২৫ হইতে ২০২৬ পর্যন্ত সময়ের টাকা"
  const yearHeader = (() => {
    if (!selYear) return "চলতি অর্থবছরের টাকা";
    // Try split "২০২৫-২০২৬" or "2025-2026"
    const m = selYear.match(/(\S+?)\s*[-–—/]\s*(\S+)/);
    if (m) return `${m[1]} হইতে ${m[2]} পর্যন্ত সময়ের টাকা`;
    return `${selYear} সময়ের টাকা`;
  })();

  const dateStr = enToBn(new Date().toLocaleDateString("en-GB").replace(/\//g, "/"));
  const unionLine = [
    org.union || org.name,
    org.upazila ? `উপজেলা: ${org.upazila}` : "",
    org.district ? `জেলা: ${org.district}` : "",
  ].filter(Boolean).join(", ");

  const rowsHtml = KHAT_ROWS.map((label, idx) => {
    const sl = enToBn(String(idx + 1));
    const isFirst = idx === 0;
    return `<tr>
      <td class="c1">${sl}</td>
      <td class="c2">${esc(label)}</td>
      <td class="c3">${isFirst && arrears > 0 ? bnTk(arrears) : ""}</td>
      <td class="c4">${isFirst && current > 0 ? bnTk(current) : ""}</td>
      <td class="c5">${isFirst && totalRow > 0 ? bnTk(totalRow) : ""}</td>
      <td class="c6">${isFirst ? esc(assessSerial) : ""}</td>
    </tr>`;
  }).join("");

  return `
    <div class="receipt">
      <div class="hdr">
        <h1 class="rcpt-title">ট্যাক্স, রেট ও বিবিধ প্রাপ্তি রশিদ বই</h1>
        ${unionLine ? `<div class="union-line">${esc(unionLine)}।</div>` : ""}
      </div>

      <div class="info-row">
        <div class="ln"><span class="lbl">প্রদানকারীর নাম :</span> <span class="val">${esc(r.taxpayer_name || "")}</span></div>
        <div class="ln"><span class="lbl">পিতা/স্বামীর নাম :</span> <span class="val">${esc(r.father_name || "")}</span></div>
        <div class="ln rno"><span class="lbl">রশিদ নং</span> <span class="val mono">${esc(formatReceiptNo(r.id))}</span></div>
      </div>
      <div class="info-row">
        <div class="ln"><span class="lbl">গ্রাম :</span> <span class="val">${esc(r.address || "")}</span></div>
        <div class="ln"><span class="lbl">ওয়ার্ড নং</span> <span class="val">${esc(r.ward || "")}</span></div>
        <div class="ln"><span class="lbl">তারিখ :</span> <span class="val">${esc(dateStr)}</span></div>
        ${r.holding_no ? `<div class="ln"><span class="lbl">হোল্ডিং :</span> <span class="val">${esc(r.holding_no)}</span></div>` : ""}
      </div>

      <div class="banner">আদায়ের বিবরণ</div>

      <table class="khat">
        <thead>
          <tr>
            <th class="c1">ক্রমিক<br/>নং</th>
            <th class="c2">খাত</th>
            <th class="c3">বিগত বছরের<br/>বকেয়া (যদি<br/>থাকে) টাকা</th>
            <th class="c4">${esc(yearHeader)}</th>
            <th class="c5">মোট পরিমাণ<br/>টাকা</th>
            <th class="c6">কর নির্ধারণী<br/>তালিকার<br/>ক্রমিক নং</th>
          </tr>
          <tr class="numrow">
            <th>১</th><th>২</th><th>৩</th><th>৪</th><th>৫</th><th>৬</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>

      <div class="bottom-row">
        <div class="words"><span class="lbl">কথায় :</span> <span class="val">${esc(amountInWords(totalRow))}।</span></div>
        <div class="sig">
          ${qrDataUrl ? `<img class="qr" src="${qrDataUrl}" alt="QR"/>` : ""}
          <div class="sig-line"></div>
          <div class="sig-label">আদায়কারীর স্বাক্ষর</div>
        </div>
      </div>
      <div class="verify">যাচাই: ${esc(verifyUrl)}</div>
    </div>
  `;
}

function buildStyles(paperWidth: PaperWidth): string {
  const is80 = paperWidth === "80mm";
  const isA5 = paperWidth === "a5";
  // A5 = A4 landscape with two receipts stacked (each ~A5 landscape: 297mm × 105mm visible)
  // To match the official sample (landscape), use A4 landscape for A4 too.
  const pageSize = is80 ? "80mm auto" : "A4 landscape";
  const pageMargin = is80 ? "3mm" : "6mm";
  const base = is80 ? "11px" : isA5 ? "11px" : "13px";

  return `
    ${NIKOSH_FONT_CSS}
    @page { size: ${pageSize}; margin: ${pageMargin}; }
    *{box-sizing:border-box;margin:0;padding:0}
    html,body{background:#fff}
    body{font-family:${PRINT_FONT_FAMILY};color:#000;font-size:${base};line-height:1.35;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .receipt{
      width:100%;
      ${isA5 ? "height:96mm;" : is80 ? "" : "height:195mm;"}
      padding:${is80 ? "4px" : "4mm 6mm"};
      background:#fff;
      ${isA5 ? "border-bottom:1.5px dashed #444;page-break-inside:avoid;" : ""}
      ${!isA5 ? "page-break-after:always;" : ""}
      position:relative;
      overflow:hidden;
    }
    ${isA5 ? ".receipt:nth-child(2n){border-bottom:none;page-break-after:always}" : ".receipt:last-child{page-break-after:auto}"}

    .hdr{text-align:center;margin-bottom:${isA5 ? "3px" : "6px"}}
    .rcpt-title{font-size:${is80 ? "13px" : isA5 ? "16px" : "20px"};font-weight:800;letter-spacing:.2px;color:#000}
    .union-line{font-size:${is80 ? "10px" : isA5 ? "12px" : "14px"};font-weight:600;margin-top:2px;color:#000}

    .info-row{display:flex;flex-wrap:wrap;gap:${is80 ? "4px 10px" : "4px 24px"};margin:${isA5 ? "2px 0" : "4px 0"};font-size:${is80 ? "10px" : isA5 ? "11px" : "13px"}}
    .info-row .ln{flex:1 1 auto;min-width:140px;display:flex;align-items:baseline;gap:6px;border-bottom:1px dotted #555;padding:1px 2px}
    .info-row .ln.rno{flex:0 0 auto}
    .info-row .lbl{color:#000;font-weight:600;white-space:nowrap}
    .info-row .val{color:#000;font-weight:700;flex:1;min-width:30px}
    .info-row .val.mono{font-family:ui-monospace,SFMono-Regular,Menlo,monospace}

    .banner{
      display:inline-block;
      margin:${isA5 ? "4px auto 4px" : "8px auto 6px"};
      padding:${isA5 ? "2px 18px" : "4px 28px"};
      background:#1e40af;color:#fff;font-weight:700;
      font-size:${is80 ? "11px" : isA5 ? "13px" : "15px"};
      border-radius:4px;
      -webkit-print-color-adjust:exact;print-color-adjust:exact;
    }
    .receipt > .banner{display:block;width:fit-content;margin-left:auto;margin-right:auto;text-align:center}

    table.khat{width:100%;border-collapse:collapse;margin-top:${isA5 ? "2px" : "4px"};font-size:${is80 ? "10px" : isA5 ? "10.5px" : "12.5px"}}
    table.khat th, table.khat td{border:1px solid #111;padding:${isA5 ? "2px 4px" : "3px 5px"};vertical-align:middle;color:#000}
    table.khat thead th{background:#f3f4f6;text-align:center;font-weight:700;line-height:1.2;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    table.khat thead tr.numrow th{font-weight:600;padding:1px 4px;font-size:${is80 ? "9px" : "11px"};background:#fafafa}
    table.khat td.c1, table.khat th.c1{width:6%;text-align:center}
    table.khat td.c2, table.khat th.c2{width:38%}
    table.khat td.c3, table.khat th.c3{width:13%;text-align:center}
    table.khat td.c4, table.khat th.c4{width:15%;text-align:center}
    table.khat td.c5, table.khat th.c5{width:14%;text-align:center;font-weight:700}
    table.khat td.c6, table.khat th.c6{width:14%;text-align:center}

    .bottom-row{display:flex;justify-content:space-between;align-items:flex-end;gap:14px;margin-top:${isA5 ? "4px" : "8px"};font-size:${is80 ? "10px" : isA5 ? "11px" : "13px"}}
    .words{flex:1;border-bottom:1px dotted #555;padding:2px 4px;min-height:${isA5 ? "16px" : "22px"}}
    .words .lbl{font-weight:600}
    .words .val{font-weight:700;margin-left:4px}
    .sig{text-align:center;min-width:${isA5 ? "130px" : "180px"};display:flex;flex-direction:column;align-items:center}
    .sig .qr{width:${isA5 ? "44px" : "56px"};height:${isA5 ? "44px" : "56px"};display:block;margin-bottom:2px}
    .sig-line{width:100%;border-bottom:1px solid #000;height:${isA5 ? "10px" : "14px"}}
    .sig-label{font-weight:700;margin-top:2px}

    .verify{font-size:${isA5 ? "8px" : "9px"};color:#555;text-align:center;margin-top:2px;word-break:break-all}

    ${ORG_PRINT_CSS}
    .toolbar{position:sticky;top:0;background:#fff;border-bottom:1px solid #ddd;padding:8px;display:flex;gap:8px;justify-content:center;z-index:10}
    .toolbar button{padding:6px 14px;border:1px solid #1e40af;background:#fff;color:#1e40af;border-radius:6px;cursor:pointer;font-size:13px;font-weight:600}
    .toolbar button.primary{background:#1e40af;color:#fff;border-color:#1e40af}
    .hint{text-align:center;font-size:11px;color:#666;padding:4px 8px 8px}
    @media print{.toolbar,.hint{display:none}body{background:#fff}}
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

  const winWidth = opts.paperWidth === "80mm" ? 420 : 1024;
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
