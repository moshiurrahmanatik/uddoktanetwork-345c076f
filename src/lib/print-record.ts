import type { BirthRecord } from "@/lib/birth-store";
import type { Voter } from "@/lib/voter-store";
import {
  NIKOSH_FONT_CSS, PRINT_FONT_FAMILY, ORG_PRINT_CSS,
  renderOrgPrintHeader, renderOrgPrintFooter,
} from "@/lib/org-store";

const baseStyles = `
  ${NIKOSH_FONT_CSS}
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:${PRINT_FONT_FAMILY};color:#111;padding:32px;line-height:1.6}
  .head{display:flex;align-items:center;gap:16px;border-bottom:3px solid #1a7a3f;padding-bottom:16px;margin-bottom:24px}
  .head-badge{width:56px;height:56px;border-radius:50%;background:#1a7a3f;color:#fff;display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:700}
  h1{font-size:22px;color:#1a7a3f;margin-bottom:4px}
  .subtitle{font-size:13px;color:#555}
  table{width:100%;border-collapse:collapse;margin-top:8px}
  td{padding:10px 12px;border-bottom:1px solid #e5e5e5;font-size:14px;vertical-align:top}
  td.label{width:35%;font-weight:600;color:#555;background:#f7faf8}
  .footer{margin-top:32px;display:flex;justify-content:space-between;font-size:11px;color:#777;border-top:1px solid #e5e5e5;padding-top:12px}
  ${ORG_PRINT_CSS}
  @media print{body{padding:16px}}
`;

function openPrint(title: string, bodyHtml: string) {
  const w = window.open("", "_blank", "width=820,height=1000");
  if (!w) {
    alert("প্রিন্ট উইন্ডো খুলতে পারেনি — পপআপ অনুমতি দিন।");
    return;
  }
  const orgHeader = renderOrgPrintHeader();
  const orgFooter = renderOrgPrintFooter(undefined, { signatureCount: 2 });
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${title}</title><style>${baseStyles}</style></head><body>${orgHeader}${bodyHtml}${orgFooter}<script>window.onload=()=>{setTimeout(()=>{window.print();},400)};<\/script></body></html>`);
  w.document.close();
}

const row = (label: string, value: string | undefined, mono = false) =>
  `<tr><td class="label">${label}</td><td${mono ? ' style="font-family:monospace"' : ""}>${value || "—"}</td></tr>`;

export function printBirthRecord(r: BirthRecord) {
  const stamp = new Date().toLocaleString("bn-BD");
  const html = `
    <div class="head">
      <div class="head-badge">জ</div>
      <div>
        <h1>জন্ম নিবন্ধন তথ্য</h1>
        <div class="subtitle">${r.name || "—"} · BRN ${r.brn}</div>
      </div>
    </div>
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
    <div class="footer"><span>উদ্যোক্তা ব্যবস্থাপনা</span><span>${stamp}</span></div>
  `;
  openPrint(`জন্ম নিবন্ধন — ${r.name || r.brn}`, html);
}

export function printVoter(v: Voter) {
  const stamp = new Date().toLocaleString("bn-BD");
  const html = `
    <div class="head">
      <div class="head-badge">ভ</div>
      <div>
        <h1>ভোটার তথ্য</h1>
        <div class="subtitle">${v.name} · NID ${v.nid}</div>
      </div>
    </div>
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
    <div class="footer"><span>উদ্যোক্তা ব্যবস্থাপনা</span><span>${stamp}</span></div>
  `;
  openPrint(`ভোটার — ${v.name}`, html);
}
