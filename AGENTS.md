# AGENTS.md

Development rules and architectural constraints for everyone (human or AI) working on Talliq.

The primary product specification is [`Talliq_PRD_and_Implementation_Plan.md`](./Talliq_PRD_and_Implementation_Plan.md). Read it in full before making changes. This file summarizes the engineering rules derived from it; if the two ever conflict, the PRD wins for product requirements, and the conflict must be raised before changing behavior. Never overwrite or rename the PRD to resolve a conflict.

## Current state

- Scope 0 (repository inspection and project setup) is complete.
- Scope 1 (application shell and design system) is complete: responsive shell, primary navigation, dashboard empty state, design tokens, reusable components, favicon, and subtle scroll-reveal motion on the dashboard.
- Scopes 2 and 3 are implemented together as one milestone and are awaiting owner review: business settings with optional compressed logo, versioned `localStorage` persistence and recovery, invoice editor, client details, dynamic line items, pure calculations, discount/tax, payment notes, inline validation, debounced autosave and explicit draft saving, and business-detail snapshots.
- Scopes 4 and 5 are implemented together as one milestone and are awaiting owner review: invoice preview reflecting current editor values, browser-native Print / Save PDF with A4 print-only styling and export-readiness guidance, dashboard invoice listing, search and status filtering, per-currency summary figures, manual status changes, reopening, duplicating with fresh identity/number, and confirmed deletion.
- Scope 6 (quality assurance and release preparation) is complete and approved: full PRD review, calculation and edge-case checks, local persistence and recovery checks, end-to-end browser checks at mobile and desktop widths, keyboard and accessibility scans, long-invoice A4 print verification, dead-code cleanup, and final README documentation.
- GitHub and Vercel are connected: `main` is pushed to <https://github.com/TimileyinOguntolu/talliq>, and the Vercel project `talliq-mgyv` deploys it to <https://talliq-mgyv.vercel.app> with pushes to `main` triggering production deployments.
- Existing files: `index.html`, `css/style.css`, `css/print.css`, `js/app.js`, `js/motion.js`, `js/utils.js`, `js/data.js`, `js/storage.js`, `js/calculations.js`, `js/invoice.js`, `js/preview.js`, `assets/favicon.svg`, `README.md`, `AGENTS.md`, `.gitignore`, and the PRD.
- Update this section when a scope is completed.

## Non-negotiable constraints

- Talliq is a static, dependency-free web application: HTML5, CSS3, vanilla JavaScript (ES modules), browser `localStorage`, and browser `window.print()`.
- No frameworks (React, Vue, Angular, etc.), no backend or serverless functions, no database, no authentication, no paid APIs, no external PDF services, no UI/component libraries.
- No project dependencies, no `package.json` with dependencies, no build step, no bundler, no transpiler, no CSS preprocessor. Add tooling only if a documented requirement makes it unavoidable.
- No external fonts (use a system font stack), no CDN scripts or styles, no analytics, no third-party tracking, no third-party scripts at all.
- No router library. Views are switched in one page through a simple `appState.currentView`.
- Never load user-supplied remote image URLs automatically. Logos come only from local file uploads.
- Hosting is Vercel as a plain static site built from the repository root. The GitHub repository is `TimileyinOguntolu/talliq` and the production site is <https://talliq-mgyv.vercel.app>.
- Talliq is local-first: data lives only in the current browser/device. Do not imply cloud sync, backups, accounts, or server processing.

## Scope discipline

Work in the PRD scope order, one scope at a time, and stop at the end of each scope for owner review:

0. Repository inspection and project setup (complete)
1. Application shell and design system (complete: semantic shell, navigation, visual foundation, empty dashboard, favicon)
2. Business profile and local persistence (implemented with Scope 3; awaiting owner review)
3. Invoice editor and calculations (implemented with Scope 2; awaiting owner review)
4. Invoice preview and print/PDF (implemented with Scope 5; awaiting owner review)
5. Dashboard and invoice management (implemented with Scope 4; awaiting owner review)
6. Quality assurance and release (complete and approved; GitHub and Vercel connected and production verified)

Rules:

- Do not begin a later scope or implement features from it early.
- Do not implement P1 or P2 features ahead of the P0 workflow. P2 items are not part of this MVP at all.
- Do not invent features beyond the approved scope. If a requirement is ambiguous, explain the issue and propose the smallest reasonable solution before expanding scope.
- Preserve existing IDs, classes, function names, and conventions unless a change is necessary, and explain any such change.
- Make focused changes and never rewrite unrelated files. The PRD is read-only for implementation agents.
- Incomplete features must not be presented as functional. No dead buttons or fake controls.
- At the end of each scope, stop and report: files created/modified/deleted, functions and components added/changed, behavior implemented, checks actually performed and their results, manual tests for the owner, known limitations or follow-up decisions, and confirmation that no unrelated files changed.

## File structure and responsibilities

