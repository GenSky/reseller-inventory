# Reseller Inventory Tracker

A free, private, local-first tracker for reselling inventory. See what's in
stock, what's **aging into dead stock**, how much cash is tied up, and your
realized profit and sell-through rate. No backend, no account, no tracking.

> The second tool from the [AI Opportunity Hunter](../ai-opportunity-hunter)
> pipeline (idea: `reseller-inventory`). Pairs with the
> [Reseller Net Profit Calculator](../reseller-profit-calc).

## Features
- Add items (name, cost, list price, date acquired, platform).
- **Aging buckets** computed from the acquired date: 0–30d (fresh), 31–90d
  (watch), **90+d (dead stock)** — oldest active items surface first.
- Summary cards: active count, **capital tied up**, potential revenue, dead-stock
  count + value, **realized profit**, and **sell-through rate**.
- Mark items **sold** (records sold price, profit, and freezes the age).
- **CSV import & export** (back up or move your data).
- Mobile-first, light/dark aware, works offline and on GitHub Pages.

## Run locally
Open `index.html`, or serve it:
```bash
python -m http.server 5051   # then visit http://localhost:5051
```

## CSV format
Columns: `name,cost,list,date,platform,status,soldPrice,soldDate`
(`name` and `cost` are required on import; `date` is `YYYY-MM-DD`).

Pure helpers are exposed as `window.RINV` (`ageBucket`, `daysBetween`,
`parseCsv`) for quick testing.

## Deploy to GitHub Pages
Push this folder to a public repo, then Settings → Pages → deploy from `main`/root.

## Privacy
All data is stored only in your browser's localStorage. Export to CSV to back it
up. No data ever leaves your device.

## License
MIT.
