import { CATEGORIES, annualCost, localDate, money, parseCSV, renewalStatus, summarize, toCSV, unusedSeats, wasteAnnual } from "./calc.js";

const KEY = "it-budget-tracker:v1";
const $ = (sel) => document.querySelector(sel);
const today = new Date();
let items = [];
let sort = { key: "renewal", dir: 1 };
let editing = null;

// ---------- storage (best effort: the page works without it) ----------
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(items)); } catch { /* private mode or blocked storage */ }
}
function loadSaved() {
  try { const raw = localStorage.getItem(KEY); return raw ? JSON.parse(raw) : null; } catch { return null; }
}
async function loadDemo() {
  const res = await fetch("data/demo.json");
  const { items: demo } = await res.json();
  return demo.map(({ renewalInDays, ...item }) => {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + renewalInDays);
    return { ...item, renewal: localDate(d) };
  });
}

// ---------- rendering ----------
function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") node.className = v;
    else if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v);
  }
  for (const c of children) node.append(c instanceof Node ? c : document.createTextNode(c ?? ""));
  return node;
}

function renderCards(s) {
  const cards = [
    ["Per year", money(s.total), ""],
    ["Per month", money(s.monthly), ""],
    ["Renewing in 90 days", `${s.due90} · ${money(s.due90Cost)}`, s.due90 ? "warn" : ""],
    ["Overdue renewals", String(s.overdue), s.overdue ? "alert" : ""],
    ["Unused seats, per year", money(s.waste), s.waste ? "warn" : ""],
  ];
  $("#cards").replaceChildren(...cards.map(([label, value, cls]) => el("div", { class: `card ${cls}` }, el("b", {}, value), el("span", {}, label))));
}

function renderBars(target, rows) {
  const max = Math.max(1, ...rows.map((r) => r[1]));
  target.replaceChildren(...rows.map(([name, value]) => {
    const fill = el("div", { class: "fill" });
    fill.style.width = `${(100 * value) / max}%`;
    return el("div", { class: "bar-row" }, el("span", {}, name), el("div", { class: "track" }, fill), el("span", { class: "val" }, money(value)));
  }));
}

function sortValue(item, key) {
  if (key === "annual") return annualCost(item);
  if (key === "waste") return wasteAnnual(item);
  if (key === "seats") return Number(item.seats) || 0;
  if (key === "renewal") return item.renewal || "9999";
  return String(item[key] ?? "").toLowerCase();
}

function filtered() {
  const q = $("#q").value.trim().toLowerCase();
  const cat = $("#f-category").value;
  const win = $("#f-window").value;
  return items
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => !q || [item.vendor, item.product, item.notes, item.owner, item.store].join(" ").toLowerCase().includes(q))
    .filter(({ item }) => !cat || item.category === cat)
    .filter(({ item }) => {
      if (!win) return true;
      if (win === "waste") return wasteAnnual(item) > 0;
      return renewalStatus(item, today).rank <= Number(win);
    })
    .sort((a, b) => {
      const x = sortValue(a.item, sort.key), y = sortValue(b.item, sort.key);
      return (x > y ? 1 : x < y ? -1 : 0) * sort.dir;
    });
}

function renderTable() {
  const rows = filtered().map(({ item, index }) => {
    const status = renewalStatus(item, today);
    const unused = unusedSeats(item);
    const waste = wasteAnnual(item);
    const renewCell = el("td", {}, item.renewal || "—");
    if (status.rank <= 3) {
      const text = status.rank === 0 ? `${-status.days}d overdue` : `in ${status.days}d`;
      renewCell.append(el("span", { class: `pill r${status.rank}` }, text));
    }
    if (item.renewal) renewCell.append(el("span", { class: "sub" }, item.autoRenew ? "auto-renews" : "manual renewal"));
    return el("tr", {},
      el("td", { class: "product" }, item.product, el("span", { class: "sub" }, [item.vendor, item.notes].filter(Boolean).join(" · "))),
      el("td", {}, item.category),
      el("td", {}, item.store || "All stores"),
      el("td", { class: "num" }, String(item.seats), el("span", { class: "sub" }, `${money(Number(item.unitCost), true)}/${item.billing === "monthly" ? "mo" : "yr"} each`)),
      el("td", { class: "num" }, money(annualCost(item))),
      el("td", { class: `num ${waste ? "waste" : ""}` }, waste ? money(waste) : "—", waste ? el("span", { class: "sub" }, `${unused} seat(s)`) : ""),
      renewCell,
      el("td", {}, el("button", { class: "edit", onclick: () => openDialog(index), "aria-label": `Edit ${item.product}` }, "Edit")),
    );
  });
  $("#table tbody").replaceChildren(...rows);
  $("#empty").hidden = rows.length > 0;
  document.querySelectorAll("th[data-sort]").forEach((th) => {
    th.setAttribute("aria-sort", th.dataset.sort === sort.key ? (sort.dir > 0 ? "ascending" : "descending") : "none");
  });
}