```text
talliq/
├── index.html                              # semantic application shell and module entry
├── README.md                               # overview, local development, deployment
├── AGENTS.md                               # this file
├── Talliq_PRD_and_Implementation_Plan.md   # product source of truth (preserve)
├── css/
│   ├── style.css                           # design tokens, layout, components, responsive behavior, focus states
│   └── print.css                           # print-only invoice document styling (Scope 4)
├── js/
│   ├── app.js                              # initialization, view state, event delegation, orchestration
│   ├── motion.js                           # IntersectionObserver-based reveal motion for dashboard sections
│   ├── data.js                             # default state, supported currencies, statuses, data defaults (Scope 2)
│   ├── storage.js                          # versioned localStorage read/write, validation, recovery (Scope 2)
│   ├── calculations.js                     # pure line-item, discount, tax, and total calculations (Scope 3)
│   ├── invoice.js                          # create, validate, number and snapshot invoices (Scope 3; management in Scope 5)
│   ├── preview.js                          # invoice preview rendering and print preparation (Scope 4)
│   └── utils.js                            # formatting, IDs, dates, email/number validation, small helpers (Scope 2+)
└── assets/
    └── favicon.svg                         # site icon
```

Modules may be combined only when a clear reason exists and separation of responsibilities is preserved. Keep the file count lean.

Architectural boundaries:

- `js/calculations.js` must be pure: no DOM, no storage, no global state, no side effects. All monetary formulas live here and nowhere else.
- `js/storage.js` owns persistence and must not render UI. All `localStorage` access goes through guarded helpers here, not through direct calls scattered across other modules.
- `js/data.js` owns defaults, constants, and schema shape. It must not depend on UI code.
- `js/app.js` handles DOM orchestration and event delegation. Rendering must not depend on calculation or storage internals.
- `js/motion.js` owns the `.reveal` scroll motion, observes only the active view, and must keep content visible when JavaScript, IntersectionObserver, or motion is unavailable. It must not depend on storage or calculation code.
- `js/preview.js` only renders the invoice document and prepares it for printing; it must not expose editor controls.
- `js/utils.js` holds small generic helpers with no app-level dependencies.
- Use explicit relative ES module imports with `.js` extensions and named exports. Avoid circular imports.

## Data and persistence rules

