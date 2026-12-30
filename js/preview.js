import { getCurrencyInfo, INVOICE_STATUSES } from './data.js';
import {
  calculateInvoiceTotals,
  calculateLineTotal,
  formatMinorCurrency,
  toMinorUnits,
} from './calculations.js';
import { formatDisplayDate } from './utils.js';

function clean(value) {
  return String(value ?? '').trim();
}

function hasText(value) {
  return clean(value) !== '';
}

function createElement(tagName, className = '', textContent = '') {
  const element = document.createElement(tagName);
  if (className) {
    element.className = className;
  }
  if (textContent !== '') {
    element.textContent = textContent;
  }
  return element;
}

function formatRate(value) {
  return Number.isFinite(value) ? String(Number(value.toFixed(4))) : '0';
}

function formatQuantity(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) {
    return '0';
  }

  if (typeof Intl !== 'undefined' && typeof Intl.NumberFormat === 'function') {
    try {
      return new Intl.NumberFormat('en-US', {
        maximumFractionDigits: 6,
      }).format(number);
    } catch (error) {
      // Fall through to the plain number below.
    }
  }

  return String(Number(number.toFixed(6)));
}

function formatUnitPrice(value, currency) {
  const number = Number(value);
  const safeValue = Number.isFinite(number) && number > 0 ? number : 0;
  return formatMinorCurrency(toMinorUnits(safeValue, currency), currency);
}

function createMultilineParagraph(className, value) {
  return createElement('p', `${className} invoice-doc__multiline`, clean(value));
}

function appendIdentity(parent, snapshot) {
  const logoDataUrl = clean(snapshot.logoDataUrl);
  const validLogo = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(logoDataUrl);

  if (validLogo) {
    const logoWrap = createElement('div', 'invoice-doc__logo-wrap');
    const image = document.createElement('img');
    image.className = 'invoice-doc__logo';
    image.src = logoDataUrl;
    image.alt = '';
    logoWrap.append(image);
    parent.append(logoWrap);
  }

  const businessName = clean(snapshot.businessName);
  const nameElement = createElement(
    'p',
    'invoice-doc__business-name',
    businessName || 'Business name not set',
  );
  if (!businessName) {
    nameElement.classList.add('invoice-doc__placeholder');
  }
  parent.append(nameElement);

  const contactLines = [snapshot.email, snapshot.phone, snapshot.website]
    .map(clean)
    .filter(Boolean);
  const address = clean(snapshot.address);

  if (contactLines.length > 0 || address) {
    const contact = createElement('div', 'invoice-doc__contact');
    contactLines.forEach((line) => contact.append(createElement('p', '', line)));
    if (address) {
      contact.append(createMultilineParagraph('invoice-doc__contact-address', address));
    }
    parent.append(contact);
  }
}

function createStatusBadge(status) {
  const safeStatus = INVOICE_STATUSES.includes(status) ? status : 'Draft';
  const badge = createElement(
    'span',
    `status status--${safeStatus.toLowerCase()} invoice-doc__status`,
  );
  const dot = createElement('span', 'status__dot');
  dot.setAttribute('aria-hidden', 'true');
  badge.append(dot, document.createTextNode(safeStatus));
  return badge;
}

function appendInvoiceHeader(article, invoice, snapshot) {
  const header = createElement('header', 'invoice-doc__header');

  const identity = createElement('div', 'invoice-doc__identity');
  appendIdentity(identity, snapshot);

  const heading = createElement('div', 'invoice-doc__heading');
  heading.append(createElement('p', 'invoice-doc__label', 'Invoice'));

  const invoiceNumber = clean(invoice.invoiceNumber);
  const numberElement = createElement(
    'p',
    'invoice-doc__number',
    invoiceNumber || 'Number not set',
  );
  if (!invoiceNumber) {
    numberElement.classList.add('invoice-doc__placeholder');
  }
  heading.append(numberElement, createStatusBadge(invoice.status));

  header.append(identity, heading);
  article.append(header);
}

function addMetaRow(list, label, value, placeholder = false) {
  const row = createElement('div', 'invoice-doc__meta-row');
  const term = createElement('dt', '', label);
  const description = createElement('dd', '', value);
  if (placeholder) {
    description.classList.add('invoice-doc__placeholder');
  }
  row.append(term, description);
  list.append(row);
}

