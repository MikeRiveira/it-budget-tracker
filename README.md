# IT Budget Tracker

[![Tests](https://github.com/MikeRiveira/it-budget-tracker/actions/workflows/test.yml/badge.svg)](https://github.com/MikeRiveira/it-budget-tracker/actions/workflows/test.yml)
![License](https://img.shields.io/badge/license-MIT-green)

**One page for the money side of IT:** every subscription and contract, what it costs per year, which renewals are coming up, and how much you're paying for seats nobody uses. Built for a multi-store group, so you can see spend by category and by store.

**[Open the live demo](https://mikeriveira.github.io/it-budget-tracker/)**

![IT Budget Tracker](docs/screenshot.png)

> I built this from how I track renewals and licenses as IT Manager for a dealership group. The demo uses a fictional company, **Demo Auto Group**, and the prices are illustrative.

---

## What it shows

- **Per year and per month:** total IT run rate, with monthly and yearly billing normalized.
- **Renewals coming up:** anything due in the next 90 days, with overdue renewals in red and "manual renewal" items called out, so nothing lapses and nothing auto-renews without a review.
- **Unused seats:** seats you pay for but haven't assigned, and what they cost per year. This is usually the quickest saving in a budget review.
- **Spend by category and by store:** Microsoft 365, security, dealer software, network, phones and internet, backup and more.
- **A sortable, searchable list** of every item, with filters for category, renewal window and unused seats.

## Using it with your own numbers

1. Open the [live demo](https://mikeriveira.github.io/it-budget-tracker/) (or `index.html` from a local web server).
2. Click **Edit** on any row, or **Add item**. Changes save in your browser automatically.
3. **Export CSV** to keep a copy or open it in Excel. **Import CSV** loads a list back in (same columns as the export).
4. **Reset demo** restores the sample data.

Your data never leaves your browser: there's no server, account or tracking. Because it lives in browser storage, export a CSV regularly; clearing site data or using a private window starts fresh.

The CSV columns are `vendor, product, category, store, seats, used, unitCost, billing, renewal, autoRenew, owner, notes`. `billing` is `monthly` or `annual`, `renewal` is `YYYY-MM-DD`, and a blank `used` means every seat is in use.

## How it's built

- Plain HTML, CSS and JavaScript modules. No framework, no build step, nothing to install.
- All math lives in [`calc.js`](calc.js), which the page and the tests share.
- Exported CSVs neutralize cells starting with `=`, `+`, `-` or `@`, so a shared file can't run a spreadsheet formula when it's opened.
- Light and dark themes follow your system setting, and the layout works on a phone.

## Tests

```bash
npm test
```

Seven test groups cover cost and unused-seat math, renewal windows, the summary, money formatting and the CSV round trip (including quotes, commas and formula injection). They use Node's built-in test runner, so there are no dependencies.

## Related projects

- [IT Admin Tools for Microsoft 365](https://github.com/MikeRiveira/it-admin-scripts): find unused Microsoft 365 licenses with `Get-LicenseReport`
- [Endpoint Compliance Report](https://github.com/MikeRiveira/endpoint-compliance-report): spot stale RMM agents that still use a license
- [Dealership IT Dashboard](https://github.com/MikeRiveira/dealership-it-dashboard): the operations side of the same picture

## License

[MIT](LICENSE)
