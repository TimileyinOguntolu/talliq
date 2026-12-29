import { getCurrencyInfo } from './data.js';
import { formatCurrency } from './utils.js';

const MAX_SAFE_MINOR = Number.MAX_SAFE_INTEGER;

function toSafeFinite(value, fallback = 0) {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function toSafeMinor(value) {
  if (!Number.isFinite(value) || value <= 0) {
    return 0;
  }
  return Math.min(MAX_SAFE_MINOR, Math.round(value));
}

function clampPercentage(value) {
  const number = toSafeFinite(value, 0);
  return Math.min(100, Math.max(0, number));
}

/**
 * Convert a major-unit amount to integer minor units for the currency.
 * Invalid, negative, or non-finite values become zero.
 */
export function toMinorUnits(amount, currencyCode = 'NGN') {
  const number = toSafeFinite(amount, 0);
  if (number <= 0) {
    return 0;
  }

  const { minorUnits } = getCurrencyInfo(currencyCode);
  return toSafeMinor((number + Number.EPSILON) * (10 ** minorUnits));
}

/**
 * Convert integer minor units back to a major-unit number.
 */
export function fromMinorUnits(minorUnits, currencyCode = 'NGN') {
  const { minorUnits: digits } = getCurrencyInfo(currencyCode);
  return toSafeMinor(minorUnits) / (10 ** digits);
}

/**
 * Format integer minor units using the selected currency's locale and precision.
 */
export function formatMinorCurrency(minorUnits, currencyCode = 'NGN') {
  const info = getCurrencyInfo(currencyCode);
  return formatCurrency(toSafeMinor(minorUnits), {
    locale: info.locale,
    currency: info.code,
    fractionDigits: info.minorUnits,
  });
}

/**
 * Compute one line total in integer minor units using quantity × unit price.
 * Invalid quantities or prices safely produce a zero line total.
 */
export function calculateLineTotal(item, currencyCode = 'NGN') {
  const source = item && typeof item === 'object' ? item : {};
  const quantity = toSafeFinite(source.quantity, 0);
  const unitPrice = toSafeFinite(source.unitPrice, 0);

  if (quantity <= 0 || unitPrice <= 0) {
    return 0;
  }

  const unitPriceMinor = toMinorUnits(unitPrice, currencyCode);
  return toSafeMinor(quantity * unitPriceMinor);
}

function resolveFixedDiscount(subtotalMinor, requestedMajor, currencyCode) {
  const requestedMinor = toMinorUnits(Math.max(0, requestedMajor), currencyCode);
  const appliedMinor = Math.min(subtotalMinor, requestedMinor);

  return {
    requestedMinor,
    appliedMinor,
    capped: requestedMinor > subtotalMinor,
  };
}

/**
 * Calculate an invoice in the fixed PRD order:
 * 1. subtotal = sum of line totals
 * 2. discount clamped between zero and subtotal
 * 3. taxable = subtotal - discount
 * 4. tax = taxable × tax rate (calculated after discount)
 * 5. grand total = taxable + tax
 * All returned monetary values are non-negative integer minor units.
 */
export function calculateInvoiceTotals(invoice, currencyCode = null) {
  const source = invoice && typeof invoice === 'object' ? invoice : {};
  const currency = currencyCode || source.currency || 'NGN';
  const items = Array.isArray(source.items) ? source.items : [];
  let subtotalMinor = 0;

  items.forEach((item) => {
    const lineMinor = calculateLineTotal(item, currency);
    subtotalMinor = toSafeMinor(subtotalMinor + lineMinor);
  });

  const discount = source.discount && typeof source.discount === 'object' ? source.discount : {};
  const discountType = discount.type === 'fixed' ? 'fixed' : 'percentage';
  const discountValue = Math.max(0, toSafeFinite(discount.value, 0));
  let discountMinor = 0;
  let discountCapped = false;

  if (discountType === 'percentage') {
    const rate = clampPercentage(discountValue);
    discountMinor = Math.min(subtotalMinor, toSafeMinor((subtotalMinor * rate) / 100));
  } else {
    const fixed = resolveFixedDiscount(subtotalMinor, discountValue, currency);
    discountMinor = fixed.appliedMinor;
    discountCapped = fixed.capped;
  }

  const taxableMinor = Math.max(0, subtotalMinor - discountMinor);
  const tax = source.tax && typeof source.tax === 'object' ? source.tax : {};
  const taxRate = clampPercentage(toSafeFinite(tax.rate, 0));
  const taxMinor = toSafeMinor((taxableMinor * taxRate) / 100);
  const totalMinor = toSafeMinor(taxableMinor + taxMinor);

  return {
    currency,
    subtotalMinor,
    discountType,
    discountValue,
    discountMinor,
    discountCapped,
    taxableMinor,
    taxRate,
    taxMinor,
    totalMinor,
  };
}

export { clampPercentage };
