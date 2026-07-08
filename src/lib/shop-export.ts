// Excel + PDF export helpers for the shop module (sales, expenses, P&L).
import type * as XLSXType from "xlsx";
// xlsx loaded dynamically inside exportShopReport (kept out of main bundle).
let _XLSX: typeof XLSXType | null = null;
const loadXLSX = async () => (_XLSX ??= await import("xlsx"));
import { orgStore, NIKOSH_FONT_CSS, PRINT_FONT_FAMILY } from "@/lib/org-store";
import { supabase } from "@/integrations/supabase/client";

import { formatBnDateTime } from "@/lib/utils";
export type ExportRange = { from: string; to: string };

const bn = (n: number) => Number(n || 0);

function downloadWorkbook(XLSX: typeof XLSXType, wb: XLSXType.WorkBook, filename: string) {
  XLSX.writeFile(wb, filename);
}

export async function exportShopReport(range: ExportRange, scope: "sales" | "expenses" | "all" = "all") {
  const XLSX = await loadXLSX();
  const { from, to } = range;
  const wb = XLSX.utils.book_new();

  if (scope === "sales" || scope === "all") {
    const { data: sales } = await supabase
      .from("shop_sales")
      .select("id,sale_date,customer_name,customer_phone,subtotal,discount,total,paid,due,payment_method,notes")
      .gte("sale_date", from).lte("sale_date", to)
      .order("sale_date", { ascending: true });

    const salesRows = (sales ?? []).map((s: any, i: number) => ({
      "ক্রমিক": i + 1,
      "তারিখ": s.sale_date,
      "গ্রাহক": s.customer_name ?? "",
      "ফোন": s.customer_phone ?? "",
      "সাবটোটাল": bn(s.subtotal),
      "ছাড়": bn(s.discount),
      "মোট": bn(s.total),
      "পরিশোধিত": bn(s.paid),
      "বাকি": bn(s.due),
      "পেমেন্ট": s.payment_method ?? "",
      "নোট": s.notes ?? "",
    }));
    salesRows.push({
      "ক্রমিক": "" as any, "তারিখ": "", "গ্রাহক": "মোট", "ফোন": "",
      "সাবটোটাল": salesRows.reduce((a, r) => a + bn(r["সাবটোটাল"] as number), 0),
      "ছাড়": salesRows.reduce((a, r) => a + bn(r["ছাড়"] as number), 0),
      "মোট": salesRows.reduce((a, r) => a + bn(r["মোট"] as number), 0),
      "পরিশোধিত": salesRows.reduce((a, r) => a + bn(r["পরিশোধিত"] as number), 0),
      "বাকি": salesRows.reduce((a, r) => a + bn(r["বাকি"] as number), 0),
      "পেমেন্ট": "", "নোট": "",
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(salesRows), "বিক্রয়");

    // items breakdown
    const ids = (sales ?? []).map((s: any) => s.id);
    if (ids.length) {
      const { data: items } = await supabase
        .from("shop_sale_items")
        .select("sale_id,product_name,quantity,unit_price,line_total")
        .in("sale_id", ids);
      const byId = new Map<string, string>();
      (sales ?? []).forEach((s: any) => byId.set(s.id, s.sale_date));
      const itemRows = (items ?? []).map((it: any, i: number) => ({
        "ক্রমিক": i + 1,
        "তারিখ": byId.get(it.sale_id) ?? "",
        "পণ্য/সেবা": it.product_name,
        "পরিমাণ": bn(it.quantity),
        "একক দাম": bn(it.unit_price),
        "মোট": bn(it.line_total),
      }));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(itemRows), "বিক্রয় আইটেম");
    }
  }

  if (scope === "expenses" || scope === "all") {
    const { data: exp } = await supabase
      .from("shop_expenses")
      .select("expense_date,category,amount,description")
      .gte("expense_date", from).lte("expense_date", to)
      .order("expense_date", { ascending: true });
    const expRows = (exp ?? []).map((e: any, i: number) => ({
      "ক্রমিক": i + 1,
      "তারিখ": e.expense_date,
      "ক্যাটাগরি": e.category,
      "পরিমাণ": bn(e.amount),
      "বর্ণনা": e.description ?? "",
    }));
    expRows.push({
      "ক্রমিক": "" as any, "তারিখ": "", "ক্যাটাগরি": "মোট",
      "পরিমাণ": expRows.reduce((a, r) => a + bn(r["পরিমাণ"] as number), 0),
      "বর্ণনা": "",
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(expRows), "খরচ");
  }

  if (scope === "all") {
    // P&L summary sheet
    const salesSheet = wb.Sheets["বিক্রয়"];
    const expSheet = wb.Sheets["খরচ"];
    const totalSales = salesSheet ? sumColumn(XLSX, salesSheet, "মোট") : 0;
    const totalDue = salesSheet ? sumColumn(XLSX, salesSheet, "বাকি") : 0;
    const totalPaid = salesSheet ? sumColumn(XLSX, salesSheet, "পরিশোধিত") : 0;
    const totalExp = expSheet ? sumColumn(XLSX, expSheet, "পরিমাণ") : 0;
    const summary = [
      { "বিষয়": "তারিখ পরিসর", "মান": `${from} → ${to}` },
      { "বিষয়": "মোট বিক্রয়", "মান": totalSales },
      { "বিষয়": "মোট পরিশোধিত", "মান": totalPaid },
      { "বিষয়": "মোট বাকি", "মান": totalDue },
      { "বিষয়": "মোট খরচ", "মান": totalExp },
      { "বিষয়": "নেট লাভ/ক্ষতি", "মান": totalSales - totalExp },
    ];
    const ws = XLSX.utils.json_to_sheet(summary);
    XLSX.utils.book_append_sheet(wb, ws, "সারাংশ");
    // move summary to first
    wb.SheetNames = ["সারাংশ", ...wb.SheetNames.filter((n: string) => n !== "সারাংশ")];
  }

  downloadWorkbook(XLSX, wb, `shop-report-${from}_to_${to}.xlsx`);
}

function sumColumn(XLSX: typeof XLSXType, sheet: XLSXType.WorkSheet, header: string): number {
  // Exclude the "মোট" row we appended (its first/label cell isn't a number)
  const json = XLSX.utils.sheet_to_json<Record<string, any>>(sheet);
  return json
    .filter((r: Record<string, any>) => r["ক্রমিক"] !== "" && r["ক্রমিক"] != null)
    .reduce((a: number, r: Record<string, any>) => a + Number(r[header] || 0), 0);
}

const bnFmt = (n: number) => Number(n || 0).toLocaleString("bn-BD");
function esc(s: unknown) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}

