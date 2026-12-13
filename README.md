# RAB Sales & Expenses System

HTML / SharePoint version of `Sales_Expenses_App.accdb`, laid out like NFPC SC Mngt Support System, with the RAB logo and its green · charcoal · gold colour theme (default; other themes in Settings → Personal Settings).
Every Access table is a SharePoint list; every Access form is a page.

## Files
| File | What it is |
|---|---|
| `index.html` | The page (login, side panel, top bar) |
| `css/app.css` | All styles — base + SC Mngt theme layer + RAB logo theme (green · charcoal · gold) |
| `js/00-config.js` | **Edit this** — Tenant ID, Client ID, Site URL, system name/logo for every user, logo file names |
| `js/01-core.js` | Helpers + the SharePoint list schema (tables & columns) |
| `js/02-data.js` | Microsoft sign-in, Microsoft Graph, SharePoint lists, demo data store, users & roles |
| `js/03-ui.js` | Form engine, grids, Excel import/export, charts |
| `js/04-logic.js` | Business rules (totals, numbering, payments, P&L posting) + demo data |
| `js/05-pages-transactions.js` | Dashboard, Invoices/Purchases/Payment page |
| `js/06-pages-lists.js` | Transactions list, Payment Window, P&L, overviews |
| `js/07-pages-inquiries.js` | Incoming inquiry, inquiry list, alarms |
| `js/08-reports.js` | Printable reports (invoice, voucher, SOA, aged, P&L, ledger) |
| `js/09-admin-boot.js` | Employees, users, company, banks, masters, settings, switchboard, start-up |
| `img/` | RAB logo: `rab-icon.png` (side panel / top bar), `rab-logo.png` (sign-in page, switchboard), `favicon.png` — replace the files to change the logo |
| `.nojekyll` | Tells GitHub Pages to serve the files as they are |

Keep the folder structure as it is — `index.html` loads `css/` and `js/` by relative path, and the
scripts must load in the order listed in `index.html`.

## Live address — connected to SharePoint the same way as NFPC
RAB is published **inside the ORBIT / NFPC site** at **https://orbit.alnajjar.net/rab/**
(folder `rab/` of the `nader1978/orbit` repository). Because it is on the same web address as
NFPC, it automatically uses NFPC's saved Tenant ID, Client ID, SharePoint site and Microsoft sign-in
(same storage keys) — nothing to type again.

One-time steps:
1. Azure → App registrations → the **same app NFPC uses** → **Authentication** →
   **Single-page application** → add `https://orbit.alnajjar.net/rab/` **and**
   `https://orbit.alnajjar.net/rab/index.html` → Save. (Not under *Web* — that gives AADSTS9002326.)
2. Open https://orbit.alnajjar.net/rab/ → sign in with Microsoft → **Settings** → check the IDs are filled.
3. First time only: build the SharePoint lists (Settings → **SharePoint lists**), then import the Access tables.

## Building the SharePoint lists (13 lists)
Settings → SharePoint lists gives you every option:
- **🛠 Build** (per list), **Build selected** (tick boxes) or **Create / repair all lists** — the app creates
  missing lists/columns itself (needs the *Sites.Manage.All* permission on the app registration).
- **📋 Columns** — shows each list's columns: internal name, display name, type, choices — to build it by hand.
- **⬇ List spec (Excel)** — the same for all lists, one sheet each, to build them yourself in SharePoint.
- **⬇ PowerShell script** — a PnP.PowerShell script that builds every list and column (safe to re-run).
- **🔍 Check lists** — confirms each list is *ready* or shows what is missing.
Build by hand? Type the **internal name** as the column name first, then rename the display name.

RAB's lists that would clash with NFPC's have a `RAB_` prefix (`RAB_Customers`, `RAB_Employees`,
`RAB_Products`, `RAB_SystemSettings`), so RAB data never mixes with NFPC data in the shared site.
To keep RAB in its **own** SharePoint site instead, enter it in Settings → *RAB site URL*.

## Run locally
Microsoft sign-in does not work from a double-clicked file. Run a small web server in this folder:
`python -m http.server 8080` → open `http://localhost:8080/` (add `http://localhost:8080/` as a
Single-page application redirect URI). Opened as a plain file, the page works with demo data only.

## Demo sign-in
Demo mode (no SharePoint): `admin` / `admin`, `mohammad` / `1234` (User), `sara` / `1234` (Accounts).
