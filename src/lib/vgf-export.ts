// xlsx is loaded dynamically inside Excel exporters below.
// qrcode is loaded dynamically inside the exporters to keep it out of the main bundle.
import type { VgfProgram, VgfBeneficiary } from "@/lib/vgf";
import { toBn } from "@/lib/vgf";
import {
  NIKOSH_FONT_CSS, PRINT_FONT_FAMILY, ORG_PRINT_CSS,
  renderOrgPrintHeader, renderOrgPrintFooter, buildOrgExcelHeaderRows, datedFileName,
} from "@/lib/org-store";

// QR payload format — JSON with program + beneficiary id + token
export function buildQrPayload(program: VgfProgram, b: VgfBeneficiary) {
  return JSON.stringify({ p: program.id, b: b.id, t: b.token_no });
}

function exportFileName(program: VgfProgram, suffix: string, ext: "xlsx" | "pdf") {
  return datedFileName(`${program.name}_${suffix}`, ext);
}

// ============== তালিকা (List) ==============
export async function exportToExcel(program: VgfProgram, items: VgfBeneficiary[]) {
  const XLSX = await import("xlsx");
  const rows = items.map((b, i) => ({
    "ক্রমিক": toBn(i + 1),
    "টোকেন নং": toBn(b.token_no),
    "নাম": b.name,
    "পিতা/স্বামীর নাম": b.parent_name ?? "",
    "গ্রাম": b.village ?? "",
    "ওয়ার্ড": `ওয়ার্ড - ${b.ward}`,
    "জন্ম তারিখ": b.date_of_birth ?? "",
    "এনআইডি": b.nid ?? "",
    "বিতরণ": b.distributed ? "হ্যাঁ" : "না",
  }));
  const header = buildOrgExcelHeaderRows(`${program.name} — সুবিধাভোগী তালিকা`);
  const ws = XLSX.utils.aoa_to_sheet(header);
  XLSX.utils.sheet_add_json(ws, rows, { origin: `A${header.length + 1}`, skipHeader: false });
  ws["!cols"] = [{ wch: 8 }, { wch: 10 }, { wch: 24 }, { wch: 24 }, { wch: 16 }, { wch: 12 }, { wch: 14 }, { wch: 18 }, { wch: 10 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "সুবিধাভোগী");
  XLSX.writeFile(wb, exportFileName(program, "তালিকা", "xlsx"));
}

export function exportToPdf(program: VgfProgram, items: VgfBeneficiary[]) {
  const rows = items.map((b, i) => `
    <tr>
      <td>${toBn(i + 1)}</td>
      <td>${toBn(b.token_no)}</td>
      <td>${esc(b.name)}</td>
      <td>${esc(b.parent_name ?? "")}</td>
      <td>${esc(b.village ?? "")}</td>
      <td>ওয়ার্ড - ${esc(b.ward)}</td>
      <td>${esc(b.date_of_birth ?? "")}</td>
      <td>${esc(b.nid ?? "")}</td>
      <td>${b.distributed ? "✓" : ""}</td>
    </tr>
  `).join("");
  openPrintWindow(`
    <h1>${esc(program.name)}</h1>
    <div class="meta">অর্থবছর: ${esc(program.fiscal_year ?? "—")} · মোট সুবিধাভোগী: ${toBn(items.length)}</div>
    <table>
      <thead><tr>
        <th>ক্রমিক</th><th>টোকেন</th><th>নাম</th><th>পিতা/স্বামী</th>
        <th>গ্রাম</th><th>ওয়ার্ড</th><th>জন্ম তারিখ</th><th>এনআইডি</th><th>বিতরণ</th>
      </tr></thead>
      <tbody>${rows}</tbody>
    </table>
  `, { title: program.name, orientation: "portrait", showFooterSigs: true });
}

// ============== মাস্টার রোল (Master Role) ==============
export async function exportMasterRoleExcel(program: VgfProgram, items: VgfBeneficiary[]) {
  const XLSX = await import("xlsx");
  const rows = items.map((b, i) => ({
    "ক্রমিক": toBn(i + 1),
    "টোকেন নং": toBn(b.token_no),
    "নাম": b.name,
    "পিতা/স্বামীর নাম": b.parent_name ?? "",
    "গ্রাম": b.village ?? "",
    "ওয়ার্ড": `ওয়ার্ড - ${b.ward}`,
    "এনআইডি": b.nid ?? "",
    "মোবাইল": "",
    "প্রাপ্ত পরিমাণ": "",
    "স্বাক্ষর/টিপসই": "",
  }));
  const header = buildOrgExcelHeaderRows(`${program.name} — মাস্টার রোল`);
  const ws = XLSX.utils.aoa_to_sheet(header);
  XLSX.utils.sheet_add_json(ws, rows, { origin: `A${header.length + 1}`, skipHeader: false });
  ws["!cols"] = [{ wch: 8 }, { wch: 10 }, { wch: 24 }, { wch: 24 }, { wch: 16 }, { wch: 12 }, { wch: 18 }, { wch: 14 }, { wch: 14 }, { wch: 22 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "মাস্টার রোল");
  XLSX.writeFile(wb, exportFileName(program, "মাস্টার_রোল", "xlsx"));
}

export function exportMasterRolePdf(program: VgfProgram, items: VgfBeneficiary[]) {
  const rows = items.map((b, i) => `
    <tr>
      <td>${toBn(i + 1)}</td>
      <td>${toBn(b.token_no)}</td>
      <td>${esc(b.name)}</td>
      <td>${esc(b.parent_name ?? "")}</td>
      <td>${esc(b.village ?? "")}</td>
      <td>ওয়ার্ড - ${esc(b.ward)}</td>
      <td>${esc(b.nid ?? "")}</td>
      <td></td>
      <td></td>
      <td></td>
    </tr>
  `).join("");
  openPrintWindow(`
    <h1 style="text-align:center;">${esc(program.name)} — মাস্টার রোল</h1>
    <div class="meta" style="text-align:center;">অর্থবছর: ${esc(program.fiscal_year ?? "—")} · মোট সুবিধাভোগী: ${toBn(items.length)}</div>
    <table>
      <thead><tr>
        <th style="width:5%">ক্রমিক</th>
        <th style="width:6%">টোকেন</th>
        <th style="width:14%">নাম</th>
        <th style="width:14%">পিতা/স্বামী</th>
        <th style="width:10%">গ্রাম</th>
        <th style="width:8%">ওয়ার্ড</th>
        <th style="width:11%">এনআইডি</th>
        <th style="width:10%">মোবাইল</th>
        <th style="width:8%">পরিমাণ</th>
        <th style="width:14%">স্বাক্ষর/টিপসই</th>
      </tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <div style="margin-top:40px; display:flex; justify-content:space-between; font-size:12px;">
      <div>বিতরণকারীর স্বাক্ষর<br/><br/>........................................</div>
      <div>সচিব/চেয়ারম্যানের স্বাক্ষর<br/><br/>........................................</div>
    </div>
  `, { title: `${program.name} — মাস্টার রোল`, orientation: "landscape", rowHeight: 36, showFooterSigs: false });
}

// ============== টোকেন (Token) ==============
export async function exportTokensPdf(program: VgfProgram, items: VgfBeneficiary[]) {
  const QRCode = (await import("qrcode")).default;
  const qrDataUrls = await Promise.all(
    items.map((b) => QRCode.toDataURL(buildQrPayload(program, b), { margin: 0, width: 140 }))
  );
  const tokens = items.map((b, i) => `
    <div class="token">
      <div class="t-head">
        <div class="t-title">${esc(program.name)}</div>
        <div class="t-year">${esc(program.fiscal_year ?? "")}</div>
      </div>
      <div class="t-body">
        <div class="t-info">
          <div class="t-no">টোকেন নং: <b>${toBn(b.token_no)}</b></div>
          <div class="t-row"><span>নাম:</span> <b>${esc(b.name)}</b></div>
          <div class="t-row"><span>পিতা/স্বামী:</span> ${esc(b.parent_name ?? "—")}</div>
          <div class="t-row"><span>গ্রাম:</span> ${esc(b.village ?? "—")} · ওয়ার্ড - ${esc(b.ward)}</div>
          <div class="t-row"><span>এনআইডি:</span> ${esc(b.nid ?? "—")}</div>
        </div>
        <div class="t-qr"><img src="${qrDataUrls[i]}" alt="QR"/></div>
      </div>
      <div class="t-foot">স্বাক্ষর: ........................................</div>
    </div>
  `).join("");
  openPrintWindow(`
    <h1>${esc(program.name)} — টোকেন</h1>
    <div class="meta">মোট টোকেন: ${toBn(items.length)}</div>
    <div class="token-grid">${tokens}</div>
  `, {
    title: `${program.name} — টোকেন`,
    orientation: "portrait",
    extraCss: `
      .token-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8mm; }
      .token { border: 1.5px dashed #444; border-radius: 6px; padding: 6mm; page-break-inside: avoid; }
      .t-head { display:flex; justify-content:space-between; border-bottom:1px solid #999; padding-bottom:4px; margin-bottom:6px; }
      .t-title { font-weight:700; }
      .t-year { font-size:11px; color:#555; }
      .t-body { display:flex; gap:6mm; align-items:flex-start; }
      .t-info { flex:1; min-width:0; }
      .t-qr img { width: 28mm; height: 28mm; display:block; }
      .t-no { font-size:14px; margin: 4px 0; padding: 4px 6px; background: #f1f5f4; border-radius: 4px; }
      .t-row { font-size:12px; margin: 3px 0; }
      .t-row span { color:#555; }
      .t-foot { margin-top: 8px; font-size: 11px; color:#444; }
    `,
  });
}

// ============== Helpers ==============
type PrintOpts = {
  title: string;
  orientation: "portrait" | "landscape";
  rowHeight?: number;
  extraCss?: string;
  showFooterSigs?: boolean;
  signatureCount?: number;
};
function openPrintWindow(bodyHtml: string, opts: PrintOpts) {
  const w = window.open("", "_blank");
  if (!w) return;
  const margin = opts.orientation === "landscape" ? "10mm" : "12mm";
  const orgHeader = renderOrgPrintHeader();
  const orgFooter = opts.showFooterSigs !== false
    ? renderOrgPrintFooter(undefined, { signatureCount: opts.signatureCount })
    : "";
  const docTitle = datedFileName(opts.title, "pdf").replace(/\.pdf$/, "");
  w.document.write(`<!doctype html><html lang="bn"><head>
    <meta charset="utf-8"/>
    <title>${esc(docTitle)}</title>
    <style>
      ${NIKOSH_FONT_CSS}
      @page { size: A4 ${opts.orientation}; margin: ${margin}; }
      * { box-sizing: border-box; }
      body { font-family: ${PRINT_FONT_FAMILY}; color: #111; margin: 0; padding: 4mm; }
      h1 { margin: 0 0 4px; font-size: 18px; text-align: center; }
      .meta { font-size: 12px; color: #555; margin-bottom: 10px; text-align: center; }
      table { width: 100%; border-collapse: collapse; font-size: 11px; table-layout: fixed; }
      thead { display: table-header-group; }
      tr, td, th { page-break-inside: avoid; break-inside: avoid; }
      th, td { border: 1px solid #999; padding: 5px 6px; text-align: left; vertical-align: middle; word-wrap: break-word; overflow-wrap: anywhere; ${opts.rowHeight ? `height:${opts.rowHeight}px;` : ""} }
      th { background: #e8f3ee; font-weight: 700; }
      ${ORG_PRINT_CSS}
      .sig-row { page-break-inside: avoid; }
      @media print { .noprint { display:none; } }
      ${opts.extraCss ?? ""}
    </style>
  </head><body>
    ${orgHeader}
    ${bodyHtml}
    ${orgFooter}
    <button class="noprint" onclick="window.print()" style="margin-top:16px;padding:8px 14px;">প্রিন্ট / Save as PDF</button>
    <script>setTimeout(()=>window.print(), 800);</script>
  </body></html>`);
  w.document.close();
}

function esc(s: string) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}