/** Open a print window with full income/expense report. User can print or "Save as PDF". */
export async function printShopReportPdf(range: ExportRange) {
  const { from, to } = range;
  const org = orgStore.get();
  const shopName = org.name || "";
  const shopAddress = [org.union && `${org.union} ইউনিয়ন`, org.upazila, org.district].filter(Boolean).join(", ");
  const shopPhone = org.phone || "";

  const [salesRes, expRes] = await Promise.all([
    supabase.from("shop_sales")
      .select("id,sale_date,customer_name,customer_phone,total,paid,due,payment_method")
      .gte("sale_date", from).lte("sale_date", to).order("sale_date", { ascending: true }),
    supabase.from("shop_expenses")
      .select("expense_date,category,amount,description")
      .gte("expense_date", from).lte("expense_date", to).order("expense_date", { ascending: true }),
  ]);
  const sales = salesRes.data ?? [];
  const exps = expRes.data ?? [];

  const sumS = sales.reduce((a, r: any) => a + Number(r.total || 0), 0);
  const sumP = sales.reduce((a, r: any) => a + Number(r.paid || 0), 0);
  const sumD = sales.reduce((a, r: any) => a + Number(r.due || 0), 0);
  const sumE = exps.reduce((a, r: any) => a + Number(r.amount || 0), 0);
  const profit = sumS - sumE;

  const salesRows = sales.map((s: any, i: number) => `
    <tr>
      <td>${i + 1}</td>
      <td>${esc(s.sale_date)}</td>
      <td>${esc(s.customer_name || "ক্যাশ")}</td>
      <td>${esc(s.customer_phone || "")}</td>
      <td>${esc(s.payment_method || "")}</td>
      <td class="r">৳${bnFmt(Number(s.total))}</td>
      <td class="r">৳${bnFmt(Number(s.paid))}</td>
      <td class="r" style="color:${Number(s.due) > 0 ? "#b91c1c" : "#000"}">৳${bnFmt(Number(s.due))}</td>
    </tr>`).join("");

  const expRows = exps.map((e: any, i: number) => `
    <tr>
      <td>${i + 1}</td>
      <td>${esc(e.expense_date)}</td>
      <td>${esc(e.category)}</td>
      <td>${esc(e.description || "")}</td>
      <td class="r">৳${bnFmt(Number(e.amount))}</td>
    </tr>`).join("");

  const w = window.open("", "_blank", "width=900,height=1100");
  if (!w) return;
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"/>
    <title>আয়-ব্যয় রিপোর্ট — ${esc(shopName)}</title>
    <style>
      ${NIKOSH_FONT_CSS}
      @page { size: A4; margin: 12mm; }
      body { font-family: ${PRINT_FONT_FAMILY}; color:#111; font-size: 12px; margin:0; }
      h1 { margin:0 0 4px; font-size: 22px; text-align:center; }
      .sub { text-align:center; color:#555; font-size:11px; margin-bottom: 8px; border-bottom: 2px solid #111; padding-bottom: 6px; }
      .title { text-align:center; font-size: 15px; font-weight:800; background:#111; color:#fff; padding:4px 12px; display:inline-block; border-radius:4px; margin: 10px auto; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
      .center { text-align:center; }
      .period { text-align:center; font-size: 11px; color:#444; margin-bottom: 10px; }
      .summary { display:grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin: 10px 0 16px; }
      .summary .card { padding: 10px; border:1.5px solid #ddd; border-radius:6px; text-align:center; }
      .summary .card b { display:block; font-size: 16px; }
      .summary .card span { font-size: 10px; color: #555; }
      .summary .ok { background:#ecfdf5; border-color:#86efac; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
      .summary .bad { background:#fef2f2; border-color:#fca5a5; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
      h3 { margin: 14px 0 6px; font-size: 14px; border-bottom: 1px solid #999; padding-bottom: 3px; }
      table { width:100%; border-collapse: collapse; font-size: 11px; }
      th, td { border:1px solid #ccc; padding: 3px 5px; text-align:left; }
      th { background:#f3f4f6; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
      .r { text-align:right; }
      tfoot td { font-weight:700; background:#f9fafb; }
      .foot { margin-top: 16px; text-align:center; font-size: 10px; color:#666; }
      .noprint { text-align:center; margin: 14px; }
      @media print { .noprint { display:none; } }
    </style></head><body>
    <h1>${esc(shopName)}</h1>
    <div class="sub">${esc(shopAddress)}${shopPhone ? ` • ${esc(shopPhone)}` : ""}</div>
    <div class="center"><div class="title">আয়-ব্যয় রিপোর্ট</div></div>
    <div class="period">তারিখ পরিসর: <b>${esc(from)}</b> → <b>${esc(to)}</b></div>

    <div class="summary">
      <div class="card"><b>৳${bnFmt(sumS)}</b><span>মোট বিক্রয় (${bnFmt(sales.length)} টি)</span></div>
      <div class="card"><b style="color:#15803d">৳${bnFmt(sumP)}</b><span>পরিশোধিত</span></div>
      <div class="card"><b style="color:#b91c1c">৳${bnFmt(sumD)}</b><span>বাকি</span></div>
      <div class="card"><b style="color:#b91c1c">৳${bnFmt(sumE)}</b><span>মোট খরচ</span></div>
    </div>

    <div class="summary" style="grid-template-columns:1fr">
      <div class="card ${profit >= 0 ? "ok" : "bad"}">
        <span>নেট ${profit >= 0 ? "লাভ" : "ক্ষতি"}</span>
        <b style="font-size:24px;color:${profit >= 0 ? "#15803d" : "#b91c1c"}">৳${bnFmt(Math.abs(profit))}</b>
      </div>
    </div>

    ${sales.length ? `
      <h3>বিক্রয় বিবরণ</h3>
      <table>
        <thead><tr><th>#</th><th>তারিখ</th><th>গ্রাহক</th><th>ফোন</th><th>পদ্ধতি</th><th class="r">মোট</th><th class="r">পরিশোধিত</th><th class="r">বাকি</th></tr></thead>
        <tbody>${salesRows}</tbody>
        <tfoot><tr><td colspan="5">সর্বমোট</td><td class="r">৳${bnFmt(sumS)}</td><td class="r">৳${bnFmt(sumP)}</td><td class="r">৳${bnFmt(sumD)}</td></tr></tfoot>
      </table>
    ` : ""}

    ${exps.length ? `
      <h3>খরচ বিবরণ</h3>
      <table>
        <thead><tr><th>#</th><th>তারিখ</th><th>ক্যাটাগরি</th><th>বর্ণনা</th><th class="r">পরিমাণ</th></tr></thead>
        <tbody>${expRows}</tbody>
        <tfoot><tr><td colspan="4">সর্বমোট</td><td class="r">৳${bnFmt(sumE)}</td></tr></tfoot>
      </table>
    ` : ""}

    <div class="foot">তৈরি: ${formatBnDateTime()}</div>
    <div class="noprint">
      <p style="margin-bottom:8px;font-size:12px;color:#555">PDF সংরক্ষণ করতে প্রিন্ট ডায়ালগে "Save as PDF" নির্বাচন করুন।</p>
      <button onclick="window.print()" style="padding:10px 20px;background:#111;color:#fff;border:none;border-radius:6px;cursor:pointer;font-weight:700">প্রিন্ট / PDF</button>
    </div>
    <script>window.onload=()=>setTimeout(()=>window.print(),400);</script>
  </body></html>`);
  w.document.close();
}

