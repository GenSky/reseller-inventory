/* Reseller Inventory Tracker — vanilla JS, no backend.
   Items live in localStorage; aging is computed from the acquired date. */
(function () {
  "use strict";

  var KEY = "rinv.items.v1";
  var $ = function (id) { return document.getElementById(id); };
  var state = { filter: "active" };

  /* ---- storage ---- */
  function getItems() {
    try { return JSON.parse(localStorage.getItem(KEY)) || []; }
    catch (e) { return []; }
  }
  function setItems(items) {
    try { localStorage.setItem(KEY, JSON.stringify(items)); } catch (e) {}
  }
  function newId() {
    // Unique-enough id without external deps.
    return "i" + Date.now().toString(36) + getItems().length;
  }

  /* ---- helpers ---- */
  function money(n) { return (n < 0 ? "-$" : "$") + Math.abs(n).toFixed(2); }
  function todayISO() {
    var d = new Date();
    return d.toISOString().slice(0, 10);
  }
  function daysBetween(fromISO, toISO) {
    var a = new Date(fromISO + "T00:00:00");
    var b = new Date((toISO || todayISO()) + "T00:00:00");
    return Math.max(0, Math.round((b - a) / 86400000));
  }
  function ageBucket(days) {
    if (days <= 30) return { key: "fresh", label: "0–30d" };
    if (days <= 90) return { key: "watch", label: "31–90d" };
    return { key: "dead", label: "90+ d" };
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* ---- summary ---- */
  function renderSummary() {
    var items = getItems();
    var active = items.filter(function (it) { return it.status !== "sold"; });
    var sold = items.filter(function (it) { return it.status === "sold"; });
    var capital = active.reduce(function (s, it) { return s + (it.cost || 0); }, 0);
    var potential = active.reduce(function (s, it) { return s + (it.list || 0); }, 0);
    var dead = active.filter(function (it) { return daysBetween(it.date) > 90; });
    var deadValue = dead.reduce(function (s, it) { return s + (it.cost || 0); }, 0);
    var realized = sold.reduce(function (s, it) { return s + ((it.soldPrice || 0) - (it.cost || 0)); }, 0);
    var sellThrough = items.length ? (sold.length / items.length) : 0;

    var cards = [
      { n: active.length, l: "Active items" },
      { n: money(capital), l: "Capital tied up" },
      { n: money(potential), l: "Potential revenue" },
      { n: dead.length + " · " + money(deadValue), l: "Dead stock (90+ d)", dead: true },
      { n: money(realized), l: "Realized profit" },
      { n: (sellThrough * 100).toFixed(0) + "%", l: "Sell-through" },
    ];
    $("summary").innerHTML = cards.map(function (c) {
      return "<div class='scard" + (c.dead ? " dead" : "") + "'><div class='n'>" +
        esc(c.n) + "</div><div class='l'>" + esc(c.l) + "</div></div>";
    }).join("");
  }

  /* ---- table ---- */
  function renderItems() {
    var items = getItems();
    var view = items.filter(function (it) {
      if (state.filter === "all") return true;
      if (state.filter === "sold") return it.status === "sold";
      return it.status !== "sold";
    });
    // Sort: active by oldest-first (dead stock surfaces); sold by most recent.
    view.sort(function (a, b) {
      if (a.status !== b.status) return a.status === "sold" ? 1 : -1;
      return (a.date || "").localeCompare(b.date || "");
    });

    $("itemsEmpty").classList.toggle("hidden", view.length > 0);
    $("itemsTable").classList.toggle("hidden", view.length === 0);

    $("itemsBody").innerHTML = view.map(function (it) {
      var sold = it.status === "sold";
      var days = daysBetween(it.date, sold ? it.soldDate : null);
      var bucket = ageBucket(days);
      var meta = [it.platform, sold ? ("sold " + money(it.soldPrice || 0)) : null]
        .filter(Boolean).join(" · ");
      return "<tr>" +
        "<td class='name'><b>" + esc(it.name) + "</b>" + (meta ? "<span class='meta'>" + esc(meta) + "</span>" : "") + "</td>" +
        "<td class='num'>" + money(it.cost || 0) + "</td>" +
        "<td class='num'>" + (it.list ? money(it.list) : "—") + "</td>" +
        "<td class='num'>" + days + "</td>" +
        "<td><span class='age-pill age-" + bucket.key + "'>" + bucket.label + "</span></td>" +
        "<td><span class='status-pill " + (sold ? "status-sold" : "") + "'>" + (sold ? "Sold" : "Active") + "</span></td>" +
        "<td><div class='row-actions'>" +
          (sold ? "" : "<button class='iconbtn sold' data-act='sold' data-id='" + it.id + "'>Sold</button>") +
          "<button class='iconbtn del' data-act='del' data-id='" + it.id + "' aria-label='Delete'>✕</button>" +
        "</div></td>" +
        "</tr>";
    }).join("");
  }

  function renderAll() { renderSummary(); renderItems(); }

  /* ---- actions ---- */
  function addItem(e) {
    e.preventDefault();
    var name = $("f_name").value.trim();
    var cost = parseFloat($("f_cost").value);
    var date = $("f_date").value || todayISO();
    if (!name || !isFinite(cost)) { toast("Name and cost are required"); return; }
    var items = getItems();
    items.push({
      id: newId(), name: name, cost: cost,
      list: parseFloat($("f_list").value) || 0,
      date: date, platform: $("f_platform").value.trim(),
      status: "active", soldPrice: 0, soldDate: "",
    });
    setItems(items);
    e.target.reset();
    $("f_date").value = todayISO();
    renderAll();
    $("f_name").focus();
    toast("Item added");
  }

  function markSold(id) {
    var items = getItems();
    var it = items.filter(function (x) { return x.id === id; })[0];
    if (!it) return;
    var def = it.list ? String(it.list) : "";
    var input = window.prompt("Sold price for \"" + it.name + "\":", def);
    if (input === null) return;
    var price = parseFloat(input);
    if (!isFinite(price)) { toast("Enter a valid price"); return; }
    it.status = "sold"; it.soldPrice = price; it.soldDate = todayISO();
    setItems(items); renderAll();
    toast("Marked sold (" + money(price - it.cost) + " profit)");
  }

  function deleteItem(id) {
    var items = getItems().filter(function (x) { return x.id !== id; });
    setItems(items); renderAll();
  }

  /* ---- CSV ---- */
  function exportCsv() {
    var items = getItems();
    if (!items.length) { toast("No items to export"); return; }
    var head = ["name", "cost", "list", "date", "platform", "status", "soldPrice", "soldDate"];
    var escc = function (v) {
      v = v == null ? "" : String(v);
      return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
    };
    var rows = items.map(function (it) {
      return head.map(function (h) { return escc(it[h]); }).join(",");
    });
    var csv = [head.join(",")].concat(rows).join("\r\n");
    var blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url; a.download = "reseller-inventory.csv";
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast("Exported " + items.length + " items");
  }

  // Minimal CSV parser (handles quoted fields with commas/quotes/newlines).
  function parseCsv(text) {
    var rows = [], row = [], field = "", i = 0, inQ = false, c;
    while (i < text.length) {
      c = text[i];
      if (inQ) {
        if (c === '"') {
          if (text[i + 1] === '"') { field += '"'; i++; } else { inQ = false; }
        } else { field += c; }
      } else {
        if (c === '"') inQ = true;
        else if (c === ",") { row.push(field); field = ""; }
        else if (c === "\n" || c === "\r") {
          if (c === "\r" && text[i + 1] === "\n") i++;
          row.push(field); field = "";
          if (row.length > 1 || row[0] !== "") rows.push(row);
          row = [];
        } else { field += c; }
      }
      i++;
    }
    if (field !== "" || row.length) { row.push(field); rows.push(row); }
    return rows;
  }

  function importCsv(file) {
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var rows = parseCsv(String(reader.result));
        if (!rows.length) { toast("Empty CSV"); return; }
        var head = rows[0].map(function (h) { return h.trim(); });
        var idx = {};
        head.forEach(function (h, n) { idx[h] = n; });
        if (idx.name == null || idx.cost == null) { toast("CSV needs at least name,cost columns"); return; }
        var items = getItems();
        var added = 0;
        rows.slice(1).forEach(function (r) {
          var name = (r[idx.name] || "").trim();
          if (!name) return;
          items.push({
            id: newId(), name: name,
            cost: parseFloat(r[idx.cost]) || 0,
            list: parseFloat(r[idx.list]) || 0,
            date: (r[idx.date] || todayISO()).trim(),
            platform: (r[idx.platform] || "").trim(),
            status: (r[idx.status] || "active").trim() === "sold" ? "sold" : "active",
            soldPrice: parseFloat(r[idx.soldPrice]) || 0,
            soldDate: (r[idx.soldDate] || "").trim(),
          });
          added++;
        });
        setItems(items); renderAll();
        toast("Imported " + added + " items");
      } catch (e) { toast("Could not parse CSV"); }
    };
    reader.readAsText(file);
  }

  var toastT;
  function toast(msg) {
    var t = $("toast");
    t.textContent = msg; t.classList.remove("hidden");
    clearTimeout(toastT);
    toastT = setTimeout(function () { t.classList.add("hidden"); }, 1900);
  }

  /* ---- init ---- */
  function init() {
    $("f_date").value = todayISO();
    $("addForm").addEventListener("submit", addItem);
    $("filterStatus").addEventListener("change", function (e) { state.filter = e.target.value; renderItems(); });
    $("exportBtn").addEventListener("click", exportCsv);
    $("importBtn").addEventListener("click", function () { $("importFile").click(); });
    $("importFile").addEventListener("change", function (e) {
      if (e.target.files && e.target.files[0]) importCsv(e.target.files[0]);
      e.target.value = "";
    });
    $("itemsBody").addEventListener("click", function (e) {
      var btn = e.target.closest("[data-act]");
      if (!btn) return;
      if (btn.dataset.act === "sold") markSold(btn.dataset.id);
      else if (btn.dataset.act === "del") deleteItem(btn.dataset.id);
    });
    renderAll();
  }

  window.RINV = { ageBucket: ageBucket, daysBetween: daysBetween, parseCsv: parseCsv };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
