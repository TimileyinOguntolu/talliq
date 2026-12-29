# Talliq --- Product Requirements & Implementation Plan

**Document type:** Product Requirements Document (PRD) + implementation
handoff\
**Version:** 1.0\
**Status:** Ready for implementation\
**Date:** 28 December 2026\
**Product name:** Talliq
**Naming origin:** Inspired by “tally” — counting, recording, and tracking transactions.

------------------------------------------------------------------------

## 1. Product overview

Talliq is a lightweight, mobile-first invoice generator for
freelancers, creatives, independent professionals, and small businesses.
It helps users create professional, brand-consistent invoices, preview
them, and export them as PDF files.

The product should feel like a polished business tool rather than a
generic form. The experience must be fast, clear, accessible, and
comfortable to use on a phone.

### Product promise

**Professional invoices. Your brand. Your business.**

### Problem

Many independent professionals need to issue invoices but do not want to
use complicated accounting software or pay for a subscription just to
produce a simple, professional invoice. Generic templates can also be
difficult to customize and awkward to use on mobile.

### Proposed solution

A self-contained web application that lets a user: 1. Set up their
business identity and invoice preferences. 2. Enter client and invoice
information. 3. Add, edit, and remove invoice line items. 4. See a live
invoice preview. 5. Save invoice drafts locally. 6. Print or save a
polished PDF. 7. Reopen and manage previously saved invoices on the same
device/browser.

------------------------------------------------------------------------

## 2. Product goals

### Primary goals

-   Make creating a complete invoice straightforward, even on a small
    phone screen.
-   Produce a clean, professional document suitable for sending to
    clients.
-   Allow users to apply their business identity, including business
    name, contact details, and optional logo.
-   Calculate subtotals, discounts, taxes, and totals accurately.
-   Keep the product free to operate using browser-native capabilities
    and free static hosting.
-   Preserve drafts and business settings locally between visits on the
    same browser/device.

### Success criteria

The MVP is successful when a user can: - Complete business setup without
an account. - Create an invoice with multiple line items. - Correctly
calculate subtotal, discount, tax, and final total. - Preview the
invoice before exporting. - Save a draft, reload the page, and recover
it. - Print or save a clean, correctly formatted PDF. - Use all core
workflows on a narrow mobile viewport without horizontal page scrolling.

### Non-goals for the MVP

-   User accounts, authentication, or cloud synchronization.
-   Online payment collection or payment gateway integration.
-   Sending invoices by email or WhatsApp directly from the application.
-   Automated recurring invoices.
-   Inventory, bookkeeping, expense tracking, or full accounting.
-   Multi-user collaboration.
-   Server-side PDF generation.
-   Subscription plans or paid features.

------------------------------------------------------------------------

## 3. Target users and use cases

### Primary users

-   Freelance graphic designers and web developers.
-   Social media managers and other creative professionals.
-   Small business owners and independent service providers.
-   Consultants and contractors who issue occasional invoices.

### Core use cases

1.  A designer creates an invoice for a completed branding or flyer
    design project.
2.  A freelancer bills a client for a fixed service or several billable
    items.
3.  A small business adds its logo and business details once, then
    reuses them on future invoices.
4.  A user saves an unfinished invoice and returns to it later.
5.  A user opens an existing invoice, makes a correction, and exports an
    updated PDF.

------------------------------------------------------------------------

## 4. Product principles and design direction

### Experience principles

-   **Mobile-first:** The create/edit workflow must be designed for
    touch screens first, then expanded for desktop.
-   **Clarity over decoration:** Use strong hierarchy, readable labels,
    useful spacing, and clear actions.
-   **Fast completion:** Keep the most important invoice fields easy to
    reach. Avoid unnecessary setup steps.
-   **Live feedback:** Totals and the invoice preview should update as
    the user edits information.
-   **Trustworthy output:** The exported invoice must look intentional
    and professional, with no application controls or accidental blank
    pages.
-   **Resilient:** A refresh should not destroy a saved draft.

### Visual direction

Use a minimal, modern, premium business-tool aesthetic.

Suggested starting palette: - Primary accent: `#FF6B00` - Main text:
`#171717` - Muted text: `#737373` - Main background: `#F6F6F4` -
Surface: `#FFFFFF` - Borders: `#E7E7E5` - Success: a restrained green -
Error: a clear but restrained red