- Use one versioned local data structure stored under the single key `talliq.data.v1` (renamed from the PRD's illustrative `brandInvoice.data.v1` example to keep the Talliq identity consistent). Include `schemaVersion: 1`.
- Follow the PRD data model: `businessProfile`, `invoices[]`, and `preferences.nextInvoiceSequence`. The PRD shape is a guide, not a reason to overengineer.
- Defaults: currency `NGN`, tax label `VAT`, tax rate `0`, invoice status `Draft`.
- Generate IDs with `crypto.randomUUID()` where supported, with a safe fallback. Do not claim invoice numbers or IDs are globally unique; invoice numbers are unique only among locally saved records.
- Store dates as `YYYY-MM-DD` ISO date strings and timestamps as ISO strings.
- Wrap every storage read/write in `try/catch`. Missing, malformed, or outdated data must be recovered without crashing. Storage-full or unavailable storage must show a useful message while keeping the current session usable where possible.
- Saved invoices keep a snapshot of the business details used at save time, so later profile edits never silently rewrite historical invoices.
- Never store sensitive payment credentials beyond the invoice details the user explicitly enters. Make the local-only nature of storage clear in the UI.

## Calculation rules

- Calculation order is fixed: (1) sum line totals = subtotal, (2) discount clamped between zero and subtotal, (3) taxable amount = subtotal − discount, (4) tax = taxable amount × tax rate, (5) grand total = taxable amount + tax.
- Tax is calculated on the subtotal **after** discount. Document this basis in the UI/help text and do not imply the app determines legally correct tax treatment.
- Compute with integer minor units where practical, or apply one consistent rounding strategy at the currency's minor-unit precision. Never let `NaN`, `Infinity`, or negative totals reach the UI or stored data.
- Format currency with `Intl.NumberFormat` where supported.
- Percentages (tax rate, percentage discount) are limited to 0–100. A fixed discount cannot exceed the subtotal.
- All display and storage of monetary values must use the same calculation module; do not duplicate formulas in event handlers or templates.

## UI, responsive, and accessibility rules

- Mobile-first: design for 320–430px first, then enhance with `min-width` media queries. Verify 320px, 375px, 430px, tablet, and desktop widths.
- No horizontal page scrolling at any supported width. On narrow screens, line items may become stacked cards; never require a wide table.
- On wider screens, show editor and preview side by side where space permits. Keep the invoice document at a readable max width.
- Brand identity: product name **Talliq**, working tagline **Invoicing made simple.**, friendly and approachable but professional. Never reintroduce the old BrandInvoice identity. Page titles, metadata, and visible branding use Talliq consistently.
- The approved Scope 1 visual direction supersedes the PRD's *suggested* orange palette: soft, confident blue primary `#3366D6` (hover `#2954BC`), warm off-white background `#F6F2EA`, white surfaces with subtle warm borders `#E8E2D8`, main text `#1E2430`, muted text `#5E6572`, and gentle green for positive states (`#1E6B45` on `#E8F5EE`). Avoid large decorative colour blocks and gradients. Keep the invoice document itself mostly white when preview/print are added. The design tokens in `css/style.css` `:root` are the source of truth for values; update them and this summary together if the palette changes.
- Avoid excessive cards, gradients, shadows, and decorative animation. Respect `prefers-reduced-motion`. Scroll-reveal motion must stay subtle: use the `.reveal` class, short fade-and-rise transitions, and only the `.reveal--delay-1`/`.reveal--delay-2` stagger utilities; never hide content permanently or animate an element more than once. Navigation is mobile-first: a bottom tab bar on small screens and a sidebar from `1024px` upward, using one shared set of navigation triggers.
- Reuse the existing component classes in `css/style.css` (`.btn`, `.card`, `.field`, `.input`, `.select`, `.textarea`, `.nav-item`, `.status`, `.badge`, `.icon-tile`, `.check-list`, `.page-header`) before inventing new ones. Status indicators must pair colour with a visible text label.
- Use semantic landmarks, headings, labels, and buttons. Every input needs a visible associated label; placeholders are never a substitute for labels.
- Use appropriate input types and `inputmode` (`date`, `email`, `number`, `tel`). Keep touch targets comfortably large and focus states clearly visible.
- Give icon-only buttons accessible names. Announce save/error feedback through a live region. Never communicate status by color alone.
- Validation messages are specific, inline, and next to the relevant field. Optional empty fields must not block saving a draft.
- Use `window.print()` with dedicated print CSS in `css/print.css`. Printed output contains only the invoice document, with an A4-oriented layout, sensible margins, no blank trailing pages, and no awkward row/total splits. Use the action label **Print / Save PDF** and never claim a file was downloaded automatically.
- Statuses are user-managed (`Draft`, `Unpaid`, `Paid`, `Overdue`); the app must not infer payment.

## Security and rendering rules

- Treat all user-entered content as untrusted. Render text with `textContent`/`createElement` or escape it before any HTML insertion.
- Never insert unescaped user input into `innerHTML`. Prefer DOM text APIs everywhere.
- No inline event handler attributes (`onclick`, etc.); attach listeners in JavaScript.
- Logos: validate MIME type is an accepted image type, enforce a maximum size of 1 MB, preview before saving, resize/compress to a reasonably small data URL before storing, and provide a remove action.
- Business name and client name are required before an invoice is complete/exportable. Each line item requires a description, positive quantity, and non-negative unit price. Emails are validated only when supplied.
- Due date before issue date requires an explicit warning or confirmation.

## Coding conventions

- Vanilla ES modules in the browser; no globals beyond what the module system requires.
- Prefer regular function declarations over arrow functions for named functions. Use arrow functions only for short inline callbacks.
- Use `const` by default, `let` only when reassignment is needed, never `var`. Use strict equality (`===`), semicolons, two-space indentation, single quotes in JavaScript, and double quotes in HTML attributes.
- JS names are `camelCase`; CSS classes and DOM IDs are `kebab-case`; true constants may be `UPPER_SNAKE_CASE`.
- Keep functions small and single-purpose. Keep calculation and storage logic independent of rendering. No unnecessary abstractions.
- CSS: custom properties for design tokens in `:root`; layout in `css/style.css`; print-only rules in `css/print.css`; mobile-first media queries; avoid `!important` outside print safeguards and avoid inline styles.
- Comments explain intent or non-obvious rules (tax basis, rounding, storage schema), not restate code. Add concise JSDoc to exported calculation and storage functions.
- No dead code, no placeholder UI, no leftover debug logging, and no console errors in normal flows.

## Checks and verification

- Do not add a test framework or dependencies for testing. Use browser checks, `node --check` for JavaScript syntax, and small throwaway Node scripts or browser-console checks for pure logic where useful.
- Verify the static site loads over a local HTTP server (for example `python3 -m http.server 8080` or `npx serve .`) and that the console has no errors.
- Do not report a check or manual test as passed unless it was actually performed. State what was run and what was not.
- Use the PRD calculation and workflow test scenarios (PRD section 13) as the acceptance checklist once the relevant features exist.

## Git, GitHub, and Vercel workflow

- Local Git repository uses `main`. Make meaningful commits after scopes are accepted.
- Do not create, add, push to, or configure a GitHub remote unless the owner supplies and approves the repository URL and credentials. Never commit secrets; the MVP needs no environment variables.
- GitHub remote: `origin` → <https://github.com/TimileyinOguntolu/talliq> (`main`). Vercel project: `talliq-mgyv`, linked to that GitHub repository, production branch `main`, production site <https://talliq-mgyv.vercel.app>. Verify future deployments before claiming they are live.
- Vercel setup for this repository: root directory `./`, framework preset **Other**, build command empty, output directory empty, install command empty, no environment variables. No `vercel.json` is required while the app remains plain static files at the root.
- Keep the deployment workflow in `README.md` current if the project structure changes.
