// Per-ledger-entry installment/partial payment tracker (localStorage).
export type Installment = {
  id: string;
  ledgerId: string;
  amount: number;
  date: string; // YYYY-MM-DD
  method?: "cash" | "bkash" | "nagad" | "rocket" | "bank" | "other";
  note?: string;
  createdAt: string;
};

const KEY = "udc.installments.v1";

function read(): Installment[] {
  try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; }
}
function write(list: Installment[]) { localStorage.setItem(KEY, JSON.stringify(list)); }

export const installmentStore = {
  forLedger(ledgerId: string): Installment[] {
    return read().filter((x) => x.ledgerId === ledgerId).sort((a, b) => a.date.localeCompare(b.date));
  },
  add(i: Omit<Installment, "id" | "createdAt">): Installment {
    const item: Installment = { ...i, id: crypto.randomUUID(), createdAt: new Date().toISOString() };
    const list = read(); list.push(item); write(list); return item;
  },
  remove(id: string) { write(read().filter((x) => x.id !== id)); },
  totalPaid(ledgerId: string): number {
    return this.forLedger(ledgerId).reduce((s, x) => s + Number(x.amount || 0), 0);
  },
};