The orange accent is for primary actions and selected states, not large
decorative blocks. Keep the invoice document itself mostly white, with
restrained brand accents.

Typography: - Use a clean system font stack. Do not require a paid or
externally hosted font. - Use clear size and weight differences between
page titles, section headings, labels, values, and helper text.

UI details: - Consistent spacing scale and border radius. - Visible
focus states and sufficiently large touch targets. - Buttons must have
clear labels and distinguish primary, secondary, and destructive
actions. - Use inline validation messages close to the relevant field. -
Avoid excessive cards, gradients, shadows, and decorative animation. -
Respect reduced-motion preferences.

------------------------------------------------------------------------

## 5. Information architecture

The MVP should have a small number of clear screens/views:

1.  **Dashboard / Invoices**
    -   Product identity and main action: Create invoice.
    -   List of saved invoices.
    -   Search or simple filtering if it remains low-complexity.
    -   Empty state with a clear first-invoice action.
    -   Invoice status labels: Draft, Unpaid, Paid, Overdue (status is
        user-managed; do not infer payment).
2.  **Invoice editor**
    -   Business details summary.
    -   Invoice metadata.
    -   Client details.
    -   Line items.
    -   Discount and tax controls.
    -   Payment details and notes.
    -   Live preview access.
    -   Save draft and preview/export actions.
3.  **Invoice preview**
    -   A faithful document preview.
    -   Edit action to return to the editor.
    -   Print / Save as PDF action.
    -   Preview must not display editor controls.
4.  **Business settings**
    -   Business name.
    -   Optional logo.
    -   Email, phone, address, website.
    -   Default currency.
    -   Default payment instructions.
    -   Optional tax label/default tax rate.
    -   Save settings locally.

Navigation may be implemented as lightweight view switching in one page.
Do not introduce a routing library.

------------------------------------------------------------------------

## 6. Functional requirements

### 6.1 Business profile

The user can create and edit one local business profile.

Fields: - Business / trading name (required for a complete invoice). -
Logo (optional image upload). - Email (optional; validate format when
supplied). - Phone (optional). - Address (optional, multiline). -
Website (optional). - Default currency (required; default to NGN). -
Default payment instructions (optional). - Default tax label and rate
(optional; default tax rate is zero).

Requirements: - Business profile persists in localStorage. - The logo
must be previewed before saving. - Validate file type as an image and
enforce a reasonable size limit (recommended maximum: 1 MB). -
Resize/compress the uploaded logo before storing it as a data URL if
practical. Do not store large original image files uncompressed. -
Provide a remove-logo action. - Explain that settings are stored only in
this browser/device and are not synced.

### 6.2 Invoice metadata

Fields: - Invoice number (generated automatically, editable). - Issue
date (default to current local date). - Due date (optional). - Currency
(default from business profile; selectable per invoice). - Status
(Draft, Unpaid, Paid, Overdue; default Draft). - Optional reference /
purchase order number.

Invoice number requirements: - Generate a readable unique number, such
as `INV-2026-0001`. - Avoid collisions with existing locally saved
invoices. - Allow manual editing. - Do not claim that the number is
globally unique across devices or users.

### 6.3 Client details

Fields: - Client / business name (required). - Client email (optional;
validate format when supplied). - Client phone (optional). - Billing
address (optional). - Optional client reference.

Do not require users to create or maintain a separate customer database
in the MVP.

### 6.4 Line items

Each line item contains: - Description (required). - Quantity (required;
greater than zero). - Unit price (required; zero or greater). - Computed
line total (quantity × unit price).

Requirements: - Start with one empty line item. - Add and remove line
items. - Do not allow the final remaining row to be removed; clear it
instead. - Update line totals and invoice totals immediately after
edits. - Support decimal quantities and prices. - Display currency
values consistently using `Intl.NumberFormat` where supported. - Avoid
floating-point accumulation errors: calculate using integer minor units
where practical, or use a consistent rounding strategy at currency
precision.

### 6.5 Discounts and taxes

Discount: - Optional. - Support fixed amount or percentage. - Must not
reduce the taxable/subtotal base below zero. - Clearly label the
discount type and amount.

