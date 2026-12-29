import {
  ACCEPTED_LOGO_TYPES,
  CURRENCIES,
  MAX_LOGO_BYTES,
  createBusinessSnapshot,
  createEmptyItem,
  isSupportedCurrency,
  normalizeBusinessProfile,
} from './data.js';
import { loadAppData, saveAppData } from './storage.js';
import {
  calculateInvoiceTotals,
  calculateLineTotal,
  formatMinorCurrency,
} from './calculations.js';
import {
  createClearedItem,
  createDraftInvoice,
  isInvoiceNumberDuplicate,
  touchInvoice,
  validateInvoice,
} from './invoice.js';
import { createScrollMotion } from './motion.js';
import { formatLocalTime, isValidEmail, parseFiniteNumber } from './utils.js';

const DEFAULT_VIEW = 'invoices';
const AUTOSAVE_DELAY = 650;
const LOGO_MAX_DIMENSION = 480;
const LOGO_MAX_DATA_LENGTH = 700000;

const VIEW_CONFIG = {
  invoices: {
    documentTitle: 'Invoices · Talliq',
    headingId: 'invoices-title',
  },
  editor: {
    documentTitle: 'New invoice · Talliq',
    headingId: 'editor-title',
  },
  settings: {
    documentTitle: 'Business settings · Talliq',
    headingId: 'settings-title',
  },
};

const STATIC_VALIDATION_FIELDS = [
  { key: 'invoiceNumber', inputId: 'invoice-number', errorId: 'invoice-number-error' },
  { key: 'issueDate', inputId: 'invoice-issue-date', errorId: 'invoice-issue-date-error' },
  { key: 'dueDate', inputId: 'invoice-due-date', errorId: 'invoice-due-date-error', warningId: 'invoice-due-date-warning' },
  { key: 'currency', inputId: 'invoice-currency', errorId: 'invoice-currency-error' },
  { key: 'clientName', inputId: 'client-name', errorId: 'client-name-error' },
  { key: 'clientEmail', inputId: 'client-email', errorId: 'client-email-error' },
  { key: 'discountValue', inputId: 'invoice-discount-value', errorId: 'invoice-discount-error', warningId: 'invoice-discount-warning' },
  { key: 'taxRate', inputId: 'invoice-tax-rate', errorId: 'invoice-tax-rate-error' },
];

const STATIC_TOUCH_KEYS = {
  'invoice-number': 'invoiceNumber',
  'invoice-issue-date': 'issueDate',
  'invoice-due-date': 'dueDate',
  'invoice-currency': 'currency',
  'invoice-status': 'status',
  'client-name': 'clientName',
  'client-email': 'clientEmail',
  'invoice-discount-value': 'discountValue',
  'invoice-tax-rate': 'taxRate',
};

const appState = {
  currentView: DEFAULT_VIEW,
  data: null,
  storageIssue: null,
  explicitSaveRequired: false,
  editor: {
    invoice: null,
    isNew: false,
    dirty: false,
    saveTimer: null,
    touched: new Set(),
    rawErrors: new Map(),
    showAllErrors: false,
  },
  settings: {
    logoDataUrl: '',
    logoProcessing: null,
    dirty: false,
  },
};

const scrollMotion = createScrollMotion();

function byId(id) {
  return document.getElementById(id);
}

function createIcon(symbolId) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');

  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', `#${symbolId}`);
  svg.append(use);
  return svg;
}

function isKnownView(viewName) {
  return Object.prototype.hasOwnProperty.call(VIEW_CONFIG, viewName);
}

function findActiveInvoice() {
  const activeId = appState.data?.preferences?.activeInvoiceId;
  if (!activeId) {
    return null;
  }
  return appState.data.invoices.find((invoice) => invoice.id === activeId) || null;
}

function updateDashboardCopy() {
  const label = byId('dashboard-create-label');
  const hint = byId('create-invoice-help');
  const active = findActiveInvoice();

  if (!label || !hint) {
    return;
  }

  if (active) {
    label.textContent = 'Continue draft';
    hint.textContent = active.invoiceNumber
      ? `Pick up draft ${active.invoiceNumber} — stored in this browser.`
      : 'Pick up your saved invoice draft in this browser.';
  } else {
    label.textContent = 'Create invoice';
    hint.textContent = 'Your draft saves automatically in this browser.';
  }
}

function getIssueCopy(issue) {
  switch (issue?.type) {
    case 'corrupt':
      return {
        title: 'Saved data could not be read',
        message: 'The Talliq data stored in this browser is malformed and was left untouched. You can keep working; saving a draft or settings will replace it with fresh data.',
      };
    case 'unsupported-version':
      return {
        title: 'Saved data is from a newer Talliq version',
        message: 'This version cannot read the stored data, so it was left untouched. Saving a draft or settings will replace it with this version’s format.',
      };
    case 'unavailable':
      return {
        title: 'Local storage is unavailable',
        message: 'Talliq still works in this session, but changes cannot be saved after a refresh or closing this tab. Check your browser’s privacy and storage settings.',
      };
    case 'quota':
      return {
        title: 'Local storage is full',
        message: 'Changes could not be saved. Try removing the logo or clearing browser data for this site, then save again.',
      };
    case 'serialization':
      return {
        title: 'Changes could not be saved',
        message: 'The current data could not be prepared for local storage. Your work remains available in this session.',
      };
    default:
      return {
        title: 'Changes could not be saved',
        message: 'Local saving failed. Your work remains available in this session.',
      };
  }
}

function showAppNotice(issue) {
  const notice = byId('app-notice');
  if (!notice) {
    return;
  }

  notice.replaceChildren();

  if (!issue) {
    notice.hidden = true;
    return;
  }

  const copy = getIssueCopy(issue);
  const body = document.createElement('div');
  body.className = 'app-notice__body';

  const title = document.createElement('p');
  title.className = 'app-notice__title';
  title.textContent = copy.title;

  const message = document.createElement('p');
  message.className = 'app-notice__text';
  message.textContent = copy.message;

  body.append(title, message);
  notice.append(createIcon('icon-info'), body);
  notice.hidden = false;
}