function appendParties(article, invoice) {
  const client = invoice.client && typeof invoice.client === 'object' ? invoice.client : {};
  const parties = createElement('div', 'invoice-doc__parties');

  const billTo = createElement('section', 'invoice-doc__block invoice-doc__bill-to');
  billTo.append(createElement('h2', 'invoice-doc__section-title', 'Bill to'));

  const clientName = clean(client.name);
  const clientNameElement = createElement(
    'p',
    'invoice-doc__client-name',
    clientName || 'Client name not set',
  );
  if (!clientName) {
    clientNameElement.classList.add('invoice-doc__placeholder');
  }
  billTo.append(clientNameElement);

  const clientContact = createElement('div', 'invoice-doc__contact');
  [client.email, client.phone].map(clean).filter(Boolean).forEach((line) => {
    clientContact.append(createElement('p', '', line));
  });
  const clientAddress = clean(client.address);
  if (clientAddress) {
    clientContact.append(createMultilineParagraph('invoice-doc__contact-address', clientAddress));
  }
  if (clientContact.childElementCount > 0) {
    billTo.append(clientContact);
  }

  if (hasText(client.reference)) {
    const reference = createElement('p', 'invoice-doc__client-reference');
    reference.append(
      createElement('span', 'invoice-doc__inline-label', 'Client reference: '),
      document.createTextNode(clean(client.reference)),
    );
    billTo.append(reference);
  }

  const meta = createElement('section', 'invoice-doc__block invoice-doc__meta');
  const metaList = createElement('dl', 'invoice-doc__meta-list');

  const issueDate = formatDisplayDate(invoice.issueDate);
  addMetaRow(metaList, 'Issue date', issueDate || 'Not set', !issueDate);

  if (hasText(invoice.dueDate)) {
    const dueDate = formatDisplayDate(invoice.dueDate);
    addMetaRow(metaList, 'Due date', dueDate || 'Not set', !dueDate);
  }

  if (hasText(invoice.reference)) {
    addMetaRow(metaList, 'Reference', clean(invoice.reference));
  }

  meta.append(metaList);
  parties.append(billTo, meta);
  article.append(parties);
}

function appendItemCell(parent, label, value, extraClass = '') {
  const cell = createElement(
    'p',
    `invoice-item__cell${extraClass ? ` ${extraClass}` : ''}`,
  );
  cell.append(
    createElement('span', 'invoice-item__label', label),
    createElement('span', 'invoice-item__value', value),
  );
  parent.append(cell);
}

function appendLineItems(article, invoice, currency) {
  const section = createElement('section', 'invoice-doc__items-section');
  const items = Array.isArray(invoice.items) ? invoice.items : [];

  const head = createElement('div', 'invoice-items__head');
  head.setAttribute('aria-hidden', 'true');
  head.append(
    createElement('span', '', 'Description'),
    createElement('span', 'is-num', 'Qty'),
    createElement('span', 'is-num', 'Unit price'),
    createElement('span', 'is-num', 'Amount'),
  );
  section.append(head);

  const list = createElement('ul', 'invoice-items__list');
  list.setAttribute('aria-label', 'Line items');

  if (items.length === 0) {
    list.append(createElement('li', 'invoice-doc__empty', 'No line items yet.'));
  } else {
    items.forEach((item) => {
      const source = item && typeof item === 'object' ? item : {};
      const row = createElement('li', 'invoice-item');

      const description = clean(source.description);
      const descriptionElement = createElement(
        'p',
        'invoice-item__description',
        description || 'No description',
      );
      if (!description) {
        descriptionElement.classList.add('invoice-doc__placeholder');
      }
      row.append(descriptionElement);

      const quantity = Number(source.quantity);
      const quantityText = Number.isFinite(quantity) && quantity > 0
        ? formatQuantity(quantity)
        : '0';

      appendItemCell(row, 'Qty', quantityText);
      appendItemCell(row, 'Unit price', formatUnitPrice(source.unitPrice, currency), 'is-num');
      appendItemCell(
        row,
        'Amount',
        formatMinorCurrency(calculateLineTotal(source, currency), currency),
        'is-num',
      );
      list.append(row);
    });
  }

  section.append(list);
  article.append(section);
}

function addDetailRow(list, label, value) {
  const row = createElement('div', 'invoice-doc__detail-row');
  row.append(
    createElement('dt', '', label),
    createElement('dd', '', value),
  );
  list.append(row);
}

