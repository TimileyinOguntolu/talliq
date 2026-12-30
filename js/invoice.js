import {
  CURRENCIES,
  INVOICE_STATUSES,
  createBusinessSnapshot,
  createEmptyItem,
  createDefaultBusinessProfile,
  isSupportedCurrency,
  normalizeBusinessProfile,
  normalizeInvoice,
} from './data.js';
import { calculateInvoiceTotals, formatMinorCurrency } from './calculations.js';
import {
  generateId,
  getTodayISODate,
  isISODateString,
  isValidEmail,
} from './utils.js';

/**
 * Build a readable invoice number that does not collide with any locally saved
 * invoice number. Numbers are locally unique only, not globally unique.
 */
export function generateInvoiceNumber(data, date = new Date()) {
  const invoices = Array.isArray(data?.invoices) ? data.invoices : [];
  const existing = new Set(invoices.map((invoice) => invoice.invoiceNumber).filter(Boolean));
  const year = date.getFullYear();
  let sequence = Math.max(1, Math.floor(Number(data?.preferences?.nextInvoiceSequence) || 1));
  let invoiceNumber = '';

  do {
    invoiceNumber = `INV-${year}-${String(sequence).padStart(4, '0')}`;
    sequence += 1;
  } while (existing.has(invoiceNumber));

  return {
    invoiceNumber,
    nextSequence: sequence,
  };
}

/**
 * Create a new in-memory draft invoice with defaults and a business snapshot.
 * The snapshot is copied at creation time and is never refreshed by later
 * business-profile edits.
 */