function getSaveFailureText(noun, issue) {
  switch (issue?.type) {
    case 'quota':
      return `Could not save ${noun} — local storage is full. Remove the logo or clear browser data for this site, then try again.`;
    case 'unavailable':
      return `Could not save ${noun} — local storage is unavailable in this browser. Your work stays in this session only.`;
    case 'serialization':
      return `Could not save ${noun} — the data could not be prepared for storage.`;
    default:
      return `Could not save ${noun}. Your work remains available in this session.`;
  }
}

function handleStorageFailure(issue) {
  appState.storageIssue = issue;
  if (issue?.type === 'quota' || issue?.type === 'unavailable' || issue?.type === 'serialization') {
    appState.explicitSaveRequired = true;
  }
  showAppNotice(issue);
}

function clearStorageIssue() {
  appState.storageIssue = null;
  appState.explicitSaveRequired = false;
  showAppNotice(null);
}

function getAutosavePausedText() {
  if (appState.storageIssue?.type === 'quota') {
    return 'Not saved — local storage is full. Free some space, then choose Save draft.';
  }
  if (appState.storageIssue?.type === 'unavailable') {
    return 'Not saved — local storage is unavailable. Your work stays in this session.';
  }
  return 'Not saved automatically — choose Save draft to replace the stored data.';
}

function updateEditorSaveStatus(message, tone = 'neutral') {
  const status = byId('editor-save-status');
  if (!status) {
    return;
  }
  status.textContent = message;
  status.dataset.tone = tone;
}

function updateSettingsStatus(message, tone = 'neutral') {
  const status = byId('settings-save-status');
  if (!status) {
    return;
  }
  status.textContent = message;
  status.dataset.tone = tone;
}

function populateCurrencySelect(select) {
  if (!select) {
    return;
  }

  select.replaceChildren();
  CURRENCIES.forEach((currency) => {
    const option = document.createElement('option');
    option.value = currency.code;
    option.textContent = `${currency.code} — ${currency.name}`;
    select.append(option);
  });
}

function initCurrencySelects() {
  populateCurrencySelect(byId('invoice-currency'));
  populateCurrencySelect(byId('settings-currency'));
}

/* Settings ----------------------------------------------------------------- */

function clearSettingsError(inputId, errorId) {
  const input = byId(inputId);
  const error = byId(errorId);
  if (input) {
    input.removeAttribute('aria-invalid');
  }
  if (error) {
    error.textContent = '';
    error.hidden = true;
  }
}

function showSettingsError(inputId, errorId, message) {
  const input = byId(inputId);
  const error = byId(errorId);
  if (input) {
    input.setAttribute('aria-invalid', 'true');
  }
  if (error) {
    error.textContent = message;
    error.hidden = false;
  }
}

function renderSettingsLogo(dataUrl) {
  const image = byId('settings-logo-image');
  const placeholder = byId('settings-logo-placeholder');
  const removeButton = byId('settings-logo-remove');

  if (!image || !placeholder || !removeButton) {
    return;
  }

  if (dataUrl) {
    image.src = dataUrl;
    image.hidden = false;
    placeholder.hidden = true;
    removeButton.disabled = false;
  } else {
    image.hidden = true;
    image.removeAttribute('src');
    placeholder.hidden = false;
    removeButton.disabled = true;
  }
}

function populateSettingsForm(profile) {
  const source = profile || normalizeBusinessProfile();
  const fieldValues = {
    'settings-business-name': source.businessName,
    'settings-email': source.email,
    'settings-phone': source.phone,
    'settings-address': source.address,
    'settings-website': source.website,
    'settings-currency': source.defaultCurrency,
    'settings-tax-label': source.defaultTaxLabel,
    'settings-tax-rate': String(source.defaultTaxRate),
    'settings-payment-instructions': source.defaultPaymentInstructions,
  };

  Object.entries(fieldValues).forEach(([id, value]) => {
    const field = byId(id);
    if (field) {
      field.value = value;
    }
  });

  appState.settings.logoDataUrl = source.logoDataUrl;
  renderSettingsLogo(source.logoDataUrl);
  clearSettingsError('settings-email', 'settings-email-error');
  clearSettingsError('settings-tax-rate', 'settings-tax-rate-error');
  clearSettingsError('settings-logo-input', 'settings-logo-error');
}

function initSettingsForm() {
  populateSettingsForm(appState.data.businessProfile);
  updateSettingsStatus('Settings load from this browser and are saved when you choose Save settings.');
}

function validateSettingsForm() {
  let valid = true;
  let firstInvalid = null;
  const email = byId('settings-email');
  const taxRate = byId('settings-tax-rate');
  const emailValue = email ? email.value : '';
  const taxRateRaw = taxRate ? taxRate.value : '';
  let taxRateValue = 0;

  if (!isValidEmail(emailValue)) {
    showSettingsError('settings-email', 'settings-email-error', 'Enter a valid email address.');
    valid = false;
    firstInvalid = firstInvalid || email;
  } else {
    clearSettingsError('settings-email', 'settings-email-error');
  }

  if (taxRate?.validity?.badInput) {
    showSettingsError('settings-tax-rate', 'settings-tax-rate-error', 'Enter a tax rate between 0 and 100.');
    valid = false;
    firstInvalid = firstInvalid || taxRate;
  } else if (taxRateRaw.trim() === '') {
    taxRateValue = 0;
    clearSettingsError('settings-tax-rate', 'settings-tax-rate-error');
  } else {
    const parsed = parseFiniteNumber(taxRateRaw);
    if (parsed === null || parsed < 0 || parsed > 100) {
      showSettingsError('settings-tax-rate', 'settings-tax-rate-error', 'Enter a tax rate between 0 and 100.');
      valid = false;
      firstInvalid = firstInvalid || taxRate;
    } else {
      taxRateValue = parsed;
      clearSettingsError('settings-tax-rate', 'settings-tax-rate-error');
    }
  }

  return { valid, firstInvalid, taxRateValue };
}