Tax: - Optional. - User can set a tax label (e.g. VAT) and percentage
rate. - Default rate is zero unless configured by the user. - Show tax
as a separate line in the totals. - Tax calculation basis must be
documented in the UI or help text. MVP rule: calculate tax on the
subtotal after discount. - Do not imply that the app determines the
legally correct tax treatment. The user is responsible for entering the
appropriate rate and complying with local requirements.

Calculation order: 1. Sum line item totals = subtotal. 2. Calculate
discount and clamp it between zero and subtotal. 3. Taxable amount =
subtotal minus discount. 4. Tax = taxable amount × tax rate. 5. Grand
total = taxable amount + tax.

Round displayed and stored monetary values consistently to the
currency's supported minor-unit precision. Keep the calculation logic in
one reusable module/function rather than duplicating formulas in the UI.

### 6.6 Payment details and notes

Fields: - Payment instructions (prefill from business settings; editable
per invoice). - Optional bank name. - Optional account name. - Optional
account number. - Optional payment reference. - Optional notes / terms.

Do not hardcode a bank, payment provider, or payment method. Users
control the information shown on their invoice.

### 6.7 Live preview

-   Provide a preview that reflects current editor values.
-   Show business identity and optional logo.
-   Show invoice number, issue date, due date, client information, line
    items, subtotal, discount, tax, total, payment details, and notes
    when present.
-   Hide optional sections when empty rather than showing empty labels.
-   The preview should be readable on mobile and desktop.
-   The PDF/print layout should use a document-like page width and
    sensible print margins.

### 6.8 Save and manage invoices

-   Save invoice drafts locally.
-   List saved invoices on the dashboard.
-   Reopen an invoice for editing.
-   Duplicate an invoice to create a new invoice with a new invoice ID
    and invoice number.
-   Delete an invoice only after a confirmation step.
-   Allow the user to change invoice status manually.
-   Show useful list metadata: invoice number, client, date, total, and
    status.
-   Persist changes after explicit save. If autosave is implemented,
    show a clear saved/saving state and debounce writes to avoid
    excessive storage operations.
-   A saved invoice must retain a snapshot of relevant business details
    so later business-profile edits do not silently rewrite historical
    invoices.

### 6.9 PDF export / printing

MVP export approach: browser-native `window.print()` with dedicated
print CSS. The user can choose "Save as PDF" in the browser/system print
dialog.

Requirements: - Print only the invoice document. - Hide navigation,
editor controls, buttons, backgrounds, and other application UI. - Use a
clean A4-oriented print layout with suitable margins. - Prevent table
rows and key totals from splitting awkwardly where possible. - Ensure
text and borders remain legible in grayscale. - Avoid blank trailing
pages. - Use a clear action label such as **Print / Save PDF**. - Do not
claim that a PDF file was automatically downloaded; browser print
behavior varies by device. - Test on Android Chrome and desktop Chrome
where available.

------------------------------------------------------------------------

## 7. Data model

Use a small, versioned local data structure. Suggested shape:

``` js
{
  schemaVersion: 1,
  businessProfile: {
    businessName: "",
    logoDataUrl: "",
    email: "",
    phone: "",
    address: "",
    website: "",
    defaultCurrency: "NGN",
    defaultPaymentInstructions: "",
    defaultTaxLabel: "VAT",
    defaultTaxRate: 0
  },
  invoices: [
    {
      id: "local-unique-id",
      invoiceNumber: "INV-2026-0001",
      status: "Draft",
      issueDate: "2026-12-28",
      dueDate: "",
      currency: "NGN",
      reference: "",
      businessSnapshot: {},
      client: {
        name: "",
        email: "",
        phone: "",
        address: "",
        reference: ""
      },
      items: [
        {
          id: "item-unique-id",
          description: "",
          quantity: 1,
          unitPrice: 0
        }
      ],
      discount: {
        type: "percentage",
        value: 0
      },
      tax: {
        label: "VAT",
        rate: 0
      },
      payment: {
        instructions: "",
        bankName: "",
        accountName: "",
        accountNumber: "",
        reference: ""
      },
      notes: "",
      createdAt: "",
      updatedAt: ""
    }
  ],
  preferences: {
    nextInvoiceSequence: 1
  }
}
```

