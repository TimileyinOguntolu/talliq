# Talliq

**Invoicing made simple.**

Talliq is a lightweight, mobile-first invoice generator for freelancers, creatives, independent professionals, and small businesses. It is designed to create professional, brand-consistent invoices, preview them, and print or save them as PDF — entirely in the browser.

> **Project status:** Scopes 0–6 are implemented and awaiting owner review. Business settings, optional logo upload, draft saving and restoration, dynamic line items, discounts, tax, totals, local storage recovery, invoice preview, Print / Save PDF, and dashboard invoice management all work in the browser. Scope 6 quality assurance and release preparation are complete; the GitHub/Vercel connection and live deployment remain owner steps because no remote URL or credentials have been supplied. Development proceeds according to the [PRD](./Talliq_PRD_and_Implementation_Plan.md).

## Product overview

MVP capabilities (from the PRD):

- Implemented: a local business profile with name, contact details, optional compressed logo, default currency, payment instructions, and tax defaults.
- Implemented: an invoice editor with metadata, client details, dynamic line items, discounts, tax, payment details, and notes.
- Implemented: subtotal, discount, tax, and grand total calculations in integer minor units with a documented calculation order.
- Implemented: local draft saving, debounced autosave, refresh restoration, and per-invoice business-detail snapshots.
- Implemented: an invoice preview that mirrors current editor values, shows incomplete-draft guidance, and supports Print / Save as PDF through the browser's print dialog with dedicated A4 print styling.
- Implemented: a dashboard listing saved invoices with search, status filtering, counts, per-currency outstanding/paid totals, manual status changes, reopening, duplication with a fresh ID and invoice number, and confirmed deletion.
- Implemented: safe rendering of all user-entered content, inline validation and warnings (including capped fixed discounts and due dates before the issue date), recovery messaging for malformed, newer-version, unavailable, or full local storage, keyboard-accessible controls, a focus-managed delete dialog, and reduced-motion support.

Non-goals for the MVP include user accounts, cloud sync, payment collection, email/WhatsApp sending, bookkeeping, multi-user collaboration, server-side PDF generation, and paid services.

## Tech stack

- HTML5, CSS3, and vanilla JavaScript (ES modules)
- Browser `localStorage` for local persistence
- Browser `window.print()` with dedicated print CSS for PDF output
- Static hosting on Vercel

There are no frameworks, no project dependencies, no build step, and no external fonts, APIs, or tracking. See [`AGENTS.md`](./AGENTS.md) for the full set of engineering constraints and design tokens.

## Project structure

Current files:

```text
talliq/
├── AGENTS.md                               # development rules and architectural constraints
├── README.md                               # this file
├── Talliq_PRD_and_Implementation_Plan.md   # product requirements and implementation plan
├── index.html                              # semantic application shell and module entry
├── .gitignore
├── css/
│   ├── style.css                           # design tokens, components, editor/settings/dashboard/preview layout, responsive layout
│   └── print.css                           # print-only A4 invoice styling
├── js/
│   ├── app.js                              # view state, settings/editor/dashboard/preview orchestration, autosave, event handling
│   ├── motion.js                           # scroll-triggered reveal motion for dashboard sections
│   ├── utils.js                            # formatting, IDs, dates, validation helpers
│   ├── data.js                             # defaults, currencies, statuses, schema normalization
│   ├── storage.js                          # versioned localStorage access, validation, recovery
│   ├── calculations.js                     # pure minor-unit line, discount, tax and total calculations
│   ├── invoice.js                          # invoice creation, numbering, validation, snapshots, duplication, filtering and summary helpers
│   └── preview.js                          # invoice preview rendering and print preparation
└── assets/
    └── favicon.svg                         # site icon
```

## Local development

No installation or build step is required.

### Option 1: local static server (recommended)

From the repository root:

```bash
python3 -m http.server 8080
```

Open <http://localhost:8080>. On a machine without Python, any static file server works, for example:

```bash
npx serve .
```

`npx serve` downloads a temporary preview server on demand; it is not a project dependency and nothing is added to the repository.

### Option 2: open the file directly

You can open `index.html` in a browser, but browsers restrict ES module loading from `file://` URLs, so JavaScript-based navigation may not run. Use a local HTTP server (Option 1) for the full experience.

### Checks