function handleSettingsInput(event) {
  const target = event.target;
  if (!(target instanceof HTMLElement) || target.id === 'settings-logo-input') {
    return;
  }

  if (target.id === 'settings-email') {
    clearSettingsError('settings-email', 'settings-email-error');
  }
  if (target.id === 'settings-tax-rate') {
    clearSettingsError('settings-tax-rate', 'settings-tax-rate-error');
  }

  appState.settings.dirty = true;
  const status = byId('settings-save-status');
  const message = 'Unsaved changes — choose Save settings to keep them.';
  if (status && status.textContent !== message) {
    updateSettingsStatus(message);
  }
}

function handleSettingsFocusOut(event) {
  const target = event.target;
  if (!(target instanceof HTMLElement)) {
    return;
  }

  if (target.id === 'settings-email') {
    if (!isValidEmail(target.value)) {
      showSettingsError('settings-email', 'settings-email-error', 'Enter a valid email address.');
    } else {
      clearSettingsError('settings-email', 'settings-email-error');
    }
  }

  if (target.id === 'settings-tax-rate') {
    const raw = target.value.trim();
    const parsed = raw === '' ? 0 : parseFiniteNumber(raw);
    if (target.validity?.badInput || parsed === null || parsed < 0 || parsed > 100) {
      showSettingsError('settings-tax-rate', 'settings-tax-rate-error', 'Enter a tax rate between 0 and 100.');
    } else {
      clearSettingsError('settings-tax-rate', 'settings-tax-rate-error');
    }
  }
}

function validateLogoFile(file) {
  if (!ACCEPTED_LOGO_TYPES.includes(file.type)) {
    return 'Choose a PNG, JPEG, WebP or GIF image.';
  }
  if (file.size > MAX_LOGO_BYTES) {
    return 'Logo must be 1 MB or smaller.';
  }
  return '';
}

function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not decode image.'));
    };
    image.src = objectUrl;
  });
}

