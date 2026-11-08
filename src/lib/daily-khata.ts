import type { LedgerEntry } from "./applications";

export function khataDate(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

export function khataSummary(entries: LedgerEntry[]) {
  let income = 0, govt = 0, expense = 0, due = 0, services = 0;
  for (const e of entries) {
    if (e.kind === "expense") { expense += Number(e.expense_amount); continue; }
    income += Number(e.customer_fee) * e.quantity;
    govt += Number(e.govt_fee) * e.quantity;
    services += e.quantity;
    due += e.paid ? 0 : Number(e.due_amount);
  }
  return { income, govt, expense, due, services, received: income - due, net: income - govt - expense };
}