export function createDraftInvoice(data, date = new Date()) {
  const source = data && typeof data === 'object' ? data : {};
  const profile = normalizeBusinessProfile(source.businessProfile || createDefaultBusinessProfile());
  const generated = generateInvoiceNumber(source, date);
  const now = date.toISOString();

  return {
    id: generateId('inv'),
    invoiceNumber: generated.invoiceNumber,
    status: 'Draft',
    issueDate: getTodayISODate(date),
    dueDate: '',
    currency: profile.defaultCurrency,
    reference: '',
    businessSnapshot: createBusinessSnapshot(profile),
    client: {
      name: '',
      email: '',
      phone: '',
      address: '',
      reference: '',
    },
    items: [createEmptyItem()],
    discount: {
      type: 'percentage',
      value: 0,
    },
    tax: {
      label: profile.defaultTaxLabel,
      rate: profile.defaultTaxRate,
    },
    payment: {
      instructions: profile.defaultPaymentInstructions,
      bankName: '',
      accountName: '',
      accountNumber: '',
      reference: '',
    },
    notes: '',
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Return an independent copy of an invoice suitable for editing. Saved records
 * stay untouched until a save succeeds.
 */
export function cloneInvoice(invoice) {
  return normalizeInvoice(invoice);
}

/**
 * Create a new draft invoice from an existing one. Identity, timestamps, item
 * IDs and invoice number are fresh; the current business profile is used for
 * the new invoice's snapshot.
 */
export function duplicateInvoice(source, data, date = new Date()) {
  const original = normalizeInvoice(source);
  const profile = normalizeBusinessProfile(data?.businessProfile || createDefaultBusinessProfile());
  const generated = generateInvoiceNumber(data, date);
  const now = date.toISOString();

  return {
    id: generateId('inv'),
    invoiceNumber: generated.invoiceNumber,
    status: 'Draft',
    issueDate: getTodayISODate(date),
    dueDate: '',
    currency: original.currency,
    reference: original.reference,
    businessSnapshot: createBusinessSnapshot(profile),
    client: { ...original.client },
    items: original.items.map((item) => ({
      id: generateId('item'),
      description: item.description,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
    })),
    discount: { ...original.discount },
    tax: { ...original.tax },
    payment: { ...original.payment },
    notes: original.notes,
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Advance the persisted per-browser sequence when a standard invoice number is
 * saved. Deleting or lowering numbers never rewinds the sequence.
 */
export function reserveInvoiceSequence(invoice, data) {
  if (!data || typeof data !== 'object') {
    return;
  }

  const match = /^INV-\d{4}-(\d+)$/.exec(String(invoice?.invoiceNumber || '').trim());
  if (!match) {
    return;
  }

  const nextSequence = Number(match[1]) + 1;
  if (!Number.isSafeInteger(nextSequence)) {
    return;
  }

  if (!data.preferences || typeof data.preferences !== 'object') {
    data.preferences = {};
  }

  const currentSequence = Number(data.preferences.nextInvoiceSequence) || 1;
  if (nextSequence > currentSequence) {
    data.preferences.nextInvoiceSequence = nextSequence;
  }
}

/**
 * Return an independent copy of a line item. Used when the last row cannot be
 * removed.
 */
export function createClearedItem(item) {
  return {
    ...item,
    description: '',
    quantity: 1,
    unitPrice: 0,
  };
}

/**
 * Check whether an invoice number collides with another locally saved invoice.
 */
export function isInvoiceNumberDuplicate(invoice, data) {
  const number = String(invoice?.invoiceNumber ?? '').trim();

  if (number === '') {
    return false;
  }

  const invoices = Array.isArray(data?.invoices) ? data.invoices : [];
  return invoices.some((candidate) => (
    candidate.id !== invoice.id && String(candidate.invoiceNumber ?? '').trim() === number
  ));
}

/**
 * Validate invoice fields. Drafts may be incomplete, so the UI uses these
 * errors as inline guidance and only blocks saving on invoice-number collisions.
 */
export function validateInvoice(invoice, data) {
  const errors = {};
  const warnings = {};
  const source = invoice && typeof invoice === 'object' ? invoice : {};
  const totals = calculateInvoiceTotals(source);

  if (String(source.invoiceNumber ?? '').trim() === '') {
    errors.invoiceNumber = 'Enter an invoice number.';
  } else if (isInvoiceNumberDuplicate(source, data)) {
    errors.invoiceNumber = 'This invoice number is already used by another saved invoice.';
  }

  if (!isISODateString(source.issueDate)) {
    errors.issueDate = 'Choose a valid issue date.';
  }

  if (source.dueDate) {
    if (!isISODateString(source.dueDate)) {
      errors.dueDate = 'Choose a valid due date.';
    } else if (isISODateString(source.issueDate) && source.dueDate < source.issueDate) {
      warnings.dueDate = 'Due date is before the issue date. Check that this is intentional.';
    }
  }

  if (!isSupportedCurrency(source.currency)) {
    errors.currency = 'Choose a supported currency.';
  }

  if (!INVOICE_STATUSES.includes(source.status)) {
    errors.status = 'Choose a valid invoice status.';
  }

  const client = source.client && typeof source.client === 'object' ? source.client : {};
  if (String(client.name ?? '').trim() === '') {
    errors.clientName = 'Client name is required to complete this invoice.';
  }

  if (!isValidEmail(client.email)) {
    errors.clientEmail = 'Enter a valid email address.';
  }

  const items = Array.isArray(source.items) ? source.items : [];
  items.forEach((item) => {
    const descriptionKey = `${item.id}-description`;
    const quantityKey = `${item.id}-quantity`;
    const priceKey = `${item.id}-unitPrice`;
    const quantity = Number(item.quantity);
    const unitPrice = Number(item.unitPrice);

    if (String(item.description ?? '').trim() === '') {
      errors[descriptionKey] = 'Enter a description for this item.';
    }

    if (!Number.isFinite(quantity) || quantity <= 0) {
      errors[quantityKey] = 'Enter a quantity greater than zero.';
    }

    if (!Number.isFinite(unitPrice) || unitPrice < 0) {
      errors[priceKey] = 'Enter a unit price of zero or more.';
    }
  });

  const discount = source.discount && typeof source.discount === 'object' ? source.discount : {};
  const discountValue = Number(discount.value);

  if (!Number.isFinite(discountValue) || discountValue < 0) {
    errors.discountValue = 'Enter a discount of zero or more.';
  } else if (discount.type === 'percentage' && discountValue > 100) {
    errors.discountValue = 'Percentage discount must be between 0 and 100.';
  } else if (totals.discountCapped) {
    warnings.discountValue = `Discount is capped at the subtotal (${formatMinorCurrency(totals.subtotalMinor, source.currency)}).`;
  }

  const tax = source.tax && typeof source.tax === 'object' ? source.tax : {};
  const taxRate = Number(tax.rate);
  if (!Number.isFinite(taxRate) || taxRate < 0 || taxRate > 100) {
    errors.taxRate = 'Tax rate must be between 0 and 100.';
  }

  const snapshot = source.businessSnapshot && typeof source.businessSnapshot === 'object'
    ? source.businessSnapshot
    : {};
  if (String(snapshot.businessName ?? '').trim() === '') {
    warnings.businessName = 'Add your business details in Settings before completing this invoice.';
  }

  return {
    errors,
    warnings,
    totals,
  };
}

/**
 * Return user-facing reasons an invoice cannot yet be printed/exported as a
 * complete invoice. Drafts may remain saveable while these issues exist.
 */
export function getExportIssues(invoice, data) {
  const source = invoice && typeof invoice === 'object' ? invoice : {};
  const validation = validateInvoice(source, data);
  const issues = [];
  const addIssue = (message) => {
    if (message && !issues.includes(message)) {
      issues.push(message);
    }
  };

  Object.values(validation.errors).forEach(addIssue);

  const snapshot = source.businessSnapshot && typeof source.businessSnapshot === 'object'
    ? source.businessSnapshot
    : {};
  if (String(snapshot.businessName ?? '').trim() === '') {
    addIssue('This invoice has no business name in its business snapshot. Add your business name in Settings, then duplicate this invoice to create a new snapshot.');
  }

  const items = Array.isArray(source.items) ? source.items : [];
  if (items.length === 0) {
    addIssue('Add at least one line item.');
  }

  return issues;
}

/**
 * Sort invoices for display without mutating the stored array. Newest issue
 * dates come first, then most recently updated records.
 */
export function sortInvoicesForList(invoices) {
  const list = Array.isArray(invoices) ? [...invoices] : [];

  return list.sort((first, second) => {
    const issueComparison = String(second?.issueDate || '').localeCompare(String(first?.issueDate || ''));
    if (issueComparison !== 0) {
      return issueComparison;
    }

    const updatedComparison = String(second?.updatedAt || '').localeCompare(String(first?.updatedAt || ''));
    if (updatedComparison !== 0) {
      return updatedComparison;
    }

    return String(first?.invoiceNumber || '').localeCompare(String(second?.invoiceNumber || ''));
  });
}

/**
 * Filter saved invoices by invoice number or client name and optional status.
 * Matching is case-insensitive and returns a new array.
 */
export function filterInvoices(invoices, options = {}) {
  const list = Array.isArray(invoices) ? invoices : [];
  const query = String(options.query ?? '').trim().toLowerCase();
  const status = String(options.status ?? 'All');

  return list.filter((invoice) => {
    const matchesStatus = status === 'All' || invoice?.status === status;
    if (!matchesStatus) {
      return false;
    }

    if (query === '') {
      return true;
    }

    const invoiceNumber = String(invoice?.invoiceNumber ?? '').toLowerCase();
    const clientName = String(invoice?.client?.name ?? '').toLowerCase();
    return invoiceNumber.includes(query) || clientName.includes(query);
  });
}

/**
 * Build dashboard counts and per-currency totals from stored invoices. Drafts
 * are counted but excluded from monetary totals; currencies are never added
 * together.
 */
export function getInvoiceSummary(invoices) {
  const list = Array.isArray(invoices) ? invoices : [];
  const counts = {
    total: 0,
    Draft: 0,
    Unpaid: 0,
    Paid: 0,
    Overdue: 0,
  };
  const currencyMap = new Map();

  list.forEach((invoice) => {
    counts.total += 1;
    const status = INVOICE_STATUSES.includes(invoice?.status) ? invoice.status : 'Draft';
    counts[status] += 1;

    const totals = calculateInvoiceTotals(invoice || {}, invoice?.currency);
    let entry = currencyMap.get(totals.currency);
    if (!entry) {
      entry = {
        currency: totals.currency,
        outstandingMinor: 0,
        paidMinor: 0,
      };
      currencyMap.set(totals.currency, entry);
    }

    if (status === 'Unpaid' || status === 'Overdue') {
      entry.outstandingMinor = Math.min(
        Number.MAX_SAFE_INTEGER,
        entry.outstandingMinor + totals.totalMinor,
      );
    } else if (status === 'Paid') {
      entry.paidMinor = Math.min(Number.MAX_SAFE_INTEGER, entry.paidMinor + totals.totalMinor);
    }
  });

  const currencyOrder = CURRENCIES.map((currency) => currency.code);
  const currencies = Array.from(currencyMap.values())
    .filter((entry) => entry.outstandingMinor > 0 || entry.paidMinor > 0)
    .sort((first, second) => currencyOrder.indexOf(first.currency) - currencyOrder.indexOf(second.currency));

  return {
    counts,
    currencies,
  };
}

/**
 * Update the invoice timestamp and apply a currency change to its stored
 * currency field. Calculations always re-run through calculations.js.
 */
export function touchInvoice(invoice) {
  invoice.updatedAt = new Date().toISOString();
  return invoice;
}
