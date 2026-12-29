import {
  INVOICE_STATUSES,
  createBusinessSnapshot,
  createEmptyItem,
  createDefaultBusinessProfile,
  isSupportedCurrency,
  normalizeBusinessProfile,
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
 * Return a cleared copy of a line item. Used when the last row cannot be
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
 * Update the invoice timestamp and apply a currency change to its stored
 * currency field. Calculations always re-run through calculations.js.
 */
export function touchInvoice(invoice) {
  invoice.updatedAt = new Date().toISOString();
  return invoice;
}
