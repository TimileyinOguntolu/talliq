import { generateId, isISODateString } from './utils.js';

export const STORAGE_KEY = 'talliq.data.v1';
export const SCHEMA_VERSION = 1;

export const CURRENCIES = [
  { code: 'NGN', name: 'Nigerian Naira', locale: 'en-NG', minorUnits: 2 },
  { code: 'USD', name: 'US Dollar', locale: 'en-US', minorUnits: 2 },
  { code: 'EUR', name: 'Euro', locale: 'de-DE', minorUnits: 2 },
  { code: 'GBP', name: 'British Pound', locale: 'en-GB', minorUnits: 2 },
  { code: 'GHS', name: 'Ghanaian Cedi', locale: 'en-GH', minorUnits: 2 },
  { code: 'KES', name: 'Kenyan Shilling', locale: 'en-KE', minorUnits: 2 },
  { code: 'ZAR', name: 'South African Rand', locale: 'en-ZA', minorUnits: 2 },
];

export const INVOICE_STATUSES = ['Draft', 'Unpaid', 'Paid', 'Overdue'];
export const DISCOUNT_TYPES = ['percentage', 'fixed'];
export const ACCEPTED_LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
export const MAX_LOGO_BYTES = 1024 * 1024;

/**
 * Create the documented default business profile.
 */
export function createDefaultBusinessProfile() {
  return {
    businessName: '',
    logoDataUrl: '',
    email: '',
    phone: '',
    address: '',
    website: '',
    defaultCurrency: 'NGN',
    defaultPaymentInstructions: '',
    defaultTaxLabel: 'VAT',
    defaultTaxRate: 0,
  };
}

/**
 * Create the documented default application state stored under talliq.data.v1.
 */
export function createDefaultData() {
  return {
    schemaVersion: SCHEMA_VERSION,
    businessProfile: createDefaultBusinessProfile(),
    invoices: [],
    preferences: {
      nextInvoiceSequence: 1,
      activeInvoiceId: null,
    },
  };
}

export function createEmptyItem() {
  return {
    id: generateId('item'),
    description: '',
    quantity: 1,
    unitPrice: 0,
  };
}

export function getCurrencyInfo(code) {
  return CURRENCIES.find((currency) => currency.code === code) || CURRENCIES[0];
}

export function isSupportedCurrency(code) {
  return CURRENCIES.some((currency) => currency.code === code);
}

function toText(value) {
  return typeof value === 'string' ? value : '';
}

function toFiniteNumber(value, fallback = 0) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }

  return fallback;
}

function clampNumber(value, min, max, fallback = 0) {
  const number = toFiniteNumber(value, fallback);
  return Math.min(max, Math.max(min, number));
}

function normalizeLogoDataUrl(value) {
  const text = toText(value);
  if (!/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(text)) {
    return '';
  }
  return text;
}

/**
 * Copy the business details that belong to a saved invoice. Deliberately copies
 * values so later profile edits cannot mutate an existing invoice snapshot.
 */
export function createBusinessSnapshot(profile) {
  const source = profile || createDefaultBusinessProfile();

  return {
    businessName: toText(source.businessName),
    logoDataUrl: normalizeLogoDataUrl(source.logoDataUrl),
    email: toText(source.email),
    phone: toText(source.phone),
    address: toText(source.address),
    website: toText(source.website),
  };
}

export function normalizeBusinessSnapshot(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  return createBusinessSnapshot(source);
}

export function normalizeBusinessProfile(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const defaults = createDefaultBusinessProfile();

  return {
    businessName: toText(source.businessName),
    logoDataUrl: normalizeLogoDataUrl(source.logoDataUrl),
    email: toText(source.email),
    phone: toText(source.phone),
    address: toText(source.address),
    website: toText(source.website),
    defaultCurrency: isSupportedCurrency(source.defaultCurrency) ? source.defaultCurrency : defaults.defaultCurrency,
    defaultPaymentInstructions: toText(source.defaultPaymentInstructions),
    defaultTaxLabel: toText(source.defaultTaxLabel).trim() || defaults.defaultTaxLabel,
    defaultTaxRate: clampNumber(source.defaultTaxRate, 0, 100, defaults.defaultTaxRate),
  };
}

export function normalizeItem(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const quantity = toFiniteNumber(source.quantity, 1);
  const unitPrice = toFiniteNumber(source.unitPrice, 0);

  return {
    id: toText(source.id) || generateId('item'),
    description: toText(source.description),
    quantity: Math.max(0, quantity),
    unitPrice: Math.max(0, unitPrice),
  };
}

export function normalizeInvoice(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const clientSource = source.client && typeof source.client === 'object' ? source.client : {};
  const discountSource = source.discount && typeof source.discount === 'object' ? source.discount : {};
  const taxSource = source.tax && typeof source.tax === 'object' ? source.tax : {};
  const paymentSource = source.payment && typeof source.payment === 'object' ? source.payment : {};
  const rawItems = Array.isArray(source.items) ? source.items : [];
  const items = rawItems.length > 0 ? rawItems.map(normalizeItem) : [createEmptyItem()];
  const discountType = DISCOUNT_TYPES.includes(discountSource.type) ? discountSource.type : 'percentage';
  const discountValue = Math.max(0, toFiniteNumber(discountSource.value, 0));

  return {
    id: toText(source.id) || generateId('inv'),
    invoiceNumber: toText(source.invoiceNumber),
    status: INVOICE_STATUSES.includes(source.status) ? source.status : 'Draft',
    issueDate: isISODateString(source.issueDate) ? source.issueDate : '',
    dueDate: isISODateString(source.dueDate) ? source.dueDate : '',
    currency: isSupportedCurrency(source.currency) ? source.currency : 'NGN',
    reference: toText(source.reference),
    businessSnapshot: normalizeBusinessSnapshot(source.businessSnapshot),
    client: {
      name: toText(clientSource.name),
      email: toText(clientSource.email),
      phone: toText(clientSource.phone),
      address: toText(clientSource.address),
      reference: toText(clientSource.reference),
    },
    items,
    discount: {
      type: discountType,
      value: discountType === 'percentage'
        ? Math.min(100, discountValue)
        : discountValue,
    },
    tax: {
      label: toText(taxSource.label).trim() || 'VAT',
      rate: clampNumber(taxSource.rate, 0, 100, 0),
    },
    payment: {
      instructions: toText(paymentSource.instructions),
      bankName: toText(paymentSource.bankName),
      accountName: toText(paymentSource.accountName),
      accountNumber: toText(paymentSource.accountNumber),
      reference: toText(paymentSource.reference),
    },
    notes: toText(source.notes),
    createdAt: toText(source.createdAt),
    updatedAt: toText(source.updatedAt),
  };
}

export function normalizeAppData(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const preferencesSource = source.preferences && typeof source.preferences === 'object'
    ? source.preferences
    : {};
  const sequence = Math.floor(toFiniteNumber(preferencesSource.nextInvoiceSequence, 1));
  const rawInvoices = Array.isArray(source.invoices) ? source.invoices : [];
  const invoices = rawInvoices.map(normalizeInvoice);
  const activeInvoiceId = toText(preferencesSource.activeInvoiceId);

  return {
    schemaVersion: SCHEMA_VERSION,
    businessProfile: normalizeBusinessProfile(source.businessProfile),
    invoices,
    preferences: {
      nextInvoiceSequence: Math.max(1, sequence),
      activeInvoiceId: activeInvoiceId && invoices.some((invoice) => invoice.id === activeInvoiceId)
        ? activeInvoiceId
        : null,
    },
  };
}
