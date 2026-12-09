import { test } from "node:test";
import assert from "node:assert/strict";
import { annualCost, daysUntil, parseCSV, renewalStatus, summarize, toCSV, unusedSeats, wasteAnnual } from "../calc.js";

const TODAY = new Date("2026-11-28T15:00:00Z");
const m365 = { vendor: "Microsoft", product: "M365", category: "Microsoft 365", seats: 120, used: 112, unitCost: 22, billing: "monthly", renewal: "2027-01-08" };
const flat = { vendor: "ISP", product: "Fiber", category: "Phones & internet", seats: 1, used: 1, unitCost: 3600, billing: "annual", renewal: "2026-11-20" };

test("annual and monthly costs", () => {
  assert.equal(annualCost(m365), 120 * 22 * 12);
  assert.equal(annualCost(flat), 3600);
  assert.equal(annualCost({ seats: "", unitCost: 5 }), 0);
});

test("unused seats and their yearly cost", () => {
  assert.equal(unusedSeats(m365), 8);
  assert.equal(wasteAnnual(m365), 8 * 22 * 12);
  assert.equal(unusedSeats({ seats: 10, used: "" }), 0); // blank 'used' means fully used
  assert.equal(wasteAnnual({ seats: 1, used: 0, unitCost: 900, billing: "annual" }), 0); // flat fees never count
  assert.equal(unusedSeats({ seats: 5, used: 9 }), 0);
});

test("renewal windows", () => {
  assert.equal(daysUntil("2026-11-28", TODAY), 0);
  assert.equal(renewalStatus(flat, TODAY).label, "Overdue");
  assert.equal(renewalStatus(m365, TODAY).label, "≤ 60 days");
  assert.equal(renewalStatus({ renewal: "2026-12-10" }, TODAY).label, "≤ 30 days");
  assert.equal(renewalStatus({ renewal: "" }, TODAY).label, "No date");
});

test("summary", () => {
  const s = summarize([m365, flat], TODAY);
  assert.equal(s.total, 31680 + 3600);
  assert.equal(s.overdue, 1);
  assert.equal(s.due90, 1);
  assert.equal(s.byCategory[0][0], "Microsoft 365");
});

test("CSV round trip, with quotes, commas and formula injection", () => {
  const items = [{ ...m365, notes: 'Office staff, "F&I"', autoRenew: true, store: "All stores", owner: "IT" },
                 { ...flat, notes: "=HYPERLINK(\"http://x\")", autoRenew: false, store: "Harbor Point", owner: "IT" }];
  const csv = toCSV(items);
  assert.match(csv, /'=HYPERLINK/);
  const back = parseCSV(csv);
  assert.equal(back.length, 2);
  assert.equal(back[0].notes, 'Office staff, "F&I"');
  assert.equal(back[1].notes, '=HYPERLINK("http://x")');
  assert.equal(back[0].seats, 120);
  assert.equal(back[0].autoRenew, true);
  assert.equal(back[1].billing, "annual");
});

test("parseCSV ignores unknown columns and blank lines", () => {
  const rows = parseCSV("vendor,product,color,seats,unitCost,billing\r\nA,B,red,3,10,monthly\r\n\r\n");
  assert.deepEqual(rows.map((r) => [r.vendor, r.seats, r.billing, r.color]), [["A", 3, "monthly", undefined]]);
  assert.deepEqual(parseCSV(""), []);
});

test("money formatting", async () => {
  const { money } = await import("../calc.js");
  assert.equal(money(1234.5), "$1,235");
  assert.equal(money(3.25, true), "$3.25");
  assert.equal(money(22, true), "$22");
});

test("renewal days use the local calendar day", async () => {
  const { localDate } = await import("../calc.js");
  const lateEvening = new Date(2026, 10, 28, 23, 30); // 11:30 PM local time on Nov 28
  assert.equal(localDate(lateEvening), "2026-11-28");
  assert.equal(daysUntil("2026-11-29", lateEvening), 1);
});

test("bad renewal dates count as no date", () => {
  assert.equal(daysUntil("next spring", TODAY), null);
  assert.equal(renewalStatus({ renewal: "2026-13-45" }, TODAY).label, "No date");
});

test("export quotes carriage returns", () => {
  assert.match(toCSV([{ notes: "line1\rline2" }]), /"line1\rline2"/);
});