function renderCompressedLogo(image, maxDimension, quality) {
  const width = image.naturalWidth;
  const height = image.naturalHeight;

  if (!width || !height) {
    throw new Error('Image has no dimensions.');
  }

  const scale = Math.min(1, maxDimension / Math.max(width, height));
  const targetWidth = Math.max(1, Math.round(width * scale));
  const targetHeight = Math.max(1, Math.round(height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('Canvas is unavailable.');
  }

  context.clearRect(0, 0, targetWidth, targetHeight);
  context.drawImage(image, 0, 0, targetWidth, targetHeight);

  let dataUrl = canvas.toDataURL('image/webp', quality);
  if (!dataUrl.startsWith('data:image/webp')) {
    dataUrl = canvas.toDataURL('image/png');
  }
  return dataUrl;
}

async function compressLogoFile(file) {
  const image = await loadImageFromFile(file);
  const attempts = [
    { dimension: LOGO_MAX_DIMENSION, quality: 0.82 },
    { dimension: 320, quality: 0.76 },
    { dimension: 240, quality: 0.72 },
  ];
  let smallest = '';

  for (const attempt of attempts) {
    const dataUrl = renderCompressedLogo(image, attempt.dimension, attempt.quality);
    smallest = dataUrl;
    if (dataUrl.length <= LOGO_MAX_DATA_LENGTH) {
      return dataUrl;
    }
  }

  if (!smallest || smallest.length > 1500000) {
    throw new Error('Logo is too large after compression.');
  }

  return smallest;
}

async function processLogoSelection(file) {
  const input = byId('settings-logo-input');
  const logoError = validateLogoFile(file);

  if (logoError) {
    showSettingsError('settings-logo-input', 'settings-logo-error', logoError);
    updateSettingsStatus('Logo not added — check the file type and size.', 'error');
    if (input) {
      input.value = '';
    }
    return;
  }

  clearSettingsError('settings-logo-input', 'settings-logo-error');
  updateSettingsStatus('Preparing logo preview…');

  try {
    const dataUrl = await compressLogoFile(file);
    appState.settings.logoDataUrl = dataUrl;
    appState.settings.dirty = true;
    renderSettingsLogo(dataUrl);
    updateSettingsStatus('Logo preview ready — choose Save settings to keep it.');
  } catch (error) {
    showSettingsError(
      'settings-logo-input',
      'settings-logo-error',
      'That image could not be read or compressed. Try a smaller PNG, JPEG, WebP or GIF file.',
    );
    updateSettingsStatus('Logo not added — the image could not be processed.', 'error');
  } finally {
    if (input) {
      input.value = '';
    }
  }
}

function handleSettingsChange(event) {
  const target = event.target;
  if (!(target instanceof HTMLElement)) {
    return;
  }

  if (target.id === 'settings-logo-input') {
    const input = target;
    const file = input.files && input.files[0];
    if (!file) {
      return;
    }

    clearSettingsError('settings-logo-input', 'settings-logo-error');
    const promise = processLogoSelection(file);
    appState.settings.logoProcessing = promise;
    promise.finally(() => {
      if (appState.settings.logoProcessing === promise) {
        appState.settings.logoProcessing = null;
      }
    });
  }
}

function handleRemoveLogo() {
  if (!appState.settings.logoDataUrl) {
    return;
  }

  appState.settings.logoDataUrl = '';
  appState.settings.dirty = true;
  renderSettingsLogo('');
  clearSettingsError('settings-logo-input', 'settings-logo-error');
  const input = byId('settings-logo-input');
  if (input) {
    input.value = '';
    input.focus();
  }
  updateSettingsStatus('Logo removed — choose Save settings to apply.');
}

async function handleSettingsSubmit(event) {
  event.preventDefault();

  if (appState.settings.logoProcessing) {
    await appState.settings.logoProcessing;
  }

  const validation = validateSettingsForm();
  if (!validation.valid) {
    updateSettingsStatus('Settings not saved — fix the highlighted fields.', 'error');
    if (validation.firstInvalid) {
      validation.firstInvalid.focus();
    }
    return;
  }

  const profile = normalizeBusinessProfile({
    businessName: byId('settings-business-name')?.value || '',
    logoDataUrl: appState.settings.logoDataUrl,
    email: byId('settings-email')?.value || '',
    phone: byId('settings-phone')?.value || '',
    address: byId('settings-address')?.value || '',
    website: byId('settings-website')?.value || '',
    defaultCurrency: byId('settings-currency')?.value || 'NGN',
    defaultPaymentInstructions: byId('settings-payment-instructions')?.value || '',
    defaultTaxLabel: byId('settings-tax-label')?.value || 'VAT',
    defaultTaxRate: validation.taxRateValue,
  });

  appState.data.businessProfile = profile;
  const result = saveAppData(appState.data);

  if (!result.ok) {
    handleStorageFailure(result.issue);
    updateSettingsStatus(getSaveFailureText('settings', result.issue), 'error');
    return;
  }

  clearStorageIssue();
  appState.settings.dirty = false;
  populateSettingsForm(profile);
  updateSettingsStatus(`Settings saved on this device at ${formatLocalTime(new Date().toISOString())}.`, 'success');
  refreshPristineEditorDraft(profile);
}

/* Editor ------------------------------------------------------------------- */

function formatInputNumber(value) {
  return typeof value === 'number' && Number.isFinite(value) ? String(value) : '0';
}

function formatRateDisplay(value) {
  if (!Number.isFinite(value)) {
    return '0';
  }
  return String(Number(value.toFixed(4)));
}

function refreshPristineEditorDraft(profile) {
  const editor = appState.editor;
  if (!editor.invoice || !editor.isNew) {
    return;
  }

  const invoice = editor.invoice;
  // Unsaved drafts pick up the latest business snapshot at save time. Once a
  // draft is saved, later profile edits only affect future invoices.
  invoice.businessSnapshot = createBusinessSnapshot(profile);

  if (editor.dirty) {
    updateBusinessSnapshotUI(invoice);
    return;
  }

  invoice.currency = profile.defaultCurrency;
  invoice.tax.label = profile.defaultTaxLabel;
  invoice.tax.rate = profile.defaultTaxRate;
  invoice.payment.instructions = profile.defaultPaymentInstructions;
  editor.touched.clear();
  editor.rawErrors.clear();
  editor.showAllErrors = false;
  populateEditorForm(invoice);
  renderItems();
  refreshEditorOutputs();
}

function populateEditorForm(invoice) {
  const values = {
    'invoice-number': invoice.invoiceNumber,
    'invoice-status': invoice.status,
    'invoice-issue-date': invoice.issueDate,
    'invoice-due-date': invoice.dueDate,
    'invoice-currency': invoice.currency,
    'invoice-reference': invoice.reference,
    'client-name': invoice.client.name,
    'client-email': invoice.client.email,
    'client-phone': invoice.client.phone,
    'client-address': invoice.client.address,
    'client-reference': invoice.client.reference,
    'invoice-discount-type': invoice.discount.type,
    'invoice-discount-value': formatInputNumber(invoice.discount.value),
    'invoice-tax-label': invoice.tax.label,
    'invoice-tax-rate': formatInputNumber(invoice.tax.rate),
    'payment-instructions': invoice.payment.instructions,
    'payment-bank-name': invoice.payment.bankName,
    'payment-account-name': invoice.payment.accountName,
    'payment-account-number': invoice.payment.accountNumber,
    'payment-reference': invoice.payment.reference,
    'invoice-notes': invoice.notes,
  };

  Object.entries(values).forEach(([id, value]) => {
    const field = byId(id);
    if (field) {
      field.value = value;
    }
  });

  updateBusinessSnapshotUI(invoice);
  updateDiscountLabel();
}

function updateBusinessSnapshotUI(invoice) {
  const snapshot = invoice.businessSnapshot || {};
  const name = String(snapshot.businessName || '').trim();
  const nameElement = byId('editor-business-name');
  const detailsElement = byId('editor-business-details');
  const logoWrap = byId('editor-business-logo-wrap');
  const logoImage = byId('editor-business-logo');
  const logoPlaceholder = byId('editor-business-logo-placeholder');

  if (nameElement) {
    nameElement.textContent = name || 'No business name saved yet';
  }

  if (detailsElement) {
    const details = [
      snapshot.email,
      snapshot.phone,
      snapshot.website,
      String(snapshot.address || '').replace(/\s*\n\s*/g, ', '),
    ]
      .map((value) => String(value || '').trim())
      .filter(Boolean);
    detailsElement.textContent = details.join(' · ');
    detailsElement.hidden = details.length === 0;
  }

  if (logoWrap && logoImage && logoPlaceholder) {
    if (snapshot.logoDataUrl) {
      logoImage.src = snapshot.logoDataUrl;
      logoImage.hidden = false;
      logoWrap.hidden = false;
      logoPlaceholder.hidden = true;
    } else {
      logoImage.hidden = true;
      logoImage.removeAttribute('src');
      logoWrap.hidden = true;
      logoPlaceholder.hidden = false;
    }
  }
}

function updateDiscountLabel() {
  const invoice = appState.editor.invoice;
  const label = byId('invoice-discount-value-label');
  if (!invoice || !label) {
    return;
  }

  label.textContent = invoice.discount.type === 'fixed'
    ? `Discount amount (${invoice.currency})`
    : 'Discount percentage';
}

function createLabeledField(labelText, input, errorId) {
  const field = document.createElement('div');
  field.className = 'field';

  const label = document.createElement('label');
  label.className = 'field__label';
  label.htmlFor = input.id;
  label.textContent = labelText;

  field.append(label, input);

  if (errorId) {
    const error = document.createElement('p');
    error.className = 'field__error';
    error.id = errorId;
    error.hidden = true;
    field.append(error);
  }

  return field;
}

function createItemInput(item, fieldName, type, options = {}) {
  const input = document.createElement('input');
  input.className = 'input';
  input.id = `${item.id}-${fieldName}`;
  input.type = type;
  input.value = fieldName === 'description'
    ? String(item[fieldName] || '')
    : formatInputNumber(item[fieldName]);
  input.dataset.itemField = fieldName;
  input.autocomplete = 'off';
  input.setAttribute('aria-describedby', `${item.id}-${fieldName}-error`);

  if (options.inputMode) {
    input.setAttribute('inputmode', options.inputMode);
  }
  if (options.min !== undefined) {
    input.min = options.min;
  }
  if (options.step) {
    input.step = options.step;
  }

  return input;
}

function createItemRow(item, index) {
  const invoice = appState.editor.invoice;
  const itemCount = invoice.items.length;
  const row = document.createElement('div');
  row.className = 'line-item';
  row.dataset.itemId = item.id;
  row.setAttribute('role', 'group');
  row.setAttribute('aria-labelledby', `${item.id}-heading`);

  const header = document.createElement('div');
  header.className = 'line-item__header';

  const heading = document.createElement('p');
  heading.className = 'line-item__number';
  heading.id = `${item.id}-heading`;
  heading.textContent = `Item ${index + 1}`;

  const removeButton = document.createElement('button');
  removeButton.className = 'btn btn--ghost line-item__remove';
  removeButton.type = 'button';
  removeButton.dataset.action = 'remove-item';
  removeButton.dataset.itemId = item.id;
  const actionLabel = itemCount > 1 ? 'Remove' : 'Clear';
  removeButton.setAttribute('aria-label', `${actionLabel} item ${index + 1}`);
  removeButton.append(createIcon('icon-trash'));

  const actionText = document.createElement('span');
  actionText.textContent = actionLabel;
  removeButton.append(actionText);
  header.append(heading, removeButton);

  const grid = document.createElement('div');
  grid.className = 'line-item__grid';

  const descriptionInput = createItemInput(item, 'description', 'text');
  const descriptionField = createLabeledField('Description', descriptionInput, `${item.id}-description-error`);
  descriptionField.classList.add('line-item__description');

  const quantityInput = createItemInput(item, 'quantity', 'number', {
    inputMode: 'decimal',
    min: '0',
    step: 'any',
  });
  const quantityField = createLabeledField('Quantity', quantityInput, `${item.id}-quantity-error`);

  const priceInput = createItemInput(item, 'unitPrice', 'number', {
    inputMode: 'decimal',
    min: '0',
    step: '0.01',
  });
  const priceField = createLabeledField(`Unit price (${invoice.currency})`, priceInput, `${item.id}-unitPrice-error`);
  const priceLabel = priceField.querySelector('label');
  if (priceLabel) {
    priceLabel.dataset.priceLabel = 'true';
  }

  const totalField = document.createElement('div');
  totalField.className = 'field line-item__total';
  const totalLabel = document.createElement('span');
  totalLabel.className = 'field__label';
  totalLabel.textContent = 'Line total';
  const totalOutput = document.createElement('output');
  totalOutput.className = 'line-item__total-value';
  totalOutput.id = `${item.id}-line-total`;
  totalOutput.htmlFor = `${item.id}-quantity ${item.id}-unitPrice`;
  totalOutput.textContent = formatMinorCurrency(calculateLineTotal(item, invoice.currency), invoice.currency);
  totalField.append(totalLabel, totalOutput);

  grid.append(descriptionField, quantityField, priceField, totalField);
  row.append(header, grid);
  return row;
}

function renderItems() {
  const container = byId('line-items');
  const invoice = appState.editor.invoice;
  if (!container || !invoice) {
    return;
  }

  container.replaceChildren();
  invoice.items.forEach((item, index) => {
    container.append(createItemRow(item, index));
  });
}

function selectInvoiceItem(itemId) {
  return appState.editor.invoice?.items.find((item) => item.id === itemId) || null;
}

function updateNumericField(input, key, emptyValue, emptyMessage, invalidMessage) {
  let value = emptyValue;
  let message = '';

  if (input.validity && input.validity.badInput) {
    message = invalidMessage;
  } else if (input.value.trim() === '') {
    value = emptyValue;
    message = emptyMessage;
  } else {
    const parsed = parseFiniteNumber(input.value);
    if (parsed === null) {
      value = emptyValue;
      message = invalidMessage;
    } else {
      value = parsed;
    }
  }

  if (message) {
    appState.editor.rawErrors.set(key, message);
  } else {
    appState.editor.rawErrors.delete(key);
  }

  appState.editor.touched.add(key);
  return value;
}

function updateItemInput(target) {
  const row = target.closest('.line-item');
  if (!row) {
    return false;
  }

  const item = selectInvoiceItem(row.dataset.itemId);
  const fieldName = target.dataset.itemField;
  if (!item || !fieldName) {
    return false;
  }

  const key = `${item.id}-${fieldName}`;
  if (fieldName === 'description') {
    item.description = target.value;
    appState.editor.touched.add(key);
  } else if (fieldName === 'quantity') {
    item.quantity = updateNumericField(
      target,
      key,
      0,
      'Enter a quantity greater than zero.',
      'Enter a valid quantity.',
    );
  } else if (fieldName === 'unitPrice') {
    item.unitPrice = updateNumericField(
      target,
      key,
      0,
      'Enter a unit price of zero or more.',
      'Enter a valid unit price.',
    );
  } else {
    return false;
  }

  return true;
}

function updateStaticEditorField(target) {
  const invoice = appState.editor.invoice;
  const id = target.id;

  switch (id) {
    case 'invoice-number':
      invoice.invoiceNumber = target.value;
      appState.editor.touched.add('invoiceNumber');
      break;
    case 'invoice-status':
      invoice.status = target.value;
      appState.editor.touched.add('status');
      break;
    case 'invoice-issue-date':
      invoice.issueDate = target.value;
      appState.editor.touched.add('issueDate');
      break;
    case 'invoice-due-date':
      invoice.dueDate = target.value;
      appState.editor.touched.add('dueDate');
      break;
    case 'invoice-currency':
      if (isSupportedCurrency(target.value)) {
        invoice.currency = target.value;
      }
      appState.editor.touched.add('currency');
      break;
    case 'invoice-reference':
      invoice.reference = target.value;
      break;
    case 'client-name':
      invoice.client.name = target.value;
      appState.editor.touched.add('clientName');
      break;
    case 'client-email':
      invoice.client.email = target.value;
      appState.editor.touched.add('clientEmail');
      break;
    case 'client-phone':
      invoice.client.phone = target.value;
      break;
    case 'client-address':
      invoice.client.address = target.value;
      break;
    case 'client-reference':
      invoice.client.reference = target.value;
      break;
    case 'invoice-discount-type':
      invoice.discount.type = target.value === 'fixed' ? 'fixed' : 'percentage';
      appState.editor.touched.add('discountValue');
      break;
    case 'invoice-discount-value':
      invoice.discount.value = updateNumericField(
        target,
        'discountValue',
        0,
        '',
        'Enter a valid discount.',
      );
      break;
    case 'invoice-tax-label':
      invoice.tax.label = target.value;
      break;
    case 'invoice-tax-rate':
      invoice.tax.rate = updateNumericField(
        target,
        'taxRate',
        0,
        '',
        'Enter a valid tax rate.',
      );
      break;
    case 'payment-instructions':
      invoice.payment.instructions = target.value;
      break;
    case 'payment-bank-name':
      invoice.payment.bankName = target.value;
      break;
    case 'payment-account-name':
      invoice.payment.accountName = target.value;
      break;
    case 'payment-account-number':
      invoice.payment.accountNumber = target.value;
      break;
    case 'payment-reference':
      invoice.payment.reference = target.value;
      break;
    case 'invoice-notes':
      invoice.notes = target.value;
      break;
    default:
      return false;
  }

  return true;
}

function handleEditorFieldEvent(event) {
  const target = event.target;
  if (!(target instanceof HTMLElement) || !appState.editor.invoice) {
    return;
  }

  const handled = target.closest('#line-items')
    ? updateItemInput(target)
    : updateStaticEditorField(target);

  if (!handled) {
    return;
  }

  refreshEditorOutputs();
  scheduleAutosave();
}

function getEditorValidationKey(target) {
  if (!(target instanceof HTMLElement)) {
    return null;
  }

  if (target.closest('#line-items')) {
    const row = target.closest('.line-item');
    const fieldName = target.dataset.itemField;
    if (row && fieldName) {
      return `${row.dataset.itemId}-${fieldName}`;
    }
    return null;
  }

  return STATIC_TOUCH_KEYS[target.id] || null;
}

function handleEditorFocusOut(event) {
  const key = getEditorValidationKey(event.target);
  if (!key) {
    return;
  }

  appState.editor.touched.add(key);
  updateValidationUI();
}

function handleAddItem() {
  const invoice = appState.editor.invoice;
  if (!invoice) {
    return;
  }

  const item = createEmptyItem();
  invoice.items.push(item);
  appState.editor.rawErrors.clear();
  renderItems();
  refreshEditorOutputs();
  scheduleAutosave();

  const input = byId(`${item.id}-description`);
  if (input) {
    input.focus();
  }
}

function removeTouchedForItem(itemId) {
  const editor = appState.editor;
  Array.from(editor.touched).forEach((key) => {
    if (key.startsWith(`${itemId}-`)) {
      editor.touched.delete(key);
    }
  });
  Array.from(editor.rawErrors.keys()).forEach((key) => {
    if (key.startsWith(`${itemId}-`)) {
      editor.rawErrors.delete(key);
    }
  });
}

function handleLineItemsClick(event) {
  const target = event.target;
  if (!(target instanceof Element)) {
    return;
  }

  const button = target.closest('[data-action="remove-item"]');
  const invoice = appState.editor.invoice;
  if (!button || !invoice || !button.closest('#line-items')) {
    return;
  }

  const itemId = button.dataset.itemId;
  const index = invoice.items.findIndex((item) => item.id === itemId);
  if (index === -1) {
    return;
  }

  let focusItemId = itemId;

  if (invoice.items.length > 1) {
    invoice.items.splice(index, 1);
    removeTouchedForItem(itemId);
    appState.editor.rawErrors.delete(itemId);
    const nextIndex = Math.min(index, invoice.items.length - 1);
    focusItemId = invoice.items[nextIndex].id;
  } else {
    const cleared = createClearedItem(invoice.items[0]);
    invoice.items[0] = cleared;
    removeTouchedForItem(itemId);
    focusItemId = cleared.id;
  }

  renderItems();
  refreshEditorOutputs();
  scheduleAutosave();

  const focusInput = byId(`${focusItemId}-description`);
  if (focusInput) {
    focusInput.focus();
  }
}

function updateLineItemTotals() {
  const invoice = appState.editor.invoice;
  if (!invoice) {
    return;
  }

  invoice.items.forEach((item) => {
    const output = byId(`${item.id}-line-total`);
    if (output) {
      output.textContent = formatMinorCurrency(
        calculateLineTotal(item, invoice.currency),
        invoice.currency,
      );
    }
  });
}

function updateTotalsUI() {
  const invoice = appState.editor.invoice;
  if (!invoice) {
    return;
  }

  const totals = calculateInvoiceTotals(invoice, invoice.currency);
  const subtotal = byId('summary-subtotal');
  const discount = byId('summary-discount');
  const taxable = byId('summary-taxable');
  const taxLabel = byId('summary-tax-label');
  const tax = byId('summary-tax');
  const total = byId('summary-total');

  if (subtotal) {
    subtotal.textContent = formatMinorCurrency(totals.subtotalMinor, invoice.currency);
  }
  if (discount) {
    const formatted = formatMinorCurrency(totals.discountMinor, invoice.currency);
    discount.textContent = totals.discountMinor > 0 ? `− ${formatted}` : formatted;
  }
  if (taxable) {
    taxable.textContent = formatMinorCurrency(totals.taxableMinor, invoice.currency);
  }
  if (taxLabel) {
    const label = String(invoice.tax.label || '').trim() || 'VAT';
    taxLabel.textContent = `${label} (${formatRateDisplay(totals.taxRate)}%)`;
  }
  if (tax) {
    tax.textContent = formatMinorCurrency(totals.taxMinor, invoice.currency);
  }
  if (total) {
    total.textContent = formatMinorCurrency(totals.totalMinor, invoice.currency);
  }

  document.querySelectorAll('[data-price-label]').forEach((label) => {
    label.textContent = `Unit price (${invoice.currency})`;
  });
}

function setFieldMessage(input, errorElement, message) {
  if (input) {
    if (message) {
      input.setAttribute('aria-invalid', 'true');
    } else {
      input.removeAttribute('aria-invalid');
    }
  }

  if (errorElement) {
    errorElement.textContent = message;
    errorElement.hidden = !message;
  }
}

function setWarningMessage(element, message) {
  if (!element) {
    return;
  }
  element.textContent = message || '';
  element.hidden = !message;
}

function updateValidationUI() {
  const invoice = appState.editor.invoice;
  if (!invoice) {
    return;
  }

  const editor = appState.editor;
  const validation = validateInvoice(invoice, appState.data);
  const displayErrors = { ...validation.errors };
  editor.rawErrors.forEach((message, key) => {
    displayErrors[key] = message;
  });

  const shouldShowError = (key) => (
    editor.showAllErrors
    || editor.touched.has(key)
    || editor.rawErrors.has(key)
    || (key === 'invoiceNumber' && isInvoiceNumberDuplicate(invoice, appState.data))
  );

  STATIC_VALIDATION_FIELDS.forEach((field) => {
    const input = byId(field.inputId);
    const error = byId(field.errorId);
    const message = shouldShowError(field.key) ? (displayErrors[field.key] || '') : '';
    setFieldMessage(input, error, message);

    if (field.warningId) {
      setWarningMessage(byId(field.warningId), validation.warnings[field.key]);
    }
  });

  invoice.items.forEach((item) => {
    ['description', 'quantity', 'unitPrice'].forEach((fieldName) => {
      const key = `${item.id}-${fieldName}`;
      const input = byId(key);
      const error = byId(`${key}-error`);
      const message = shouldShowError(key) ? (displayErrors[key] || '') : '';
      setFieldMessage(input, error, message);
    });
  });

  setWarningMessage(byId('editor-business-warning'), validation.warnings.businessName);
}

function refreshEditorOutputs() {
  const invoice = appState.editor.invoice;
  if (!invoice) {
    return;
  }

  updateDiscountLabel();
  updateLineItemTotals();
  updateTotalsUI();
  updateValidationUI();
}

function clearEditorSaveTimer() {
  if (appState.editor.saveTimer) {
    window.clearTimeout(appState.editor.saveTimer);
    appState.editor.saveTimer = null;
  }
}

function scheduleAutosave() {
  appState.editor.dirty = true;
  clearEditorSaveTimer();

  if (appState.explicitSaveRequired) {
    updateEditorSaveStatus(getAutosavePausedText(), 'error');
    return;
  }

  updateEditorSaveStatus('Saving changes…');
  appState.editor.saveTimer = window.setTimeout(() => {
    appState.editor.saveTimer = null;
    saveDraft(false);
  }, AUTOSAVE_DELAY);
}

function getBlockingErrorKeys(invoice, validation) {
  const keys = [];
  const add = (key) => {
    if (key && !keys.includes(key)) {
      keys.push(key);
    }
  };

  Object.keys(validation.errors).forEach((key) => {
    // Drafts may still be missing client names, item descriptions or quantities.
    if (key === 'clientName' || key.endsWith('-description')) {
      return;
    }
    if (key.endsWith('-quantity')) {
      const itemId = key.slice(0, -'-quantity'.length);
      const item = invoice.items.find((candidate) => candidate.id === itemId);
      if (item && item.quantity === 0) {
        return;
      }
    }
    add(key);
  });

  appState.editor.rawErrors.forEach((_, key) => add(key));
  return keys;
}

function focusValidationKey(key) {
  const staticField = STATIC_VALIDATION_FIELDS.find((field) => field.key === key);
  const input = staticField ? byId(staticField.inputId) : byId(key);
  if (input && typeof input.focus === 'function') {
    input.focus();
  }
}

function reserveInvoiceSequence(invoice) {
  const match = /^INV-\d{4}-(\d+)$/.exec(String(invoice.invoiceNumber || '').trim());
  if (!match) {
    return;
  }

  const nextSequence = Number(match[1]) + 1;
  const currentSequence = Number(appState.data.preferences.nextInvoiceSequence) || 1;
  if (Number.isFinite(nextSequence) && nextSequence > currentSequence) {
    appState.data.preferences.nextInvoiceSequence = nextSequence;
  }
}

function saveDraft(explicit) {
  const editor = appState.editor;
  const invoice = editor.invoice;
  if (!invoice) {
    return false;
  }

  if (!explicit && appState.explicitSaveRequired) {
    updateEditorSaveStatus(getAutosavePausedText(), 'error');
    return false;
  }

  const validation = validateInvoice(invoice, appState.data);
  const blockingKeys = getBlockingErrorKeys(invoice, validation);

  if (blockingKeys.length > 0) {
    blockingKeys.forEach((key) => editor.touched.add(key));
    updateValidationUI();
    const duplicateNumber = isInvoiceNumberDuplicate(invoice, appState.data);
    const message = duplicateNumber
      ? 'Not saved — this invoice number is already used by another saved invoice.'
      : 'Not saved — fix the highlighted fields, then try again.';
    updateEditorSaveStatus(message, 'error');
    if (explicit) {
      focusValidationKey(blockingKeys[0]);
    }
    return false;
  }

  touchInvoice(invoice);
  const existingIndex = appState.data.invoices.findIndex((candidate) => candidate.id === invoice.id);
  if (existingIndex === -1) {
    appState.data.invoices.push(invoice);
    reserveInvoiceSequence(invoice);
  } else {
    appState.data.invoices[existingIndex] = invoice;
  }
  appState.data.preferences.activeInvoiceId = invoice.id;

  const result = saveAppData(appState.data);
  if (!result.ok) {
    handleStorageFailure(result.issue);
    updateEditorSaveStatus(getSaveFailureText('draft', result.issue), 'error');
    return false;
  }

  clearStorageIssue();
  editor.isNew = false;
  editor.dirty = false;
  updateDashboardCopy();
  updateValidationUI();

  const errorCount = Object.keys(validation.errors).length;
  const time = formatLocalTime(new Date().toISOString());
  if (explicit && errorCount > 0) {
    updateEditorSaveStatus(`Draft saved on this device at ${time}. Some fields still need attention.`, 'success');
  } else {
    updateEditorSaveStatus(`Draft saved on this device at ${time}.`, 'success');
  }

  return true;
}

function flushEditorAutosave() {
  clearEditorSaveTimer();
  const editor = appState.editor;
  if (!editor.invoice || !editor.dirty || appState.explicitSaveRequired) {
    return;
  }
  saveDraft(false);
}

function handleEditorSubmit(event) {
  event.preventDefault();
  const editor = appState.editor;
  if (!editor.invoice) {
    return;
  }

  clearEditorSaveTimer();
  editor.showAllErrors = true;
  refreshEditorOutputs();
  saveDraft(true);
}

function ensureEditorLoaded() {
  const editor = appState.editor;
  if (editor.invoice) {
    return;
  }

  const active = findActiveInvoice();
  let invoice;
  let isNew = false;

  if (active) {
    invoice = active;
  } else {
    invoice = createDraftInvoice(appState.data);
    isNew = true;
  }

  editor.invoice = invoice;
  editor.isNew = isNew;
  editor.dirty = false;
  editor.touched.clear();
  editor.rawErrors.clear();
  editor.showAllErrors = false;

  populateEditorForm(invoice);
  renderItems();
  refreshEditorOutputs();

  if (isNew) {
    updateEditorSaveStatus('New draft — changes save automatically in this browser.');
  } else {
    const savedTime = formatLocalTime(invoice.updatedAt);
    updateEditorSaveStatus(
      savedTime
        ? `Draft restored — last saved on this device at ${savedTime}.`
        : 'Draft restored from this browser.',
    );
  }
}

/* Navigation and initialization ------------------------------------------- */

function showView(viewName, options = {}) {
  if (!isKnownView(viewName)) {
    return;
  }

  if (appState.currentView === 'editor' && viewName !== 'editor') {
    flushEditorAutosave();
  }

  if (viewName === 'editor') {
    ensureEditorLoaded();
  }

  const { focusHeading = false, scrollToTop = false } = options;
  appState.currentView = viewName;

  document.querySelectorAll('[data-view-panel]').forEach((panel) => {
    panel.hidden = panel.dataset.viewPanel !== viewName;
  });

  document.querySelectorAll('.nav-item[data-view]').forEach((item) => {
    if (item.dataset.view === viewName) {
      item.setAttribute('aria-current', 'page');
    } else {
      item.removeAttribute('aria-current');
    }
  });

  document.title = VIEW_CONFIG[viewName].documentTitle;
  scrollMotion.setActiveView(viewName);

  if (scrollToTop) {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }

  if (focusHeading) {
    const heading = byId(VIEW_CONFIG[viewName].headingId);
    if (heading) {
      heading.focus({ preventScroll: true });
    }
  }
}

function handleDocumentClick(event) {
  if (!(event.target instanceof Element)) {
    return;
  }

  const trigger = event.target.closest('[data-view]');
  if (!trigger) {
    return;
  }

  const viewName = trigger.dataset.view;
  if (!isKnownView(viewName)) {
    return;
  }

  event.preventDefault();
  showView(viewName, { focusHeading: true, scrollToTop: true });
}

function handleVisibilityChange() {
  if (document.visibilityState === 'hidden') {
    flushEditorAutosave();
  }
}

function initApp() {
  const loaded = loadAppData();
  appState.data = loaded.data;
  appState.storageIssue = loaded.issue;
  appState.explicitSaveRequired = Boolean(loaded.issue?.preserveExisting);

  initCurrencySelects();
  initSettingsForm();
  updateDashboardCopy();

  if (appState.storageIssue) {
    showAppNotice(appState.storageIssue);
  }

  document.addEventListener('click', handleDocumentClick);
  byId('add-item-button')?.addEventListener('click', handleAddItem);
  byId('line-items')?.addEventListener('click', handleLineItemsClick);

  const invoiceForm = byId('invoice-form');
  invoiceForm?.addEventListener('input', handleEditorFieldEvent);
  invoiceForm?.addEventListener('change', handleEditorFieldEvent);
  invoiceForm?.addEventListener('focusout', handleEditorFocusOut);
  invoiceForm?.addEventListener('submit', handleEditorSubmit);

  const settingsForm = byId('settings-form');
  settingsForm?.addEventListener('input', handleSettingsInput);
  settingsForm?.addEventListener('change', handleSettingsChange);
  settingsForm?.addEventListener('focusout', handleSettingsFocusOut);
  settingsForm?.addEventListener('submit', handleSettingsSubmit);
  byId('settings-logo-remove')?.addEventListener('click', handleRemoveLogo);

  document.addEventListener('visibilitychange', handleVisibilityChange);
  window.addEventListener('pagehide', flushEditorAutosave);

  showView(appState.currentView);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}
