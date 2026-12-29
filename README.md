# Talliq

**Invoicing made simple.**

Talliq is a lightweight, mobile-first invoice generator for freelancers, creatives, independent professionals, and small businesses. It is designed to create professional, brand-consistent invoices, preview them, and print or save them as PDF — entirely in the browser.

> **Project status:** Scopes 0 (project setup) and 1 (application shell and design system) are complete. The responsive app shell, navigation, dashboard empty state, design system, favicon, and subtle scroll-reveal motion are in place, with placeholder views for the invoice editor and business settings. Invoice features, local persistence, and PDF output are not implemented yet. Development proceeds one scope at a time according to the [PRD](./Talliq_PRD_and_Implementation_Plan.md).

## Product overview

Planned MVP capabilities (from the PRD):

- A local business profile with name, contact details, optional logo, default currency, payment instructions, and tax defaults.
- An invoice editor with metadata, client details, dynamic line items, discounts, tax, payment details, and notes.
- Correct subtotal, discount, tax, and grand total calculations.
- A live invoice preview that mirrors the current editor values.
- Local draft and invoice persistence in the browser.
- A dashboard for reopening, duplicating, deleting, and updating the status of saved invoices.
- Print / Save as PDF through the browser's print dialog.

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
│   └── style.css                           # design tokens, components, navigation, responsive layout
├── js/
│   ├── app.js                              # view state and navigation event delegation
│   └── motion.js                           # scroll-triggered reveal motion for dashboard sections
└── assets/
    └── favicon.svg                         # site icon
```

Planned files, added only when their scope gives them real content:

```text
talliq/
├── css/
│   └── print.css                           # print-only invoice styling (Scope 4)
└── js/
    ├── data.js                             # defaults, currencies, statuses (Scope 2)
    ├── storage.js                          # versioned localStorage access and recovery (Scope 2)
    ├── calculations.js                     # pure monetary calculations (Scope 3)
    ├── invoice.js                          # invoice creation and management (Scope 3/5)
    ├── preview.js                          # invoice preview and print preparation (Scope 4)
    └── utils.js                            # formatting, IDs, dates, escaping (Scope 2+)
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

- Talliq is local-first. Business settings, invoices, and preferences are stored only in this browser on this device using `localStorage` under a single versioned key.
- There is no account, server, cloud backup, or synchronization.
- Clearing browser data, using another browser or device, or using some private browsing modes may remove or isolate saved information.
- Invoice numbers are unique only among the invoices saved in that browser, not globally.
- Print / Save as PDF uses the browser's print dialog and varies by browser and device. Talliq does not upload invoice data anywhere.
- Tax rates and invoice content are the user's responsibility; Talliq does not determine legally correct tax treatment.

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
