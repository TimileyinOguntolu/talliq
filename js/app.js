import { createScrollMotion } from './motion.js';

const DEFAULT_VIEW = 'invoices';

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

const appState = {
  currentView: DEFAULT_VIEW,
};

const scrollMotion = createScrollMotion();

function isKnownView(viewName) {
  return Object.prototype.hasOwnProperty.call(VIEW_CONFIG, viewName);
}

function showView(viewName, options = {}) {
  if (!isKnownView(viewName)) {
    return;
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
    const heading = document.getElementById(VIEW_CONFIG[viewName].headingId);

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

  // Triggers are buttons today; preventDefault keeps this safe if links are
  // added later.
  event.preventDefault();

  showView(viewName, { focusHeading: true, scrollToTop: true });
}

function initApp() {
  document.addEventListener('click', handleDocumentClick);
  showView(appState.currentView);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}
