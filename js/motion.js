const REVEAL_SELECTOR = '.reveal';
const REVEALED_CLASS = 'is-revealed';
const MOTION_READY_CLASS = 'has-scroll-motion';
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

function prefersReducedMotion() {
  return typeof window.matchMedia === 'function' && window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

function supportsIntersectionObserver() {
  return typeof window.IntersectionObserver === 'function';
}

/**
 * Creates a controller that reveals `.reveal` elements once as they enter the
 * viewport. Only elements in the active view are observed, and motion is
 * skipped when IntersectionObserver is unavailable or reduced motion is set.
 */
export function createScrollMotion() {
  let activeView = null;
  let observer = null;

  const motionPreference = typeof window.matchMedia === 'function'
    ? window.matchMedia(REDUCED_MOTION_QUERY)
    : null;

  function stopObserver() {
    if (observer) {
      observer.disconnect();
      observer = null;
    }
  }

  function stopMotion() {
    stopObserver();
    document.documentElement.classList.remove(MOTION_READY_CLASS);
  }

  function handleIntersection(entries) {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) {
        return;
      }

      entry.target.classList.add(REVEALED_CLASS);

      if (observer) {
        observer.unobserve(entry.target);
      }
    });
  }

  function handleMotionPreferenceChange(event) {
    // Turning reduced motion on stops any remaining scroll motion immediately.
    // Turning it off leaves content visible without motion until the next load
    // or view change re-arms the observer.
    if (event.matches) {
      stopMotion();
    }
  }

  function setActiveView(viewName) {
    activeView = viewName;
    stopObserver();

    if (!supportsIntersectionObserver() || prefersReducedMotion()) {
      stopMotion();
      return;
    }

    const view = document.querySelector(`[data-view-panel="${viewName}"]`);

    if (!view || view.hidden) {
      stopMotion();
      return;
    }

    const targets = view.querySelectorAll(`${REVEAL_SELECTOR}:not(.${REVEALED_CLASS})`);

    if (targets.length === 0) {
      stopMotion();
      return;
    }

    document.documentElement.classList.add(MOTION_READY_CLASS);
    observer = new IntersectionObserver(handleIntersection, {
      rootMargin: '0px 0px -6% 0px',
      threshold: 0.08,
    });

    targets.forEach((target) => observer.observe(target));
  }

  if (motionPreference && typeof motionPreference.addEventListener === 'function') {
    motionPreference.addEventListener('change', handleMotionPreferenceChange);
  }

  return {
    setActiveView,
  };
}
