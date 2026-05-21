// Generic list-to-PDF helper that prepends the organization header and footer.
import {
  NIKOSH_FONT_CSS, PRINT_FONT_FAMILY, ORG_PRINT_CSS,
  renderOrgPrintHeader, renderOrgPrintFooter, datedFileName,
} from "@/lib/org-store";

type Col<T> = { key: keyof T | string; label: string; width?: string; render?: (row: T) => string };

type Opts<T> = {
  title: string;
  subtitle?: string;
  columns: Col<T>[];
  rows: T[];
  orientation?: "portrait" | "landscape";
  signatureCount?: number;
  extraTopHtml?: string;
};

function esc(s: unknown) {
  // Nikosh/SolaimanLipi Bangla fonts don't include em/en dash glyphs and render
  // garbled characters (e.g. "ড়"). Normalize to ASCII hyphen for safe display.
  return String(s ?? "")
    .replace(/[—–]/g, "-")
    .replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}

export function exportListPdf<T>(opts: Opts<T>) {
  const orientation = opts.orientation ?? "portrait";
  const margin = orientation === "landscape" ? "10mm" : "12mm";
  const w = window.open("", "_blank");
  if (!w) { alert("পপআপ অনুমতি দিন"); return; }

  const head = `<tr>${opts.columns.map((c) => `<th${c.width ? ` style="width:${c.width}"` : ""}>${esc(c.label)}</th>`).join("")}</tr>`;
  const body = opts.rows.map((r) => `<tr>${opts.columns.map((c) => {
    const v = c.render ? c.render(r) : (r as Record<string, unknown>)[c.key as string];
    return `<td>${esc(v ?? "")}</td>`;
  }).join("")}</tr>`).join("");

  const orgHeader = renderOrgPrintHeader();
  const orgFooter = renderOrgPrintFooter(undefined, { signatureCount: opts.signatureCount ?? 2 });
  // document.title is used as the suggested filename when "Save as PDF" is chosen.
  const docTitle = datedFileName(opts.title, "pdf").replace(/\.pdf$/, "");

  w.document.write(`<!doctype html><html lang="bn"><head>
    <meta charset="utf-8"/><title>${esc(docTitle)}</title>
    <style>
      ${NIKOSH_FONT_CSS}
      @page { size: A4 ${orientation}; margin: ${margin}; }
      *{box-sizing:border-box}
      body{font-family:${PRINT_FONT_FAMILY};color:#111;margin:0;padding:4mm;-webkit-print-color-adjust:exact;print-color-adjust:exact}
      h1{margin:8px 0 2px;font-size:17px;text-align:center;color:#0e3b22;background:linear-gradient(90deg,#ecfdf5,#e0f2fe,#fef3c7);padding:6px 10px;border-radius:8px;border-left:4px solid #16a34a;border-right:4px solid #0ea5e9}
      .meta{font-size:11px;color:#555;text-align:center;margin:4px 0 8px}
      table{width:100%;border-collapse:collapse;font-size:11px;table-layout:fixed}
      thead{display:table-header-group}
      tfoot{display:table-footer-group}
      tr,td,th{page-break-inside:avoid;break-inside:avoid}
      th,td{border:1px solid #c7d2dc;padding:5px 6px;text-align:left;vertical-align:top;word-wrap:break-word;overflow-wrap:anywhere}
      th{background:linear-gradient(180deg,#0e7c4a,#16a34a);color:#fff;font-weight:700;border-color:#0e7c4a}
      tbody tr:nth-child(even) td{background:#f1f9f4}
      tbody tr:nth-child(odd) td{background:#ffffff}
      tbody tr:hover td{background:#e0f2fe}
      ${ORG_PRINT_CSS}
      .sig-row{page-break-inside:avoid}
      @media print{.noprint{display:none}}
    </style></head><body>
    ${orgHeader}
    <h1>${esc(opts.title)}</h1>
    ${opts.subtitle ? `<div class="meta">${esc(opts.subtitle)}</div>` : ""}
    ${opts.extraTopHtml ?? ""}
    <table><thead>${head}</thead><tbody>${body}</tbody></table>
    ${orgFooter}
    <button class="noprint" onclick="window.print()" style="margin-top:14px;padding:8px 14px">প্রিন্ট / Save as PDF</button>
    <script>setTimeout(()=>window.print(),700);</script>
  </body></html>`);
  w.document.close();
}