function appendPaymentAndNotes(extras, invoice) {
  const payment = invoice.payment && typeof invoice.payment === 'object' ? invoice.payment : {};
  const instructions = clean(payment.instructions);
  const paymentFields = [
    { label: 'Bank name', value: clean(payment.bankName) },
    { label: 'Account name', value: clean(payment.accountName) },
    { label: 'Account number', value: clean(payment.accountNumber) },
    { label: 'Payment reference', value: clean(payment.reference) },
  ].filter((field) => field.value !== '');

  if (instructions || paymentFields.length > 0) {
    const section = createElement('section', 'invoice-doc__block invoice-doc__payment');
    section.append(createElement('h2', 'invoice-doc__section-title', 'Payment details'));

    if (instructions) {
      section.append(createMultilineParagraph('invoice-doc__body-text', instructions));
    }

    if (paymentFields.length > 0) {
      const list = createElement('dl', 'invoice-doc__detail-list');
      paymentFields.forEach((field) => addDetailRow(list, field.label, field.value));
      section.append(list);
    }

    extras.append(section);
  }

  const notes = clean(invoice.notes);
  if (notes) {
    const section = createElement('section', 'invoice-doc__block invoice-doc__notes');
    section.append(createElement('h2', 'invoice-doc__section-title', 'Notes and terms'));
    section.append(createMultilineParagraph('invoice-doc__body-text', notes));
    extras.append(section);
  }
}

function addTotalRow(list, label, value, extraClass = '') {
  const row = createElement(
    'div',
    `invoice-totals__row${extraClass ? ` ${extraClass}` : ''}`,
  );
  row.append(
    createElement('dt', '', label),
    createElement('dd', '', value),
  );
  list.append(row);
}

function appendClosing(article, invoice, totals, currency) {
  const closing = createElement('div', 'invoice-doc__closing');
  const extras = createElement('div', 'invoice-doc__extras');
  appendPaymentAndNotes(extras, invoice);

  if (extras.childElementCount > 0) {
    closing.classList.add('has-extras');
    closing.append(extras);
  }

  const totalsBlock = createElement('section', 'invoice-doc__totals');
  totalsBlock.setAttribute('aria-label', 'Invoice totals');
  const list = createElement('dl', 'invoice-totals');

  addTotalRow(list, 'Subtotal', formatMinorCurrency(totals.subtotalMinor, currency));

  if (totals.discountMinor > 0) {
    const discountLabel = totals.discountType === 'percentage'
      ? `Discount (${formatRate(totals.discountValue)}%)`
      : 'Discount';
    addTotalRow(
      list,
      discountLabel,
      `− ${formatMinorCurrency(totals.discountMinor, currency)}`,
    );
  }

  if (totals.taxMinor > 0 || totals.taxRate > 0) {
    const taxLabel = clean(invoice.tax?.label) || 'VAT';
    addTotalRow(
      list,
      `${taxLabel} (${formatRate(totals.taxRate)}%)`,
      formatMinorCurrency(totals.taxMinor, currency),
    );
  }

  addTotalRow(
    list,
    'Total',
    formatMinorCurrency(totals.totalMinor, currency),
    'invoice-totals__row--grand',
  );

  totalsBlock.append(list);
  closing.append(totalsBlock);
  article.append(closing);
}

/**
 * Render a complete invoice document as a detached DOM element. All user text
 * is inserted with DOM text APIs; the function has no storage side effects.
 */
export function renderInvoiceDocument(invoice) {
  const source = invoice && typeof invoice === 'object' ? invoice : {};
  const snapshot = source.businessSnapshot && typeof source.businessSnapshot === 'object'
    ? source.businessSnapshot
    : {};
  const currencyInfo = getCurrencyInfo(source.currency);
  const currency = currencyInfo.code;
  const totals = calculateInvoiceTotals(source, currency);

  const article = createElement('article', 'invoice-document');
  article.setAttribute('aria-label', 'Invoice document');

  appendInvoiceHeader(article, source, snapshot);
  appendParties(article, source);
  appendLineItems(article, source, currency);
  appendClosing(article, source, totals, currency);

  return article;
}

/**
 * Replace the on-screen preview container with the current invoice document.
 */
export function renderPreview(container, invoice) {
  if (!container) {
    return;
  }
  container.replaceChildren(renderInvoiceDocument(invoice));
}

/**
 * Replace the dedicated print container with the current invoice document.
 */
export function preparePrintDocument(printRoot, invoice) {
  if (!printRoot) {
    return;
  }
  printRoot.replaceChildren(renderInvoiceDocument(invoice));
}
