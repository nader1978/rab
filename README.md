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
RAB is published **inside the ORBIT / NFPC site** at **https://orbit.alnajjar.in/rab/**
(folder `rab/` of the `nader1978/orbit` repository). RAB has its own app registration ("Rab", tenant nalnajjar) and its own SharePoint site; the IDs go in
`js/00-config.js` so every user gets them.

One-time steps:
1. Azure → App registrations → the **Rab** app → **Authentication** →
   **Single-page application** → add `https://orbit.alnajjar.in/rab/` **and**
   `https://orbit.alnajjar.in/rab/index.html` → Save. (Not under *Web* — that gives AADSTS9002326.)
2. Open https://orbit.alnajjar.in/rab/ → sign in with Microsoft → **Settings** → check the IDs are filled.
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

## ORBIT 741 layout & behaviour (js/10-orbit-compat.js, js/11-orbit-shell.js)
Brought over from NFPC ORBIT build 741: ☰ Tools menu, ❓ Help on every page, 🎨 Look menu (colour theme,
page brightness Bright/Soft/Dim/Dark/Darker, side-panel look 0–12, item style A–E), ▦ Columns on every list
(show/hide, drag to re-arrange, drag to resize), searchable drop-downs, ▾ Hide / ▸ Show on every section,
pop-up windows with ⎯ ▢ ✕ and drag-to-move, ☰ Actions ▾ on crowded toolbars, chart motion, sign-in lockout
(5 wrong passwords) and idle sign-out (60 min), animated sign-in background, clock + version in the side panel,
and a new-version check (raise `RAB_BUILD` in js/10-orbit-compat.js and `build` in version.json together).

## ✦ RAB AI — ask in Arabic or English (js/12-ai-assistant.js)
Top-bar **✦ AI** (or Ctrl+J) opens the assistant: questions, reports and analysis on sales, profit, receivables,
expenses, suppliers, services, inquiries and staff document expiry — answered in the language of the question.
The AI (Google Gemini) only plans the query; RAB computes every number from its own data, then the AI writes the
answer. Each answer has tables + charts and ⬇ Excel · 🖨 Print / PDF · ⧉ Copy. Users only get data from pages they may open.
Set up once: Settings → ✦ RAB AI → Gemini API key (aistudio.google.com → Get API key) → Save for all users → Test.
Restrict the key in Google Cloud to `https://orbit.alnajjar.in/*` and the Generative Language API, and set a budget.

## Old Access data → SharePoint
Settings → 📥 Move your Access data → Import Excel / CSV files. One file/sheet per Access table, named like the table
(e.g. OutSources_Manpower_tbl). Import the header tables (OutSources_Manpower_tbl, OfficeIncomingVMInquiry) before
their line tables; the record numbers that link them are kept.

## 🔐 Connection file (.orbitcfg) — same as NFPC ORBIT
RAB keeps its own connection (slot `rab_sp_secure_v1`), separate from NFPC ORBIT on the same address.
Make the file with ORBIT's `orbit_connection_maker.html` (Tenant ID, Client ID, site of the **Rab** app) and give
users the file + password. First start shows "Connect to your workspace"; admins can re-import in Settings →
🔐 Import connection file. Files made for app "ORBIT" or "RAB" are both accepted.

## 🧾 E-Invoicing — UAE PINT AE (from NFPC ORBIT ERP)
js/14-einv-core.js is ORBIT's erp/js/79g0-einv-core.js unchanged (rules, VAT maths, UBL 2.1 XML); js/15-einvoice.js holds
RAB's screens. Same SharePoint lists as ORBIT: EInv_Company, EInv_Customers, EInv_Products, EInv_Documents (+ RabTransId,
RabTransNr), EInv_Counters — build them in Settings → SharePoint lists. Same ASP gateway API as ORBIT
(POST /v1/submit · GET /v1/status/{ref} · GET /v1/inbox), or Test mode (mock ASP).
Flow: E-Invoice Settings (seller, VAT treatment, SAC codes) → 🧾 E-Invoice on a saved service invoice → fix what is listed
→ 📤 Send to ASP → Sent → Validated → Delivered → Reported. Credit notes from a delivered / reported invoice.

## 📑 Report Center & Report Viewer (js/16-report-center.js)
Reports page: catalog (search, ★ favourites, recent) → parameters (drop-downs, period buttons, remembered) → ▶ Run →
report shown in the page with 🖨 Print · ⬇ PDF · ⬇ Excel · 📧 E-mail · 🟢 WhatsApp · 📤 Share · ⧉ Copy.
12 reports: Invoice/Quotation, Payment/Receipt Voucher, Statement of Account, Customer Outstanding (aged), Ledger by contact,
Profit & Loss, Sales by customer, Sales by service, Purchases & expenses by supplier, Transactions register, Customer list,
Services price list. Every printDoc() in RAB (Invoice / Voucher / SOA buttons, AI reports) opens the same viewer.
PDF: html2pdf.js 0.10.2 from jsdelivr, loaded on first use. E-mail: Microsoft Graph /me/sendMail — add the delegated
permission **Mail.Send** to the Rab app registration and grant admin consent; without it (or in demo) the mail app opens.

