// Modern, minimal tax receipt with QR.
// Layout: Current Year Tax + Previous Dues (auto computed) → Total payable.
// Supports 80mm thermal, A5 (2 per A4 portrait), and A4.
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
  paperWidth?: PaperWidth;        // default "a5"
  mode?: PrintMode;               // default "print"
};

function esc(s: unknown) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}

const bn = (n: number | string) => Number(n || 0).toLocaleString("bn-BD");
const bnTk = (n: number | string) => "৳ " + bn(n);

function currentFy(): string {
  const d = new Date();
  const y = d.getMonth() >= 6 ? d.getFullYear() : d.getFullYear() - 1;
  const bnY = (n: number) => String(n).replace(/\d/g, (d2) => "০১২৩৪৫৬৭৮৯"[Number(d2)]);
  return `${bnY(y)}-${bnY(y + 1)}`;
}

function computeTotals(r: TaxRecord) {
  const dues = (r.yearly_dues ?? {}) as Record<string, number>;
  const paid = (r.yearly_paid ?? {}) as Record<string, number>;
  const hasYearly = Object.keys(dues).length > 0 || Object.keys(paid).length > 0;
  const cur = r.year || currentFy();

  if (!hasYearly) {
    const total = Number(r.total_tax) || 0;
    const tPaid = Number(r.paid_amount) || 0;
    return {
      currentYear: cur,
      currentTax: total,
      currentPaid: tPaid,
      prevDues: 0,
      totalDue: total,
      totalPaid: tPaid,
      remaining: Math.max(0, total - tPaid),
    };
  }

  const currentTax = Number(dues[cur]) || 0;
  const currentPaid = Number(paid[cur]) || 0;
  let prevDues = 0;
  for (const k of new Set([...Object.keys(dues), ...Object.keys(paid)])) {
    if (k === cur) continue;
    const d = Number(dues[k]) || 0;
    const p = Number(paid[k]) || 0;
    prevDues += Math.max(0, d - p);
  }
  const totalDue = currentTax + prevDues;
  const remaining = Math.max(0, totalDue - currentPaid);
  return {
    currentYear: cur,
    currentTax,
    currentPaid,
    prevDues,
    totalDue,
    totalPaid: currentPaid,
    remaining,
  };
}