Implementation notes: - This is a suggested model, not a reason to
overengineer. - Generate IDs with `crypto.randomUUID()` where supported,
with a safe fallback if necessary. - Store dates as ISO date strings
(`YYYY-MM-DD`) and timestamps as ISO strings. - Use one storage key,
e.g. `brandInvoice.data.v1`. - Wrap localStorage reads/writes in guarded
helper functions with `try/catch`. - Handle missing, malformed, or
outdated stored data without crashing the application. - If storage is
full or unavailable, show a useful message and keep the current session
usable where possible. - Never store sensitive payment credentials
beyond the user-entered invoice details. Make the local-only nature of
storage clear.

------------------------------------------------------------------------

## 8. Technical architecture and stack

### Required stack

-   HTML5
-   CSS3
-   Vanilla JavaScript (ES modules)
-   Browser localStorage
-   Browser print API (`window.print`)
-   Vercel static hosting

### Explicitly avoid in MVP

-   React, Vue, Angular, or another framework.
-   Node backend or serverless functions.
-   Database services.
-   Authentication providers.
-   Paid APIs.
-   External PDF services.
-   Large UI/component libraries.
-   Build tooling unless a real requirement emerges.
-   External font dependencies.

The application should run as a static site and deploy to Vercel using
its free plan, subject to the provider's current plan limits and terms.

### Suggested project structure

``` text
talliq/
├── index.html
├── README.md
├── PRD.md
├── AGENTS.md
├── css/
│   ├── style.css
│   └── print.css
├── js/
│   ├── app.js
│   ├── data.js
│   ├── storage.js
│   ├── calculations.js
│   ├── invoice.js
│   ├── preview.js
│   └── utils.js
└── assets/
    └── favicon.svg
```

Keep the file count lean. If the implementation agent identifies a clear
reason to combine small modules, it may do so while preserving
separation of responsibilities. Do not create empty placeholder files or
unnecessary abstractions.

### Module responsibilities

-   `index.html`: semantic application shell, app mount point,
    stylesheet and module entry.
-   `css/style.css`: application layout, components, responsive
    behavior, focus and interaction states.
-   `css/print.css`: print-only invoice document styling.
-   `js/app.js`: application initialization, view state, event
    delegation, and top-level orchestration.
-   `js/data.js`: default state, supported currencies, status options,
    and data defaults.
-   `js/storage.js`: versioned localStorage read/write, validation, and
    recovery.
-   `js/calculations.js`: pure line-item, discount, tax, and total
    calculations.
-   `js/invoice.js`: invoice creation, editing, duplication, deletion,
    numbering, and status changes.
-   `js/preview.js`: invoice preview rendering and print preparation.
-   `js/utils.js`: formatting, IDs, date helpers, escaping, and small
    reusable helpers.

Do not add a router. A simple `appState.currentView` is sufficient.

------------------------------------------------------------------------

## 9. UX and responsive behavior

### Mobile layout

-   Design for 320px--430px wide screens first.
-   Use a single-column editor.
-   Keep primary actions reachable without forcing users to scroll to
    the very top.
-   Use full-width form controls where appropriate.
-   Line-item editing must remain usable without horizontal page
    scrolling. On narrow screens, each item may render as a compact
    stacked card rather than a wide table.
-   Use a clear mobile preview mode; do not shrink an entire desktop
    invoice to an unreadable size.
-   Use appropriate input types (`date`, `email`, `number`, `tel`) and
    input modes.
-   Ensure keyboard focus and page scrolling do not obscure the active
    field.

### Tablet and desktop

-   Use a wider content container.
-   Where space permits, show the editor and preview side by side.
-   Keep the invoice document at a readable fixed/max width.
-   Avoid stretching form fields or the invoice document across
    excessively wide screens.

### Accessibility

-   Use semantic headings, labels, buttons, and form controls.
-   Associate every input with a visible label.
-   Do not use placeholder text as the only label.
-   Ensure keyboard navigation and visible focus.
-   Provide accessible names for icon-only buttons.
-   Use adequate color contrast.
-   Announce important save/error feedback with an appropriate live
    region.
-   Do not communicate status using color alone.

------------------------------------------------------------------------

## 10. Validation and error handling

-   Business name and client name are required before an invoice can be
    exported as a complete invoice.
-   At least one line item is required.
-   Each line item needs a description, positive quantity, and
    non-negative unit price.
