import {
  STORAGE_KEY,
  SCHEMA_VERSION,
  createDefaultData,
  normalizeAppData,
} from './data.js';

/**
 * Resolve browser localStorage without letting access errors escape.
 */
function getStorage() {
  try {
    if (typeof window !== 'undefined') {
      return window.localStorage;
    }
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch (error) {
    return null;
  }

  return null;
}

function isQuotaError(error) {
  if (!error) {
    return false;
  }

  return error.name === 'QuotaExceededError'
    || error.name === 'NS_ERROR_DOM_QUOTA_REACHED'
    || error.code === 22
    || error.code === 1014;
}

function unavailableResult() {
  return {
    data: createDefaultData(),
    status: 'unavailable',
    issue: {
      type: 'unavailable',
      preserveExisting: true,
    },
  };
}

/**
 * Load and validate the versioned application state.
 * Never writes during load, so malformed or newer stored data is left intact.
 *
 * @returns {{data: object, status: string, issue: object|null}}
 */
export function loadAppData() {
  const storage = getStorage();

  if (!storage) {
    return unavailableResult();
  }

  let rawValue;

  try {
    rawValue = storage.getItem(STORAGE_KEY);
  } catch (error) {
    return unavailableResult();
  }

  if (rawValue === null || rawValue === undefined) {
    return {
      data: createDefaultData(),
      status: 'empty',
      issue: null,
    };
  }

  let parsed;

  try {
    parsed = JSON.parse(rawValue);
  } catch (error) {
    return {
      data: createDefaultData(),
      status: 'corrupt',
      issue: {
        type: 'corrupt',
        preserveExisting: true,
      },
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      data: createDefaultData(),
      status: 'corrupt',
      issue: {
        type: 'corrupt',
        preserveExisting: true,
      },
    };
  }

  const storedVersion = Number(parsed.schemaVersion);
  if (Number.isFinite(storedVersion) && storedVersion > SCHEMA_VERSION) {
    return {
      data: createDefaultData(),
      status: 'unsupported',
      issue: {
        type: 'unsupported-version',
        preserveExisting: true,
      },
    };
  }

  // Missing or older version markers are normalized into the v1 shape. There
  // is no v0 schema yet; future migrations belong in normalizeAppData().
  const migrated = !Number.isFinite(storedVersion) || storedVersion < SCHEMA_VERSION;

  return {
    data: normalizeAppData(parsed),
    status: migrated ? 'migrated' : 'ok',
    issue: null,
  };
}

/**
 * Persist the complete application state atomically under one storage key.
 * Storage access is always wrapped so quota and security failures are reported
 * instead of thrown into the UI.
 *
 * @returns {{ok: boolean, issue?: {type: string}}}
 */
export function saveAppData(data) {
  const storage = getStorage();

  if (!storage) {
    return {
      ok: false,
      issue: { type: 'unavailable' },
    };
  }

  let serialized;

  try {
    serialized = JSON.stringify(normalizeAppData(data));
  } catch (error) {
    return {
      ok: false,
      issue: { type: 'serialization' },
    };
  }

  try {
    storage.setItem(STORAGE_KEY, serialized);
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      issue: { type: isQuotaError(error) ? 'quota' : 'unavailable' },
    };
  }
}
