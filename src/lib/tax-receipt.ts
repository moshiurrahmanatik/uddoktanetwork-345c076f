// Printable tax receipt / holding card with QR code.
import QRCode from "qrcode";
import {
  NIKOSH_FONT_CSS, PRINT_FONT_FAMILY, ORG_PRINT_CSS,
  renderOrgPrintHeader, orgStore,
} from "@/lib/org-store";
import type { TaxRecord } from "@/lib/tax-store";

function esc(s: unknown) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}

const bn = (n: number | string) => Number(n || 0).toLocaleString("bn-BD");
const bnTk = (n: number | string) => "৳ " + bn(n);

export async function printTaxReceipt(r: TaxRecord) {
  const verifyUrl = `${window.location.origin}/verify/${r.id}`;
  let qrDataUrl = "";
  try {
    qrDataUrl = await QRCode.toDataURL(verifyUrl, { width: 160, margin: 1 });
  } catch { /* ignore */ }

  const org = orgStore.get();
  const stamp = new Date().toLocaleString("bn-BD");
  const total = Number(r.total_tax) || 0;
  const paid = Number(r.paid_amount) || 0;
  const due = Number(r.due_amount) || Math.max(0, total - paid);

  const yearly = (r.yearly_dues ?? {}) as Record<string, number>;
  const yearRows = Object.entries(yearly)
    .filter(([, v]) => Number(v) > 0)
    .map(([k, v]) => `<tr><td class="l">${esc(k)}</td><td class="r">${bnTk(v)}</td></tr>`)
    .join("");

  const w = window.open("", "_blank", "width=420,height=760");
  if (!w) { alert("পপআপ অনুমতি দিন"); return; }
  w.document.write(`<!doctype html><html lang="bn"><head>
    <meta charset="utf-8"/><title>কর রসিদ — ${esc(r.taxpayer_name || r.holding_no || "")}</title>
    <style>
      ${NIKOSH_FONT_CSS}
      @page { size: 80mm auto; margin: 4mm; }
      *{box-sizing:border-box;margin:0;padding:0}
      body{font-family:${PRINT_FONT_FAMILY};color:#111;padding:8px;font-size:12px;width:80mm}
      .center{text-align:center}
      .title{font-size:14px;font-weight:700;margin:6px 0;text-align:center;border-top:1px dashed #777;border-bottom:1px dashed #777;padding:4px 0}
      table{width:100%;font-size:11px;margin-top:6px}
      td{padding:2px 0;vertical-align:top}
      td.l{color:#555}
      td.r{text-align:right;font-weight:600}
      .sec{margin-top:8px;border-top:1px dashed #777;padding-top:6px;font-size:11px;font-weight:700}
      .total{margin-top:6px;border-top:1px dashed #777;padding-top:6px;display:flex;justify-content:space-between;font-weight:700;font-size:13px}
      .due{display:flex;justify-content:space-between;font-weight:700;font-size:12px;margin-top:2px}
      .qr{margin:10px auto 4px;text-align:center}
      .qr img{width:120px;height:120px}
      .verify{font-size:10px;color:#555;text-align:center;word-break:break-all}
      .foot{margin-top:8px;text-align:center;font-size:10px;color:#666;border-top:1px dashed #777;padding-top:6px}
      ${ORG_PRINT_CSS}
      .org-header{margin-bottom:4px;border-bottom-width:1px}
      .org-name{font-size:13px}
      .org-sub{font-size:10px}
      @media print{.noprint{display:none}}
    </style></head><body>
    ${renderOrgPrintHeader(org)}
    <div class="title">ইউনিয়ন কর রসিদ</div>
    <table>
      <tr><td class="l">রসিদ নং</td><td class="r" style="font-family:monospace">${esc(r.id.slice(0, 8).toUpperCase())}</td></tr>
      <tr><td class="l">তারিখ</td><td class="r">${esc(new Date().toLocaleDateString("bn-BD"))}</td></tr>
      ${r.holding_no ? `<tr><td class="l">হোল্ডিং নং</td><td class="r">${esc(r.holding_no)}</td></tr>` : ""}
      ${r.ward ? `<tr><td class="l">ওয়ার্ড</td><td class="r">${esc(r.ward)}</td></tr>` : ""}
      ${r.year ? `<tr><td class="l">অর্থবছর</td><td class="r">${esc(r.year)}</td></tr>` : ""}
    </table>
    <div class="sec">করদাতার তথ্য</div>
    <table>
      ${r.taxpayer_name ? `<tr><td class="l">নাম</td><td class="r">${esc(r.taxpayer_name)}</td></tr>` : ""}
      ${r.father_name ? `<tr><td class="l">পিতা/স্বামী</td><td class="r">${esc(r.father_name)}</td></tr>` : ""}
      ${r.address ? `<tr><td class="l">ঠিকানা</td><td class="r">${esc(r.address)}</td></tr>` : ""}
      ${r.mobile ? `<tr><td class="l">মোবাইল</td><td class="r">${esc(r.mobile)}</td></tr>` : ""}
      ${r.nid ? `<tr><td class="l">NID</td><td class="r">${esc(r.nid)}</td></tr>` : ""}
    </table>
    ${yearRows ? `<div class="sec">বার্ষিক ধার্য</div><table>${yearRows}</table>` : ""}
    <div class="sec">হিসাব</div>
    <table>
      <tr><td class="l">মোট কর</td><td class="r">${bnTk(total)}</td></tr>
      <tr><td class="l">আদায়কৃত</td><td class="r">${bnTk(paid)}</td></tr>
    </table>
    <div class="due"><span>বকেয়া</span><span style="color:${due > 0 ? "#b91c1c" : "#047857"}">${bnTk(due)}</span></div>
    <div class="center" style="margin-top:6px">
      <span style="display:inline-block;padding:3px 10px;border-radius:99px;font-size:11px;background:${due <= 0 ? "#d1fae5" : "#fee2e2"};color:${due <= 0 ? "#047857" : "#b91c1c"}">
        ${due <= 0 ? "✓ সম্পূর্ণ পরিশোধিত" : "বকেয়া রয়েছে"}
      </span>
    </div>
    ${qrDataUrl ? `<div class="qr"><img src="${qrDataUrl}" alt="QR"/></div>
    <div class="verify">যাচাই করুন:<br/>${esc(verifyUrl)}</div>` : ""}
    <div class="foot">${esc(stamp)}<br/>${esc(org.name || "ইউনিয়ন পরিষদ")}</div>
    <button class="noprint" onclick="window.print()" style="margin-top:14px;padding:8px 14px;width:100%">প্রিন্ট</button>
    <script>setTimeout(()=>window.print(),500);</script>
  </body></html>`);
  w.document.close();
}
