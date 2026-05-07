import * as XLSX from "xlsx";
import type { VgfProgram, VgfBeneficiary } from "@/lib/vgf";
import { toBn } from "@/lib/vgf";

export function exportToExcel(program: VgfProgram, items: VgfBeneficiary[]) {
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
  const ws = XLSX.utils.json_to_sheet(rows);
  ws["!cols"] = [{ wch: 8 }, { wch: 10 }, { wch: 24 }, { wch: 24 }, { wch: 16 }, { wch: 12 }, { wch: 14 }, { wch: 18 }, { wch: 10 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "সুবিধাভোগী");
  const safe = program.name.replace(/[^\p{L}\p{N}_-]+/gu, "_").slice(0, 60) || "vgf";
  XLSX.writeFile(wb, `${safe}.xlsx`);
}

export function exportToPdf(program: VgfProgram, items: VgfBeneficiary[]) {
  const w = window.open("", "_blank");
  if (!w) return;
  const rows = items.map((b, i) => `
    <tr>
      <td>${toBn(i + 1)}</td>
      <td>${toBn(b.token_no)}</td>
      <td>${escape(b.name)}</td>
      <td>${escape(b.parent_name ?? "")}</td>
      <td>${escape(b.village ?? "")}</td>
      <td>${escape(b.ward)}</td>
      <td>${escape(b.date_of_birth ?? "")}</td>
      <td>${escape(b.nid ?? "")}</td>
      <td>${b.distributed ? "✓" : ""}</td>
    </tr>
  `).join("");

  w.document.write(`<!doctype html><html lang="bn"><head>
    <meta charset="utf-8"/>
    <title>${escape(program.name)}</title>
    <link rel="stylesheet" href="https://banglawebfonts.pages.dev/css/bornomala.css"/>
    <style>
      @page { size: A4; margin: 12mm; }
      * { box-sizing: border-box; }
      body { font-family: "Bornomala Unicode", system-ui, sans-serif; color: #111; }
      h1 { margin: 0 0 4px; font-size: 20px; }
      .meta { font-size: 12px; color: #555; margin-bottom: 12px; }
      table { width: 100%; border-collapse: collapse; font-size: 12px; }
      th, td { border: 1px solid #ccc; padding: 6px 8px; text-align: left; }
      th { background: #f1f5f4; }
      tfoot td { font-weight: 600; }
      @media print { .noprint { display:none; } }
    </style>
  </head><body>
    <h1>${escape(program.name)}</h1>
    <div class="meta">অর্থবছর: ${escape(program.fiscal_year ?? "—")} · মোট সুবিধাভোগী: ${toBn(items.length)}</div>
    <table>
      <thead><tr>
        <th>ক্রমিক</th><th>টোকেন</th><th>নাম</th><th>পিতা/স্বামী</th>
        <th>গ্রাম</th><th>ওয়ার্ড</th><th>জন্ম তারিখ</th><th>এনআইডি</th><th>বিতরণ</th>
      </tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <button class="noprint" onclick="window.print()" style="margin-top:16px;padding:8px 14px;">প্রিন্ট / Save as PDF</button>
    <script>setTimeout(()=>window.print(), 500);</script>
  </body></html>`);
  w.document.close();
}

function escape(s: string) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}