async function buildReceiptBody(r: TaxRecord, opts: Required<TaxReceiptOptions>): Promise<string> {
  const verifyUrl = `${window.location.origin}/verify/${r.id}`;
  let qrDataUrl = "";
  try { qrDataUrl = await QRCode.toDataURL(verifyUrl, { width: 200, margin: 1 }); } catch { /* ignore */ }

  const t = computeTotals(r);
  const paidPct = t.totalDue > 0 ? Math.min(100, Math.round((t.totalPaid / t.totalDue) * 100)) : (t.remaining <= 0 ? 100 : 0);
  const isPaid = t.remaining <= 0 && t.totalDue > 0;

  return `
    <div class="receipt">
      ${renderOrgPrintHeader(orgStore.get())}
      <div class="hdr">
        <div class="hdr-tag">কর রসিদ</div>
        <div class="hdr-title">ইউনিয়ন কর / হোল্ডিং ট্যাক্স</div>
        <div class="hdr-sub">অর্থবছর — ${esc(t.currentYear)}</div>
      </div>

      <div class="meta">
        <div><span>রসিদ নং</span><b class="mono">${esc(formatReceiptNo(r.id))}</b></div>
        <div><span>তারিখ</span><b>${esc(new Date().toLocaleDateString("bn-BD"))}</b></div>
        ${r.holding_no ? `<div><span>হোল্ডিং</span><b>${esc(r.holding_no)}</b></div>` : ""}
        ${r.ward ? `<div><span>ওয়ার্ড</span><b>${esc(r.ward)}</b></div>` : ""}
      </div>

      <div class="party">
        ${r.taxpayer_name ? `<div class="party-name">${esc(r.taxpayer_name)}</div>` : ""}
        <div class="party-sub">
          ${r.father_name ? `<span>পিতা/স্বামী: <b>${esc(r.father_name)}</b></span>` : ""}
          ${r.address ? `<span>ঠিকানা: <b>${esc(r.address)}</b></span>` : ""}
          ${r.mobile ? `<span>মোবাইল: <b>${esc(r.mobile)}</b></span>` : ""}
        </div>
      </div>

      <div class="breakdown">
        <div class="row">
          <div class="row-l">
            <div class="row-t">বর্তমান সালের কর</div>
            <div class="row-s">${esc(t.currentYear)}</div>
          </div>
          <div class="row-v">${bnTk(t.currentTax)}</div>
        </div>
        <div class="row">
          <div class="row-l">
            <div class="row-t">আগের বকেয়া</div>
            <div class="row-s">পূর্ববর্তী সালসমূহ</div>
          </div>
          <div class="row-v ${t.prevDues > 0 ? "warn" : ""}">${bnTk(t.prevDues)}</div>
        </div>
        <div class="row total">
          <div class="row-l">
            <div class="row-t">মোট প্রদেয় কর</div>
            <div class="row-s">বর্তমান + আগের বকেয়া</div>
          </div>
          <div class="row-v">${bnTk(t.totalDue)}</div>
        </div>
      </div>

      <div class="paybar">
        <div class="paybar-row">
          <span>আদায়কৃত</span>
          <b class="ok-c">${bnTk(t.totalPaid)}</b>
        </div>
        <div class="paybar-row">
          <span>অবশিষ্ট</span>
          <b class="${t.remaining > 0 ? "due-c" : "ok-c"}">${bnTk(t.remaining)}</b>
        </div>
        <div class="bar"><div class="bar-fill" style="width:${paidPct}%"></div></div>
        <div class="bar-label">${bn(paidPct)}% পরিশোধিত</div>
      </div>

      <div class="status-wrap">
        <span class="status ${isPaid ? "ok" : t.totalPaid > 0 ? "partial" : "due"}">
          ${isPaid ? "✓ সম্পূর্ণ পরিশোধিত" : t.totalPaid > 0 ? "◐ আংশিক পরিশোধিত" : "● বকেয়া রয়েছে"}
        </span>
      </div>

      <div class="footer">
        ${qrDataUrl ? `<div class="qr-wrap"><img src="${qrDataUrl}" alt="QR"/><div class="qr-cap">যাচাই</div></div>` : ""}
        <div class="sign">
          <div class="sign-line"></div>
          <div class="sign-cap">কর আদায়কারী</div>
        </div>
      </div>

      <div class="foot-note">
        <b>${esc(orgStore.get().name || "ইউনিয়ন পরিষদ")}</b>
        <span>${esc(new Date().toLocaleString("bn-BD"))}</span>
      </div>
    </div>
  `;
}

