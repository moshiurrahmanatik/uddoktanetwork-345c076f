// Government-style certificate / receipt print templates (Bangladesh format).
import {
  NIKOSH_FONT_CSS, PRINT_FONT_FAMILY, ORG_PRINT_CSS,
  renderOrgPrintHeader, renderOrgPrintFooter,
} from "@/lib/org-store";

export type CertificateData = {
  title: string;          // e.g. "প্রত্যয়ন পত্র" / "জন্ম সনদ"
  refNo?: string;         // স্মারক নং
  date?: string;          // bn locale string
  recipientName: string;
  recipientAddress?: string;
  recipientNid?: string;
  recipientFather?: string;
  recipientMother?: string;
  body: string;           // main certificate paragraph
  fields?: Array<{ label: string; value?: string }>;
  footerNote?: string;
};

const baseCss = `
  ${NIKOSH_FONT_CSS}
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:${PRINT_FONT_FAMILY};color:#000;padding:48px 56px;line-height:1.9;background:#fff}
  .cert-frame{border:3px double #0a5d2f;padding:36px 40px;position:relative;min-height:calc(100vh - 200px)}
  .cert-frame::before{content:"";position:absolute;inset:6px;border:1px solid #0a5d2f;pointer-events:none}
  .cert-title{text-align:center;font-size:26px;font-weight:700;color:#0a5d2f;letter-spacing:2px;margin:8px 0 4px;text-decoration:underline;text-underline-offset:8px}
  .cert-sub{text-align:center;font-size:13px;color:#444;margin-bottom:24px}
  .meta{display:flex;justify-content:space-between;font-size:13px;margin:18px 0 24px;padding-bottom:8px;border-bottom:1px dashed #999}
  .body{font-size:15px;text-align:justify;text-indent:32px;margin:18px 0}
  table.fields{width:100%;border-collapse:collapse;margin:16px 0}
  table.fields td{padding:8px 10px;border:1px solid #bbb;font-size:14px;vertical-align:top}
  table.fields td.k{width:35%;font-weight:600;background:#f6faf7}
  .signs{display:flex;justify-content:space-between;margin-top:64px}
  .sign-box{width:42%;text-align:center;font-size:13px}
  .sign-line{border-top:1.5px solid #000;margin-bottom:6px;padding-top:32px}
  .stamp{position:absolute;right:48px;bottom:140px;width:120px;height:120px;border:2px solid #c00;border-radius:50%;display:flex;align-items:center;justify-content:center;color:#c00;font-size:11px;font-weight:700;text-align:center;transform:rotate(-12deg);opacity:.5}
  .footer-note{margin-top:24px;font-size:11px;color:#555;text-align:center;font-style:italic}
  ${ORG_PRINT_CSS}
  @media print{body{padding:24px 32px}.no-print{display:none}}
`;

function row(k: string, v?: string) {
  return `<tr><td class="k">${k}</td><td>${v || "—"}</td></tr>`;
}

function buildCertificateBodyHtml(d: CertificateData) {
  const today = d.date || new Date().toLocaleDateString("bn-BD", { day: "numeric", month: "long", year: "numeric" });
  const fields = (d.fields || []).map((f) => row(f.label, f.value)).join("");
  return `
    <div class="cert-frame">
      <div class="cert-title">${d.title}</div>
      <div class="cert-sub">গণপ্রজাতন্ত্রী বাংলাদেশ সরকার</div>

      <div class="meta">
        <span>স্মারক নং: ${d.refNo || "—"}</span>
        <span>তারিখ: ${today}</span>
      </div>

      <table class="fields">
        ${row("নাম", d.recipientName)}
        ${d.recipientFather ? row("পিতার নাম", d.recipientFather) : ""}
        ${d.recipientMother ? row("মাতার নাম", d.recipientMother) : ""}
        ${d.recipientNid ? row("জাতীয় পরিচয়পত্র / জন্ম নিবন্ধন নং", d.recipientNid) : ""}
        ${d.recipientAddress ? row("ঠিকানা", d.recipientAddress) : ""}
        ${fields}
      </table>

      <div class="body">${d.body}</div>

      <div class="signs">
        <div class="sign-box"><div class="sign-line"></div>আবেদনকারীর স্বাক্ষর</div>
        <div class="sign-box"><div class="sign-line"></div>ইস্যুকারী কর্তৃপক্ষের স্বাক্ষর ও সিল</div>
      </div>

      <div class="stamp">সরকারি<br/>সিল</div>

      ${d.footerNote ? `<div class="footer-note">${d.footerNote}</div>` : ""}
    </div>
  `;
}

const previewToolbarCss = `
  .preview-toolbar{position:sticky;top:0;z-index:50;display:flex;justify-content:space-between;align-items:center;gap:12px;
    background:#0a5d2f;color:#fff;padding:10px 16px;font-size:13px;box-shadow:0 2px 8px rgba(0,0,0,.15)}
  .preview-toolbar .ttl{font-weight:600;letter-spacing:.5px}
  .preview-toolbar .actions{display:flex;gap:8px}
  .preview-toolbar button{font-family:inherit;font-size:13px;padding:6px 14px;border-radius:6px;border:0;cursor:pointer;font-weight:600}
  .btn-print{background:#fff;color:#0a5d2f}
  .btn-print:hover{background:#f0f0f0}
  .btn-close{background:transparent;color:#fff;border:1px solid rgba(255,255,255,.6) !important}
  .btn-close:hover{background:rgba(255,255,255,.1)}
  .preview-hint{background:#fff7ed;color:#7c2d12;text-align:center;padding:8px;font-size:12px;border-bottom:1px solid #fcd9b6}
  @media print{.preview-toolbar,.preview-hint{display:none !important}}
`;

/**
 * Open a government-format certificate preview in a new window.
 * Shows a toolbar with "প্রিন্ট করুন" / "বন্ধ করুন" buttons. Does not auto-print.
 */
export function printGovtCertificate(d: CertificateData) {
  const w = window.open("", "_blank", "width=900,height=1100");
  if (!w) { alert("প্রিভিউ উইন্ডো খুলতে পারেনি — পপআপ অনুমতি দিন।"); return; }
  const body = buildCertificateBodyHtml(d);
  const orgHeader = renderOrgPrintHeader();
  const orgFooter = renderOrgPrintFooter(undefined, { signatureCount: 0 });
  const toolbar = `
    <div class="preview-toolbar no-print">
      <div class="ttl">সরকারি ফরম্যাটে প্রিভিউ — ${d.title}</div>
      <div class="actions">
        <button class="btn-print" onclick="window.print()">প্রিন্ট করুন</button>
        <button class="btn-close" onclick="window.close()">বন্ধ করুন</button>
      </div>
    </div>
    <div class="preview-hint no-print">এটি একটি প্রিভিউ। প্রিন্ট করার আগে যাচাই করে নিন। প্রিন্ট করতে উপরের “প্রিন্ট করুন” বাটনে ক্লিক করুন।</div>
  `;
  w.document.write(
    `<!doctype html><html lang="bn"><head><meta charset="utf-8"><title>${d.title}</title><style>${baseCss}${previewToolbarCss}</style></head><body>${toolbar}${orgHeader}${body}${orgFooter}</body></html>`
  );
  w.document.close();
}