-   Quantity and monetary fields must reject invalid numbers, `NaN`, and
    infinite values.
-   Email validation is applied only when an email is supplied.
-   Tax and percentage discount rates must be within a sensible range
    (0--100).
-   Fixed discount cannot exceed subtotal.
-   Due date should not precede issue date without an explicit user
    confirmation or clear warning.
-   Empty optional fields should not block saving a draft.
-   Errors should be specific, inline, and understandable.
-   Prevent invalid data from breaking preview rendering or
    calculations.

Security and rendering: - Treat user-entered content as untrusted. -
Escape user text before inserting it into HTML templates, or use safe
DOM text APIs. - Do not insert arbitrary user input into `innerHTML`
without escaping. - Restrict logo uploads to accepted image MIME types
and size limits. - Do not load user-provided remote image URLs
automatically. - No analytics or third-party tracking in the MVP.

------------------------------------------------------------------------

## 11. Implementation plan for the coding agent

Build incrementally. Do not attempt to implement the entire product in
one pass. After each scope, report files changed, key functions
added/changed, checks performed, known limitations, and manual testing
instructions.

### Scope 0 --- Repository inspection and project setup

Tasks: 1. Inspect the existing repository before creating or changing
files. 2. Confirm whether this is a new repository or an existing
project. 3. Preserve existing conventions where they do not conflict
with this PRD. 4. Create the lean project structure. 5. Create
`AGENTS.md` with the product constraints, coding conventions, and
acceptance expectations from this PRD. 6. Create or update `README.md`
with local run and deployment instructions. 7. Do not add dependencies. 8. Initialise Git if the repository is not already version-controlled. 9. Prepare the project for a GitHub repository named `talliq`; do not create or push to a remote unless the owner has supplied/approved the repository URL and credentials. 10. Configure the project as a static site suitable for Vercel deployment; avoid adding a build step unless required. 11. Document the GitHub-to-Vercel connection and deployment workflow in `README.md`.

Acceptance: - Project loads as a static site. - No unnecessary
dependencies or build process. - File structure is documented. -
Existing unrelated files are not overwritten.

### Scope 1 --- Application shell and design system

Tasks: 1. Build the semantic HTML shell and primary navigation. 2.
Implement the visual foundation: colors, typography, spacing, buttons,
fields, surfaces, focus states, and responsive containers. 3. Create
dashboard empty state and placeholder navigation views only as needed to
verify the shell. 4. Implement mobile-first layout and desktop
adaptation. 5. Add favicon.

Acceptance: - Looks polished at 320px, 375px, 430px, tablet, and desktop
widths. - No horizontal page overflow. - Navigation and controls have
visible focus states. - No dead buttons; incomplete features must not be
presented as functional.

### Scope 2 --- Business profile and local persistence

Tasks: 1. Implement default application state and versioned storage
helpers. 2. Build business settings form. 3. Add optional logo upload,
preview, compression where practical, and removal. 4. Save and restore
business profile. 5. Add storage failure and malformed-data handling. 6.
Explain local-only storage in the UI.

Acceptance: - Business settings survive refresh. - Invalid email is
flagged only when supplied. - Logo can be added, previewed, removed, and
restored after refresh. - Malformed stored data does not crash the
app. - Storage errors produce useful feedback.

### Scope 3 --- Invoice editor and calculations

Tasks: 1. Implement invoice creation and editable invoice metadata. 2.
Implement client details. 3. Implement dynamic line-item
add/remove/edit. 4. Implement pure calculation functions. 5. Add
discount and tax controls with the documented calculation order. 6. Add
payment details and notes. 7. Add inline validation and draft saving.

Acceptance: - Multiple items can be added, edited, and removed. - The
last row cannot be accidentally removed. - All totals update immediately
and correctly. - Zero tax and no discount work correctly. - Percentage
and fixed discounts work correctly. - Invalid values cannot produce
`NaN` or negative grand totals. - Draft survives refresh.

### Scope 4 --- Invoice preview and print/PDF

Tasks: 1. Build the invoice document preview. 2. Ensure the preview
reflects current unsaved editor values. 3. Implement responsive preview
behavior. 4. Add dedicated print styles. 5. Implement Print / Save PDF
using `window.print()`. 6. Hide all app UI in print output.