## Arabic layout (عربي) — build 13
- Switch with the **ع / EN** button on the top bar, or **العربية / English** on the sign-in screen. The choice is kept per browser (`rabsys_lang`) and the page reloads.
- Arabic: the page runs right-to-left (side panel on the right), with the mirrored stylesheet `css/app.rtl.css` (made from `css/app.css` with rtlcss — re-generate it after changing `app.css`).
- Texts are translated by `js/17-arabic.js` (dictionary of about 1,100 phrases). Your data is never changed: typed values, drop-down values that are saved, AI answers and documents stay as they are.
- Printed documents (invoice, voucher, statement) and report pages stay in English.

## Build 14 — Company Info
- Company data is locked. Only an administrator sees **✏️ Edit company data**; then **💾 Save** or **✖ Cancel**. Other users see it read-only.
- Save is blocked while a save is running (no double saves).
- "eTag mismatch" (SharePoint still writing the previous change) is retried automatically.
- A value whose SharePoint column has another type (Person, Lookup, calculated, a number column getting text — e.g. UpdatedBy made as a Person column by the import) is left out, so the rest of the record saves.

## Languages — build 17
- 🌐 menu on the top bar and on the sign-in screen: English, العربية, اردو, हिन्दी, മലയാളം, Filipino. Kept per browser.
- Arabic and Urdu run right-to-left (css/app.rtl.css). Hindi, Malayalam and Filipino keep the normal layout.
- Engine: js/17-languages.js (replaces js/17-arabic.js). Dictionaries: js/lang/ar.js, ur.js, hi.js, ml.js, tl.js — only the chosen one is loaded.
- To add a phrase: add the English text and its translation to each js/lang file.

## E-mail & WhatsApp — build 18 (same as NFPC ORBIT 878)
- Settings → 📧 E-mail & 🟢 WhatsApp.
- E-mail (admin, all users, RAB_SystemSettings "Mail_RAB"): Microsoft 365 (Graph sendMail, needs Mail.Send) · Power Automate flow (HTTP POST URL; JSON {to, cc, subject, bodyHtml, sender, attachments}) · Mail app only. Default Cc, signature, test e-mail. Every e-mail window also has 📨 Outlook draft (.eml) and ✉ Open in mail app.
- WhatsApp (each user, kept on this device): WhatsApp Business Cloud API (Phone number ID + token + optional template for the 24-hour rule) or own HTTPS gateway (JSON {from, to, message, fileName, mimeType, fileBase64}). 🚀 Send now sends the PDF; 💬 Open chat = wa.me + PDF downloaded. Default country code 971; numbers remembered.
- Used by: invoice / voucher 📧 E-mail and 🟢 WhatsApp, the document viewer, the Report Center and inquiries. Code: js/18-messaging.js.

- Build 19: the e-mail, WhatsApp and "My WhatsApp number" windows are floating windows — drag by the header, resize from any edge or corner, – minimise (tab at the bottom right), ▢ maximise / restore (or double-click the header), ✕ close / Esc. Size and place are remembered.

## Inbox & Sent box — build 21 (like NFPC ORBIT)
- Side panel → Messages → 📥 Inbox / 📤 Sent box. Tabs All / WhatsApp / E-mail, search, period (today / 7 / 30 days), mailbox (my mailbox or a company shared mailbox from Company Info), mark all read, unread count on the side panel, auto refresh every minute.
- Double-click a message to open it in its own window (move, resize, – ▢ ✕). Reply by WhatsApp (from the user's registered number) or by e-mail; Forward; Open in Outlook; ✉ New e-mail (with files) and 💬 New WhatsApp.
- WhatsApp incoming: Power Automate flow → SharePoint list WA_Inbox (new in Settings → SharePoint lists; ⚙ Actions → 📘 Receiving setup explains the flow and Meta webhook).
- E-mail: Microsoft Graph Mail.Read / Mail.Send (+ .Shared for shared mailboxes) in the Rab app registration.
- Code: js/19-inbox.js (pages), js/18-messaging.js (sending, windows, WhatsApp sent log).

- Build 22: the e-mail window has the ORBIT layout — From card, To / Cc recipient chips (names from RAB are found; red chip = no address), + Cc, big subject line, message, drop zone with the 3 MB bar, file chips (the invoice PDF / Excel can be switched on or off), Send · Cancel · Outlook draft · Mail app, Ctrl + Enter to send.

## Accounting & financial statements — build 23
- Side panel → Accounting → 📚 Chart of Accounts (balances, ⚙ Finance settings, ＋ own accounts) and 📝 Journal Entries (capital, drawings, assets, depreciation, loans, opening balances, fee-wallet top-ups — debits must equal credits).
- Report Center → Accounting: Trial Balance · Balance Sheet (with the previous year-end) · Income Statement (with the previous period) · Cash Flow Statement (indirect, agreed to cash and bank) · Statement of Changes in Equity · General Ledger · Journal (Day Book); and Supplier Outstanding (aged payables).
- The books are built from the RAB records every time (nothing to post): invoices → receivables / service charges / government fees recharged (+ cost of sales from the fee wallet), purchases & direct payments → expense by item category (or fee wallet / fixed assets) / payables, receipts & payments → cash (method Cash) or the bank. Each statement prints these rules and a ✔ check line.
- New SharePoint lists (Settings → SharePoint lists → 🛠 Build): RAB_GL_Accounts, RAB_Journal. Settings saved in RAB_SystemSettings "Finance_RAB". Code: js/20-accounting.js.
