import { strict as assert } from "node:assert";
import { describe, test } from "node:test";
import { khataDate, khataSummary } from "./daily-khata";
import type { LedgerEntry } from "./applications";
const service = { kind: "service", customer_fee: 100, govt_fee: 20, quantity: 1, paid: true, due_amount: 0 } as LedgerEntry;
describe("connected daily accounting", () => {
  test("a new 100 taka work contributes 100 taka income once from its linked ledger", () => {
    assert.equal(khataSummary([{ ...service, application_id: "work-1" }]).income, 100);
  });
  test("unpaid work contributes due but not received money", () => {
    const totals = khataSummary([{ ...service, paid: false, due_amount: 100 }]);
    assert.equal(totals.due, 100);
    assert.equal(totals.received, 0);
  });
  test("quantity, government fees and expenses produce the correct profit", () => {
    assert.equal(
      khataSummary([{ ...service, quantity: 2 }, { kind: "expense", expense_amount: 30 } as LedgerEntry]).net,
      130,
    );
  });
  test("the daily date follows Dhaka after UTC evening", () => {
    assert.equal(khataDate(new Date("2026-11-08T21:12:00Z")), "2026-11-09");
  });
});