Acceptance: - Preview contains all relevant invoice data and omits empty
optional sections. - Printed output contains only the invoice. - A4
output is clean and legible. - No clipped totals, awkward row splits, or
unnecessary blank pages in supported browsers. - Android Chrome and
desktop Chrome are manually tested where available.

### Scope 5 --- Dashboard and invoice management

Tasks: 1. List saved invoices with number, client, date, total, and
status. 2. Implement open/edit, duplicate, delete with confirmation, and
manual status changes. 3. Implement invoice number sequencing and
collision checks against local records. 4. Add useful empty and
populated states. 5. Add basic search/filter only if it can be
implemented without complicating the core flow.

Acceptance: - Saved invoices remain available after refresh. - Editing
updates the correct invoice. - Duplicating creates a separate invoice
with a new ID and number. - Deleting requires confirmation. - Status
changes persist. - Historical business snapshots remain unchanged when
the business profile is edited.

### Source control and Vercel deployment workflow

The intended release path is GitHub + Vercel. The project should remain a static, dependency-free web application unless a documented requirement changes that decision.

1. Develop and test locally in small, reviewable scopes.
2. Initialise and maintain Git history; use meaningful commits after accepted scopes.
3. Push the project to a GitHub repository named `talliq` once the owner creates or approves the repository and remote URL.
4. Import/connect that GitHub repository in Vercel.
5. Configure the project as a static site. For a plain HTML/CSS/JS project, use the repository root as the project root, leave the framework preset as “Other” (or the equivalent current option), and leave build/output settings empty unless the implementation introduces a build process.
6. Verify the production deployment and confirm that subsequent pushes to the production branch trigger Vercel deployments.
7. Keep secrets out of the repository; this MVP should not require secret keys or server-side environment variables.

Do not claim that GitHub or Vercel has been configured until the owner completes the account/repository connection and the deployment is verified.

### Scope 6 --- Quality assurance and release

Tasks: 1. Review the entire application against this PRD. 2. Test
calculations with known examples and edge cases. 3. Test data
persistence and recovery. 4. Test all main workflows on mobile and
desktop. 5. Review accessibility, labels, focus, contrast, and keyboard
behavior. 6. Inspect print output and fix layout issues. 7. Remove dead
code, placeholder UI, console errors, and unused assets. 8. Update
README with final feature list, limitations, and deployment steps. 9.
Provide a final implementation report; do not claim tests were run
unless they were actually run.

Acceptance: - All P0 requirements below pass. - No known blocking errors
in the main create-save-preview-export workflow. - The app can be
deployed as a static site on Vercel. - No paid service or secret key is
required.

------------------------------------------------------------------------

## 12. Priority classification

### P0 --- Required for MVP

-   Mobile-first responsive interface.
-   Business profile and optional logo.
-   Invoice metadata and invoice numbering.
-   Client details.
-   Dynamic line items.
-   Correct subtotal, discount, tax, and grand total calculations.
-   Live invoice preview.
-   Print / Save PDF.
-   Local draft and invoice persistence.
-   Reopen, edit, duplicate, and delete saved invoices.
-   Input validation and safe rendering.
-   Clear local-only data disclosure.

### P1 --- Useful if time permits without destabilizing MVP

-   Basic invoice search.
-   Status filters.
-   A small selection of restrained accent color themes.
-   Optional signature text field.
-   Export/import local backup as JSON, with validation before import.

### P2 --- Future possibilities, not part of this build

-   Cloud accounts and synchronization.
-   Customer directory.
-   Multiple business profiles.
-   Multiple invoice templates.
-   Quote/estimate generation.
-   Receipt generation.
-   Recurring invoices.
-   Payment links and payment status integrations.
-   Email/WhatsApp sharing integrations.
-   Multi-currency exchange-rate conversion.
-   Analytics and business reporting.

Do not implement P1 or P2 ahead of the P0 workflow.

------------------------------------------------------------------------

## 13. Test scenarios

Use these scenarios during implementation and final acceptance.

### Calculation test A --- Basic invoice

-   Item 1: 2 × 10,000
-   Item 2: 1 × 5,000
-   Subtotal: 25,000
-   Discount: 0
-   Tax: 0
-   Expected grand total: 25,000

