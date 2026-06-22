// Printable receipt with QR code that links to the public /verify/:id page.
// qrcode is loaded dynamically inside the receipt builder to keep it out of the main bundle.
import {
  NIKOSH_FONT_CSS, PRINT_FONT_FAMILY, ORG_PRINT_CSS,
  renderOrgPrintHeader, orgStore,
} from "@/lib/org-store";
import { bn, bnTk, type LedgerEntry } from "@/lib/applications";
import { formatReceiptNo } from "@/lib/utils";

function esc(s: unknown) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}

export async function printReceipt(e: LedgerEntry) {
  const verifyUrl = `${window.location.origin}/verify/${e.id}`;
  let qrDataUrl = "";
  try {
    const QRCode = (await import("qrcode")).default;
    qrDataUrl = await QRCode.toDataURL(verifyUrl, { width: 160, margin: 1 });
  } catch { /* ignore */ }

  const total = Number(e.customer_fee) * e.quantity;
  const govt = Number(e.govt_fee) * e.quantity;
  const date = new Date(e.entry_date).toLocaleDateString("bn-BD", { day: "numeric", month: "long", year: "numeric" });
  const stamp = new Date().toLocaleString("bn-BD");
  const org = orgStore.get();

  const w = window.open("", "_blank", "width=420,height=720");
  if (!w) { alert("পপআপ অনুমতি দিন"); return; }
  w.document.write(`<!doctype html><html lang="bn"><head>
    <meta charset="utf-8"/><title>রসিদ — ${esc(e.label)}</title>
    <style>
      ${NIKOSH_FONT_CSS}
      @page { size: 80mm auto; margin: 4mm; }
      *{box-sizing:border-box;margin:0;padding:0}
      body{font-family:${PRINT_FONT_FAMILY};color:#111;padding:8px;font-size:12px;width:80mm;-webkit-print-color-adjust:exact;print-color-adjust:exact}
      .center{text-align:center}
      .title{font-size:14px;font-weight:800;margin:8px 0;text-align:center;background:linear-gradient(90deg,#16a34a,#0ea5e9);color:#fff;padding:6px 4px;border-radius:8px;letter-spacing:.5px}
      table{width:100%;font-size:11px;margin-top:6px}
      td{padding:3px 0;vertical-align:top}
      td.l{color:#64748b;font-weight:500}
      td.r{text-align:right;font-weight:700;color:#0f172a}
      .total{margin-top:8px;padding:8px 10px;background:linear-gradient(90deg,#dcfce7,#dbeafe);border-radius:8px;display:flex;justify-content:space-between;font-weight:800;font-size:14px;color:#0e3b22}
      .qr{margin:10px auto 4px;text-align:center;padding:6px;background:#fff;border:2px dashed #16a34a;border-radius:10px;width:fit-content;margin-left:auto;margin-right:auto}
      .qr img{width:120px;height:120px}
      .verify{font-size:10px;color:#64748b;text-align:center;word-break:break-all;margin-top:4px}
      .foot{margin-top:10px;text-align:center;font-size:10px;color:#475569;padding:6px;background:linear-gradient(90deg,#ecfdf5,#e0f2fe);border-radius:6px}
      ${ORG_PRINT_CSS}
      .org-header{margin-bottom:4px;border-bottom-width:1px}
      .org-name{font-size:13px}
      .org-sub{font-size:10px}
      @media print{.noprint{display:none}}
    </style></head><body>
    ${renderOrgPrintHeader(org)}
    <div class="title">পরিষেবা রসিদ</div>
    <table>
      <tr><td class="l">রসিদ নং</td><td class="r" style="font-family:monospace">${esc(formatReceiptNo(e.id))}</td></tr>
      <tr><td class="l">তারিখ</td><td class="r">${esc(date)}</td></tr>
      ${e.customer_name ? `<tr><td class="l">গ্রাহক</td><td class="r">${esc(e.customer_name)}</td></tr>` : ""}
      ${e.customer_phone ? `<tr><td class="l">মোবাইল</td><td class="r">${esc(e.customer_phone)}</td></tr>` : ""}
    </table>
    <table style="margin-top:8px;border-top:1px dashed #777;padding-top:6px">
      <tr><td class="l" style="width:60%">${esc(e.label)} ${e.quantity > 1 ? `× ${bn(e.quantity)}` : ""}</td><td class="r">${bnTk(Number(e.customer_fee) * e.quantity)}</td></tr>
      ${govt > 0 ? `<tr><td class="l" style="font-size:10px">— সরকারি ফি অন্তর্ভুক্ত</td><td class="r" style="font-size:10px">${bnTk(govt)}</td></tr>` : ""}
    </table>
    <div class="total"><span>মোট</span><span>${bnTk(total)}</span></div>
    <div class="center" style="margin-top:8px">
      <span style="display:inline-block;padding:5px 14px;border-radius:99px;font-size:11px;font-weight:700;color:#fff;background:${e.paid ? "linear-gradient(90deg,#16a34a,#059669)" : "linear-gradient(90deg,#ef4444,#dc2626)"};box-shadow:0 2px 6px rgba(0,0,0,0.15)">
        ${e.paid ? "✓ পরিশোধিত" : `⚠ বকেয়া ${bnTk(Number(e.due_amount))}`}
      </span>
    </div>
    <button class="noprint" onclick="window.print()" style="margin-top:14px;padding:10px 14px;width:100%;background:linear-gradient(90deg,#16a34a,#0ea5e9);color:#fff;border:none;border-radius:8px;font-weight:700;cursor:pointer">প্রিন্ট</button>
    ${qrDataUrl ? `<div class="qr"><img src="${qrDataUrl}" alt="QR"/></div>
    <div class="verify">যাচাই করুন:<br/>${esc(verifyUrl)}</div>` : ""}
    <div class="foot">${esc(stamp)}<br/><b>${esc(org.name || "উদ্যোক্তা নেটওয়ার্ক")}</b></div>
    <button class="noprint" onclick="window.print()" style="margin-top:14px;padding:10px 14px;width:100%;background:linear-gradient(90deg,#16a34a,#0ea5e9);color:#fff;border:none;border-radius:8px;font-weight:700;cursor:pointer">প্রিন্ট</button>
    <script>setTimeout(()=>window.print(),500);</script>
  </body></html>`);
  w.document.close();
}
