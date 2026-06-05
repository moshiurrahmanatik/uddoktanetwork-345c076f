// Excel + PDF export helpers for the shop module (sales, expenses, P&L).
import * as XLSX from "xlsx";
import { orgStore } from "@/lib/org-store";
import { supabase } from "@/integrations/supabase/client";

export type ExportRange = { from: string; to: string };

const bn = (n: number) => Number(n || 0);

function downloadWorkbook(wb: XLSX.WorkBook, filename: string) {
  XLSX.writeFile(wb, filename);
}

export async function exportShopReport(range: ExportRange, scope: "sales" | "expenses" | "all" = "all") {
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
    const totalSales = salesSheet ? sumColumn(salesSheet, "মোট") : 0;
    const totalDue = salesSheet ? sumColumn(salesSheet, "বাকি") : 0;
    const totalPaid = salesSheet ? sumColumn(salesSheet, "পরিশোধিত") : 0;
    const totalExp = expSheet ? sumColumn(expSheet, "পরিমাণ") : 0;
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
    wb.SheetNames = ["সারাংশ", ...wb.SheetNames.filter((n) => n !== "সারাংশ")];
  }

  downloadWorkbook(wb, `shop-report-${from}_to_${to}.xlsx`);
}

function sumColumn(sheet: XLSX.WorkSheet, header: string): number {
  // Exclude the "মোট" row we appended (its first/label cell isn't a number)
  const json = XLSX.utils.sheet_to_json<Record<string, any>>(sheet);
  return json
    .filter((r) => r["ক্রমিক"] !== "" && r["ক্রমিক"] != null)
    .reduce((a, r) => a + Number(r[header] || 0), 0);
}