### Calculation test B --- Percentage discount and tax

-   Subtotal: 100,000
-   Discount: 10%
-   Tax: 7.5% after discount
-   Discount amount: 10,000
-   Taxable amount: 90,000
-   Tax: 6,750
-   Expected grand total: 96,750

### Calculation test C --- Fixed discount

-   Subtotal: 50,000
-   Fixed discount: 5,000
-   Tax: 0
-   Expected grand total: 45,000

### Calculation test D --- Discount cannot exceed subtotal

-   Subtotal: 10,000
-   Fixed discount entered: 15,000
-   Expected behavior: reject or clamp with a clear validation message;
    grand total must never become negative.

### Workflow tests

1.  First visit shows a useful empty state.
2.  User saves business settings and refreshes; settings are restored.
3.  User creates an invoice with two line items and exports it.
4.  User saves a draft, refreshes, and reopens it.
5.  User duplicates an invoice; the duplicate has a new number and ID.
6.  User changes business details; an older invoice retains its business
    snapshot.
7.  User removes a logo; it disappears from future invoices.
8.  User enters invalid numeric values; the app remains stable.
9.  User uses the editor at 320px width; no horizontal page overflow.
10. User prints; only the invoice document appears.

------------------------------------------------------------------------

## 14. Product constraints and important decisions

-   This is a local-first utility, not a cloud SaaS product.
-   Data is stored in the browser on the current device. Clearing
    browser data, using another browser/device, or some private browsing
    modes may remove or isolate saved information.
-   There is no automatic cloud backup or synchronization.
-   The application does not verify whether an invoice has been paid.
-   Invoice numbers are unique only within the local data available to
    that browser.
-   Users are responsible for the accuracy of invoice information and
    tax settings.
-   PDF export relies on the browser/device print dialog. Exact output
    behavior can vary by browser and operating system.
-   The project must remain deployable as static files with no required
    paid infrastructure.

------------------------------------------------------------------------

## 15. Definition of done

The MVP is ready for release when:

-   [ ] All P0 features are implemented.
-   [ ] Business profile persists locally.
-   [ ] Invoice creation and editing work.
-   [ ] Multiple line items work.
-   [ ] Calculations pass the documented test scenarios.
-   [ ] Preview accurately reflects invoice data.
-   [ ] Print / Save PDF output is clean.
-   [ ] Saved invoices can be reopened, duplicated, and deleted.
-   [ ] Historical business snapshots are preserved.
-   [ ] Mobile layouts work at 320px and above without horizontal page
    overflow.
-   [ ] Keyboard focus, labels, and validation are usable.
-   [ ] Malformed or unavailable local storage is handled gracefully.
-   [ ] No dead controls, blocking console errors, or unintentional
    placeholder content remain.
-   [ ] README and AGENTS documentation are current.
-   [ ] Deployment instructions are verified.

------------------------------------------------------------------------

## 16. Instructions to the implementation agent

Treat this document as the source of truth for the MVP.

Before implementation: 1. Inspect the repository and report its current
state. 2. Read `AGENTS.md` if one already exists. 3. Identify conflicts
between existing project conventions and this PRD before changing files.
4. Propose the smallest implementation sequence for the current scope.

During implementation: - Work one scope at a time and stop at the end of
each scope for review. - Make focused changes; do not rewrite unrelated
files. - Preserve existing IDs, classes, function names, and established
conventions unless a change is necessary and explained. - Prefer regular
function declarations over arrow functions for named functions. - Use
vanilla JavaScript and browser-native APIs. - Keep calculation and
storage logic separate from rendering. - Avoid unnecessary abstractions
and dependencies. - Do not invent features beyond the approved scope. -
Do not report manual tests as passed unless they were actually
performed. - If a requirement is ambiguous or technically constrained,
explain the issue and propose the smallest reasonable solution before
expanding scope.

At the end of each scope, report: 1. Files created, modified, or
deleted. 2. Functions and components added or changed. 3. Behavior
implemented. 4. Tests/checks actually performed and their results. 5.
Manual tests the product owner should perform. 6. Known limitations or
follow-up decisions. 7. Confirmation that no unrelated files were
changed.

**First task:** Complete Scope 0 only. Inspect the repository, establish
the project structure and documentation, and report back before
beginning Scope 1.