function render() {
  const s = summarize(items, today);
  renderCards(s);
  renderBars($("#by-category"), s.byCategory);
  renderBars($("#by-store"), s.byStore);
  renderTable();
  const stores = [...new Set(items.map((i) => i.store).filter(Boolean))].sort();
  $("#stores").replaceChildren(...stores.map((s) => el("option", { value: s })));
}

// ---------- editing ----------
function openDialog(index = null) {
  editing = index;
  const form = $("#form");
  form.reset();
  const item = index === null ? { billing: "monthly", category: CATEGORIES[0], store: "All stores", autoRenew: true } : items[index];
  for (const field of form.elements) {
    if (!field.name) continue;
    if (field.type === "checkbox") field.checked = Boolean(item[field.name]);
    else field.value = item[field.name] ?? "";
  }
  $("#dialog-title").textContent = index === null ? "Add item" : `Edit ${item.product}`;
  $("#delete").hidden = index === null;
  $("#dialog").showModal();
}

function readForm() {
  const f = $("#form").elements;
  return {
    vendor: f.vendor.value.trim(), product: f.product.value.trim(), category: f.category.value,
    store: f.store.value.trim() || "All stores", seats: Number(f.seats.value) || 0,
    used: f.used.value === "" ? "" : Number(f.used.value), unitCost: Number(f.unitCost.value) || 0,
    billing: f.billing.value, renewal: f.renewal.value, autoRenew: f.autoRenew.checked,
    owner: f.owner.value.trim(), notes: f.notes.value.trim(),
  };
}

$("#dialog").addEventListener("close", () => {
  if ($("#dialog").returnValue !== "save") return;
  const item = readForm();
  if (editing === null) items.push(item); else items[editing] = item;
  save(); render();
});
$("#delete").addEventListener("click", () => {
  if (editing !== null) { items.splice(editing, 1); save(); render(); }
  $("#dialog").close("deleted");
});

// ---------- toolbar ----------
$("#add").addEventListener("click", () => openDialog());
$("#export").addEventListener("click", () => {
  const blob = new Blob([toCSV(items)], { type: "text/csv" });
  const a = el("a", { href: URL.createObjectURL(blob), download: `it-budget-${localDate(today)}.csv` });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});
$("#import").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const imported = parseCSV(await file.text()).filter((i) => i.vendor || i.product);
  if (imported.length) { items = imported; save(); render(); }
  e.target.value = "";
});
$("#reset").addEventListener("click", async () => {
  items = await loadDemo(); save(); render();
});
["#q", "#f-category", "#f-window"].forEach((s) => $(s).addEventListener("input", renderTable));
document.querySelectorAll("th[data-sort]").forEach((th) => th.addEventListener("click", () => {
  sort = { key: th.dataset.sort, dir: sort.key === th.dataset.sort ? -sort.dir : 1 };
  renderTable();
}));

// ---------- start ----------
$("#f-category").replaceChildren(el("option", { value: "" }, "All categories"), ...CATEGORIES.map((c) => el("option", { value: c }, c)));
$("#form").elements.category.replaceChildren(...CATEGORIES.map((c) => el("option", { value: c }, c)));
items = loadSaved() ?? await loadDemo();
render();