function buildStyles(paperWidth: PaperWidth): string {
  const is80 = paperWidth === "80mm";
  const isA5 = paperWidth === "a5";
  const pageSize = is80 ? "80mm auto" : "A4";
  const pageMargin = is80 ? "4mm" : isA5 ? "0" : "12mm";
  const baseFont = is80 ? "11.5px" : isA5 ? "10.5px" : "13px";
  return `
    ${NIKOSH_FONT_CSS}
    @page { size: ${pageSize}; margin: ${pageMargin}; }
    *{box-sizing:border-box;margin:0;padding:0}
    html,body{background:${isA5 ? "#fff" : "#f8fafc"}}
    body{font-family:${PRINT_FONT_FAMILY};color:#0f172a;font-size:${baseFont};line-height:1.45;-webkit-print-color-adjust:exact;print-color-adjust:exact;padding:${is80 ? "6px" : "0"}}

    .receipt{
      ${isA5 ? "width:210mm;height:148.5mm;padding:8mm 10mm;" :
        is80 ? "width:calc(80mm - 8mm);max-width:72mm;padding:0;margin:0 auto;" :
        "width:190mm;max-width:190mm;padding:10mm;margin:0 auto 10mm;border:1px solid #e2e8f0;border-radius:14px;"}
      background:#fff;position:relative;
      ${isA5 ? "border-bottom:1.2px dashed #94a3b8;page-break-inside:avoid;overflow:hidden;" : "page-break-after:always;"}
    }
    ${isA5 ? ".receipt:nth-child(2n){border-bottom:none;page-break-after:always}" : ""}
    ${is80 ? "" : `.receipt::before{content:"";position:absolute;top:0;left:0;right:0;height:4px;background:linear-gradient(90deg,#0e7c4a,#0ea5e9,#6366f1);border-radius:${isA5 ? "0" : "14px 14px 0 0"}}`}

    .hdr{text-align:center;margin:${isA5 ? "6px 0 8px" : "10px 0 12px"};padding-bottom:${isA5 ? "6px" : "8px"};border-bottom:1px solid #e2e8f0}
    .hdr-tag{display:inline-block;background:#0e7c4a;color:#fff;font-size:${is80 ? "9px" : "10px"};font-weight:700;padding:2px 10px;border-radius:99px;letter-spacing:.6px}
    .hdr-title{font-size:${is80 ? "13px" : isA5 ? "14px" : "18px"};font-weight:800;color:#0f172a;margin-top:4px;letter-spacing:.2px}
    .hdr-sub{font-size:${is80 ? "10px" : "11px"};color:#64748b;margin-top:2px;font-weight:600}

    .meta{display:grid;grid-template-columns:${is80 ? "1fr 1fr" : "1fr 1fr 1fr 1fr"};gap:${isA5 ? "4px 10px" : "6px 14px"};margin-bottom:${isA5 ? "8px" : "10px"};font-size:${is80 ? "10px" : "11px"}}
    .meta>div{display:flex;flex-direction:column;gap:1px;padding:${isA5 ? "4px 6px" : "5px 8px"};background:#f8fafc;border-radius:6px;border-left:2px solid #0ea5e9}
    .meta span{color:#64748b;font-size:${is80 ? "9px" : "10px"};font-weight:500}
    .meta b{font-weight:700;color:#0f172a}
    .mono{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;color:#0ea5e9;letter-spacing:.3px}

    .party{padding:${isA5 ? "6px 10px" : "8px 12px"};background:linear-gradient(135deg,#f0fdf4,#ecfeff);border:1px solid #d1fae5;border-radius:8px;margin-bottom:${isA5 ? "8px" : "10px"}}
    .party-name{font-size:${is80 ? "12px" : isA5 ? "13px" : "15px"};font-weight:800;color:#0e3b22}
    .party-sub{display:flex;flex-wrap:wrap;gap:${isA5 ? "4px 14px" : "6px 18px"};margin-top:3px;font-size:${is80 ? "10px" : "11px"};color:#475569}
    .party-sub b{color:#0f172a;font-weight:700}

    .breakdown{border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;margin-bottom:${isA5 ? "8px" : "10px"}}
    .row{display:flex;align-items:center;justify-content:space-between;padding:${isA5 ? "7px 12px" : "9px 14px"};border-bottom:1px dashed #e2e8f0}
    .row:last-child{border-bottom:none}
    .row-t{font-size:${is80 ? "11px" : isA5 ? "12px" : "13px"};font-weight:700;color:#0f172a}
    .row-s{font-size:${is80 ? "9px" : "10px"};color:#64748b;margin-top:1px}
    .row-v{font-size:${is80 ? "13px" : isA5 ? "14px" : "16px"};font-weight:800;color:#0f172a;font-variant-numeric:tabular-nums}
    .row-v.warn{color:#b45309}
    .row.total{background:linear-gradient(90deg,#0e7c4a,#0ea5e9);color:#fff}
    .row.total .row-t,.row.total .row-v{color:#fff}
    .row.total .row-s{color:#dcfce7}
    .row.total .row-v{font-size:${is80 ? "14px" : isA5 ? "16px" : "19px"}}

    .paybar{padding:${isA5 ? "6px 10px" : "8px 12px"};background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;margin-bottom:${isA5 ? "6px" : "10px"}}
    .paybar-row{display:flex;justify-content:space-between;align-items:center;font-size:${is80 ? "11px" : "12px"};padding:1px 0}
    .paybar-row span{color:#64748b;font-weight:600}
    .ok-c{color:#0e7c4a}
    .due-c{color:#dc2626}
    .bar{height:${isA5 ? "5px" : "7px"};background:#e2e8f0;border-radius:99px;overflow:hidden;margin-top:4px}
    .bar-fill{height:100%;background:linear-gradient(90deg,#0e7c4a,#10b981);border-radius:99px}
    .bar-label{font-size:${isA5 ? "9px" : "10px"};color:#64748b;text-align:center;margin-top:2px;font-weight:600}

    .status-wrap{text-align:center;margin-bottom:${isA5 ? "6px" : "10px"}}
    .status{display:inline-block;padding:${isA5 ? "3px 14px" : "5px 18px"};border-radius:99px;font-size:${isA5 ? "10px" : "11px"};font-weight:700}
    .status.ok{background:#0e7c4a;color:#fff}
    .status.partial{background:#f59e0b;color:#fff}
    .status.due{background:#dc2626;color:#fff}

    .footer{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;margin-top:${isA5 ? "4px" : "10px"}}
    .qr-wrap{text-align:center}
    .qr-wrap img{width:${is80 ? "90px" : isA5 ? "72px" : "100px"};height:${is80 ? "90px" : isA5 ? "72px" : "100px"};display:block;image-rendering:pixelated;border:1px solid #e2e8f0;border-radius:4px}
    .qr-cap{font-size:${isA5 ? "8px" : "9px"};color:#64748b;margin-top:1px}
    .sign{flex:1;max-width:${isA5 ? "180px" : "220px"};text-align:center;align-self:flex-end}
    .sign-line{border-top:1.2px solid #0f172a;margin-bottom:2px;height:${isA5 ? "20px" : "28px"}}
    .sign-cap{font-size:${isA5 ? "9px" : "10px"};color:#475569;font-weight:600}

    .foot-note{margin-top:${isA5 ? "6px" : "10px"};padding-top:${isA5 ? "4px" : "6px"};border-top:1px dashed #cbd5e1;display:flex;justify-content:space-between;font-size:${isA5 ? "8.5px" : "10px"};color:#64748b}
    .foot-note b{color:#0f172a}

    ${ORG_PRINT_CSS}
    ${isA5 ? ".org-header{padding:4px 8px;margin-bottom:4px}.org-name{font-size:13px}.org-sub{font-size:9px}.org-logo{width:32px;height:32px}" : ""}

    .toolbar{position:sticky;top:0;background:#fff;border-bottom:1px solid #e2e8f0;padding:8px;display:flex;gap:8px;justify-content:center;z-index:10}
    .toolbar button{padding:6px 14px;border:1px solid #0e7c4a;background:#fff;color:#0e7c4a;border-radius:6px;cursor:pointer;font-size:13px;font-weight:600}
    .toolbar button.primary{background:#0e7c4a;color:#fff}
    @media print{.toolbar{display:none}body{background:#fff;padding:0}.receipt{box-shadow:none}}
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

  w.document.write(`<!doctype html><html lang="bn"><head>
    <meta charset="utf-8"/>
    <title>${esc(title)}</title>
    <style>${buildStyles(opts.paperWidth)}</style>
  </head><body>
    <div class="toolbar">
      <button class="primary" onclick="window.print()">${opts.mode === "download" ? "PDF সেভ করুন" : "প্রিন্ট"}</button>
      <button onclick="window.close()">বন্ধ</button>
    </div>
    ${bodies.join("\n")}
    <script>
      ${opts.mode === "print" ? "setTimeout(()=>window.print(),500);" : ""}
    </script>
  </body></html>`);
  w.document.close();
}
