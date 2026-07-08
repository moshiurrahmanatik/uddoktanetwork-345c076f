import type { BirthRecord } from "@/lib/birth-store";
import type { Voter } from "@/lib/voter-store";
import { formatBnDateTime } from "@/lib/utils";
import {
  NIKOSH_FONT_CSS, PRINT_FONT_FAMILY, ORG_PRINT_CSS,
  renderOrgPrintHeader, renderOrgPrintFooter,
} from "@/lib/org-store";

// Nikosh / SolaimanLipi don't have em/en dash glyphs — strip them so they
// don't render as garbled Bangla characters. Also escape HTML.
function san(value: unknown): string {
  return String(value ?? "")
    .replace(/[—–]/g, "-")
    .replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}

const baseStyles = `
  ${NIKOSH_FONT_CSS}
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:${PRINT_FONT_FAMILY};color:#0f172a;padding:32px;line-height:1.65;background:#ffffff;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .doc{max-width:780px;margin:0 auto}
  .head{position:relative;overflow:hidden;border-radius:18px;padding:22px 26px;margin-bottom:22px;color:#fff;background:linear-gradient(135deg,#0e7c4a 0%,#16a34a 45%,#0ea5e9 100%);box-shadow:0 10px 25px -10px rgba(14,124,74,.45)}
  .head::after{content:"";position:absolute;right:-40px;top:-40px;width:180px;height:180px;border-radius:50%;background:rgba(255,255,255,.12)}
  .head-inner{position:relative;display:flex;align-items:center;gap:18px;z-index:1}
  .head-badge{width:64px;height:64px;border-radius:18px;background:rgba(255,255,255,.95);color:#0e7c4a;display:flex;align-items:center;justify-content:center;font-size:28px;font-weight:800;box-shadow:0 4px 12px rgba(0,0,0,.18)}
  h1{font-size:22px;font-weight:800;letter-spacing:.3px;margin-bottom:4px;color:#fff}
  .subtitle{font-size:13px;opacity:.95;font-weight:500}
  .ribbon{display:inline-block;margin-top:8px;background:rgba(255,255,255,.18);padding:3px 12px;border-radius:999px;font-size:11px;font-weight:600;letter-spacing:.4px;border:1px solid rgba(255,255,255,.35)}
  .panel{border:1px solid #e2e8f0;border-radius:14px;overflow:hidden;background:#fff;box-shadow:0 4px 14px -8px rgba(15,23,42,.12)}
  .panel-title{padding:10px 16px;font-size:12px;font-weight:700;letter-spacing:.5px;text-transform:uppercase;color:#0e7c4a;background:linear-gradient(90deg,#ecfdf5,#e0f2fe,#fef3c7);border-bottom:1px solid #e2e8f0}
  table{width:100%;border-collapse:collapse}
  td{padding:11px 16px;border-bottom:1px solid #f1f5f9;font-size:14px;vertical-align:top}
  tr:last-child td{border-bottom:0}
  tr:nth-child(even) td{background:#f8fafc}
  tr:hover td{background:#e0f2fe}
  td.label{width:38%;font-weight:600;color:#475569;background:#f1f9f4 !important;border-right:3px solid #16a34a}
  td.mono{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;color:#0e7c4a;font-weight:600}
  .footer{margin-top:22px;display:flex;justify-content:space-between;align-items:center;font-size:11px;color:#64748b;border-top:2px dashed #cbd5e1;padding-top:14px}
  .footer .brand{font-weight:700;color:#0e7c4a}
  ${ORG_PRINT_CSS}
  @media print{body{padding:14px}.head{box-shadow:none}}
`;

function openPrint(title: string, bodyHtml: string) {
  const w = window.open("", "_blank", "width=820,height=1000");
  if (!w) {
    alert("প্রিন্ট উইন্ডো খুলতে পারেনি — পপআপ অনুমতি দিন।");
    return;
  }
  const orgHeader = renderOrgPrintHeader();
  const orgFooter = renderOrgPrintFooter(undefined, { signatureCount: 2 });
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${san(title)}</title><style>${baseStyles}</style></head><body><div class="doc">${orgHeader}${bodyHtml}${orgFooter}</div><script>window.onload=()=>{setTimeout(()=>{window.print();},400)};<\/script></body></html>`);
  w.document.close();
}

const row = (label: string, value: unknown, mono = false) => {
  const v = San(value);
  return `<tr><td class="label">${san(label)}</td><td${mono ? ' class="mono"' : ""}>${v || "-"}</td></tr>`;
};
// Avoid double-escape: row already calls san for label; for values use raw->san
function San(v: unknown) { return san(v); }

export function printBirthRecord(r: BirthRecord) {
  const stamp = formatBnDateTime();
  const html = `
    <div class="head">
      <div class="head-inner">
        <div class="head-badge">জ</div>
        <div>
          <h1>জন্ম নিবন্ধন তথ্য</h1>
          <div class="subtitle">${san(r.name) || "-"}</div>
          <span class="ribbon">BRN: ${san(r.brn)}</span>
        </div>
      </div>
    </div>
    <div class="panel">
      <div class="panel-title">নিবন্ধিত তথ্যাবলী</div>
      <table>
        ${row("জন্ম নিবন্ধন নম্বর", r.brn, true)}
        ${row("নাম", r.name)}
        ${row("পিতার নাম", r.fatherName)}
        ${row("মাতার নাম", r.motherName)}
        ${row("জন্ম তারিখ", r.dateOfBirth)}
        ${row("লিঙ্গ", r.gender)}
        ${row("ওয়ার্ড", r.ward)}
        ${row("ঠিকানা", r.address)}
        ${row("নিবন্ধন তারিখ", r.registrationDate)}
        ${row("সনদ প্রদান তারিখ", r.certificateDate)}
        ${row("সিরিয়াল", String(r.serial))}
        ${row("সোর্স ফাইল", r.sourceFile, true)}
      </table>
    </div>
    <div class="footer"><span class="brand">উদ্যোক্তা নেটওয়ার্ক</span><span>${san(stamp)}</span></div>
  `;
  openPrint(`জন্ম নিবন্ধন - ${r.name || r.brn}`, html);
}

export function printVoter(v: Voter) {
  const stamp = formatBnDateTime();
  const html = `
    <div class="head">
      <div class="head-inner">
        <div class="head-badge">ভ</div>
        <div>
          <h1>ভোটার তথ্য</h1>
          <div class="subtitle">${san(v.name) || "-"}</div>
          <span class="ribbon">NID: ${san(v.nid)}</span>
        </div>
      </div>
    </div>
    <div class="panel">
      <div class="panel-title">ভোটারের বিস্তারিত</div>
      <table>
        ${row("NID নম্বর", v.nid, true)}
        ${row("নাম (English)", v.name)}
        ${row("নাম (বাংলা)", v.nameBn)}
        ${row("পিতা / স্বামী", v.fatherHusbandName)}
        ${row("মাতা", v.motherName)}
        ${row("জন্ম তারিখ", v.dateOfBirth)}
        ${row("লিঙ্গ", v.gender)}
        ${row("পেশা", v.occupation)}
        ${row("ঠিকানা", v.address)}
        ${row("এলাকা", v.area)}
        ${row("সিরিয়াল", String(v.serial))}
        ${row("সোর্স ফাইল", v.sourceFile, true)}
      </table>
    </div>
    <div class="footer"><span class="brand">উদ্যোক্তা নেটওয়ার্ক</span><span>${san(stamp)}</span></div>
  `;
  openPrint(`ভোটার - ${v.name}`, html);
}