There is no test framework, linter, or build script. Verification is done with `node --check` for JavaScript syntax, small throwaway Node or browser-console checks for pure logic, and manual testing in a browser at mobile and desktop widths. See `AGENTS.md` for the rules on reporting checks.

## Local data and privacy

- Talliq is local-first. Business settings, invoices, and preferences are stored only in this browser on this device using `localStorage` under a single versioned key (`talliq.data.v1`, `schemaVersion: 1`).
- There is no account, server, cloud backup, or synchronization.
- Clearing browser data, using another browser or device, or using some private browsing modes may remove or isolate saved information.
- Malformed or newer-version stored data is left untouched while the app runs in a recoverable fallback state; it is only replaced when you explicitly save settings or a draft. Unavailable or full storage shows an error while keeping work in the current session where possible.
- Saved invoices keep a snapshot of the business details used when they were saved, so later settings edits do not rewrite older invoices.
- Invoice numbers are unique only among the invoices saved in that browser, not globally.
- Print / Save as PDF uses the browser's print dialog and varies by browser and device. Talliq does not upload invoice data anywhere.
- Tax rates and invoice content are the user's responsibility. Tax is calculated on the subtotal after discount; Talliq does not determine legally correct tax treatment.

## Known limitations

- Data is local to one browser on one device. There is no account, cloud backup, sync, or JSON export/import; clearing browser storage or switching devices can remove or isolate invoices.
- Print / Save PDF relies on `window.print()` and the browser/device print dialog. Talliq does not generate a downloadable PDF file directly, and browser print engines may paginate or rasterize content slightly differently. The print layout is designed for A4 paper.
- Statuses are manual; Talliq does not verify payment or connect to payment providers.
- Invoice numbers are unique only among locally saved invoices, and sequence continuity depends on this browser's local data.
- Logos are limited to local PNG, JPEG, WebP, or GIF uploads up to 1 MB; remote image URLs are rejected. Compression happens in the browser and depends on canvas support.
- A single tax rate and one invoice-level discount are supported. There is no per-line tax, currency conversion, customer directory, multiple business profiles, or recurring invoicing.
- The interface is English-only and supports NGN, USD, EUR, GBP, GHS, KES, and ZAR without exchange-rate conversion.
- GitHub and Vercel are not connected or deployed yet; the deployment steps below must be completed and verified by the owner.

## Deployment: GitHub → Vercel

Talliq is configured to deploy as a static site with no build step. **GitHub and Vercel are not connected yet**; the owner must complete the steps below. Do not treat deployment as configured until it has been verified.

### 1. Create the GitHub repository

The intended repository name is `talliq`. Create an empty repository on GitHub (no template, no generated README/license) when the owner is ready, then connect and push the local repository:

```bash
git remote add origin <repository-url>
git push -u origin main
```

Only add or push to a remote after the owner supplies and approves the URL and credentials.

### 2. Import the repository into Vercel

1. Sign in to Vercel and choose **Add New → Project**.
2. Import the `talliq` GitHub repository (authorize the Vercel GitHub app if prompted).
3. Use these settings:
   - **Framework Preset:** Other (or the equivalent current option)
   - **Root Directory:** `./` (repository root)
   - **Build Command:** leave empty
   - **Output Directory:** leave empty
   - **Install Command:** leave empty
   - **Environment Variables:** none
4. Click **Deploy**.

No `vercel.json` is required while the application is plain static files at the repository root. Do not introduce a build step unless a documented requirement demands it.

### 3. Verify and continue developing

- Confirm the production URL serves `index.html`.
- Pushes to the production branch (`main`) trigger production deployments; other branches and pull requests receive preview deployments (subject to Vercel's current plan limits and terms).
- Keep secrets out of the repository. The MVP requires no secret keys or server-side environment variables.

## Development workflow

1. Read the [PRD](./Talliq_PRD_and_Implementation_Plan.md) and [`AGENTS.md`](./AGENTS.md) before making changes.
2. Implement one scope at a time: Scope 0 setup, Scope 1 shell and design system, Scope 2 business profile and persistence, Scope 3 editor and calculations, Scope 4 preview and print/PDF, Scope 5 dashboard and management, Scope 6 QA and release.
3. Stop at the end of each scope for review, with a report of files changed, behavior implemented, checks actually performed, and known limitations.
