/**
 * Generate a locally unique identifier with a safe fallback for browsers
 * without crypto.randomUUID. IDs are unique only within local data.
 */
export function generateId(prefix = 'local') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }

  const fallback = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${fallback}`;
}

/**
 * Return the current local calendar date as YYYY-MM-DD.
 */
export function getTodayISODate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Check that a value is a real calendar date in YYYY-MM-DD format.
 */
export function isISODateString(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);

  return date.getFullYear() === year
    && date.getMonth() === month - 1
    && date.getDate() === day;
}

/**
 * Format a validated YYYY-MM-DD date as a readable calendar date without
 * shifting it through UTC.
 */
export function formatDisplayDate(value) {
  if (!isISODateString(value)) {
    return '';
  }

  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);

  if (typeof Intl !== 'undefined' && typeof Intl.DateTimeFormat === 'function') {
    try {
      return new Intl.DateTimeFormat('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }).format(date);
    } catch (error) {
      // Fall through to the plain-text date below.
    }
  }

  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${day} ${monthNames[month - 1]} ${year}`;
}

/**
 * Validate an email address only when a value is supplied.
 */
export function isValidEmail(value) {
  const email = String(value ?? '').trim();

  if (email === '') {
    return true;
  }

  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/**
 * Parse a finite number from an input value. Returns null when invalid.
 */
export function parseFiniteNumber(value) {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }

  if (typeof value !== 'string') {
    return null;
  }

  const trimmed = value.trim();

  if (trimmed === '') {
    return null;
  }

  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Format an integer minor-unit amount with Intl.NumberFormat where available.
 */
export function formatCurrency(minorUnits, options = {}) {
  const {
    locale = 'en-NG',
    currency = 'NGN',
    fractionDigits = 2,
  } = options;
  const safeMinor = Number.isFinite(minorUnits) ? Math.round(minorUnits) : 0;
  const major = safeMinor / (10 ** fractionDigits);

  if (typeof Intl !== 'undefined' && typeof Intl.NumberFormat === 'function') {
    try {
      return new Intl.NumberFormat(locale, {
        style: 'currency',
        currency,
        minimumFractionDigits: fractionDigits,
        maximumFractionDigits: fractionDigits,
      }).format(major);
    } catch (error) {
      // Fall through to the plain-text fallback below.
    }
  }

  const fixed = major.toFixed(fractionDigits);
  const [whole, fraction] = fixed.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return fraction ? `${currency} ${grouped}.${fraction}` : `${currency} ${grouped}`;
}

/**
 * Format an ISO timestamp for a compact local time label.
 */
export function formatLocalTime(isoString) {
  const date = new Date(isoString);

  if (Number.isNaN(date.getTime())) {
    return '';
  }

  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
