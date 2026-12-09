// Pure calculations for the tracker, shared by the page and the tests.

export const CATEGORIES = ["Microsoft 365", "Security", "RMM & IT tools", "Network", "Dealer software", "Phones & internet", "Backup", "Other"];

const DAY = 86400000;

export function annualCost(item) {
  const units = Number(item.seats) || 0;
  const price = Number(item.unitCost) || 0;
  return item.billing === "monthly" ? units * price * 12 : units * price;
}

export function monthlyCost(item) {
  return annualCost(item) / 12;
}

export function unusedSeats(item) {
  const seats = Number(item.seats) || 0;
  const used = item.used === "" || item.used == null ? seats : Number(item.used);
  return Math.max(0, seats - used);
}

/** Yearly cost of seats paid for but not assigned. Flat-fee items (one unit) don't count. */
export function wasteAnnual(item) {
  if ((Number(item.seats) || 0) <= 1) return 0;
  const perSeatYear = item.billing === "monthly" ? Number(item.unitCost) * 12 : Number(item.unitCost);
  return unusedSeats(item) * (perSeatYear || 0);
}

/** YYYY-MM-DD for the user's own calendar day (toISOString would give tomorrow's UTC date in a US evening). */
export function localDate(d) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function daysUntil(dateStr, today) {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const d = new Date(dateStr + "T00:00:00Z");
  if (Number.isNaN(d.getTime())) return null;
  const t = new Date(localDate(today) + "T00:00:00Z");
  return Math.round((d - t) / DAY);
}

/** Renewal status: overdue, due within 30/60/90 days, or later. */
export function renewalStatus(item, today) {
  const days = daysUntil(item.renewal, today);
  if (days === null) return { label: "No date", rank: 5, days };
  if (days < 0) return { label: "Overdue", rank: 0, days };
  if (days <= 30) return { label: "≤ 30 days", rank: 1, days };
  if (days <= 60) return { label: "≤ 60 days", rank: 2, days };
  if (days <= 90) return { label: "≤ 90 days", rank: 3, days };
  return { label: "Later", rank: 4, days };
}

export function summarize(items, today) {
  const total = items.reduce((s, i) => s + annualCost(i), 0);
  const waste = items.reduce((s, i) => s + wasteAnnual(i), 0);
  const due90 = items.filter((i) => { const d = daysUntil(i.renewal, today); return d !== null && d >= 0 && d <= 90; });
  const overdue = items.filter((i) => { const d = daysUntil(i.renewal, today); return d !== null && d < 0; });
  const byCategory = groupSum(items, (i) => i.category || "Other");
  const byStore = groupSum(items, (i) => i.store || "All stores");
  return {
    total, monthly: total / 12, waste, count: items.length,
    due90: due90.length, due90Cost: due90.reduce((s, i) => s + annualCost(i), 0),
    overdue: overdue.length, byCategory, byStore,
  };
}

function groupSum(items, key) {
  const map = new Map();
  for (const i of items) map.set(key(i), (map.get(key(i)) || 0) + annualCost(i));
  return [...map.entries()].sort((a, b) => b[1] - a[1]);
}

export const FIELDS = ["vendor", "product", "category", "store", "seats", "used", "unitCost", "billing", "renewal", "autoRenew", "owner", "notes"];

function csvCell(v) {
  const s = v == null ? "" : String(v);
  // Neutralize spreadsheet formulas so an exported file can't run anything when opened.
  const safe = /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
  return /[",\n\r]/.test(safe) ? '"' + safe.replace(/"/g, '""') + '"' : safe;
}

export function toCSV(items) {
  return [FIELDS.join(","), ...items.map((i) => FIELDS.map((f) => csvCell(i[f])).join(","))].join("\n") + "\n";
}

export function parseCSV(text) {
  const rows = [];
  let row = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [header, ...body] = rows.filter((r) => r.some((c) => c.trim()));
  if (!header) return [];
  const cols = header.map((h) => h.trim());
  return body.map((r) => {
    const item = {};
    cols.forEach((c, idx) => { if (FIELDS.includes(c)) item[c] = (r[idx] ?? "").replace(/^'(?=[=+\-@])/, ""); });
    item.seats = Number(item.seats) || 0;
    item.unitCost = Number(item.unitCost) || 0;
    item.used = item.used === "" || item.used == null ? "" : Number(item.used);
    item.autoRenew = String(item.autoRenew).toLowerCase() === "true";
    item.billing = item.billing === "monthly" ? "monthly" : "annual";
    return item;
  });
}

export function money(n, cents = false) {
  const digits = cents && n % 1 !== 0 ? 2 : 0;
  return n.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: digits, maximumFractionDigits: digits });
}
