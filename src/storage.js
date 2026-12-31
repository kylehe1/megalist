// The only file that touches localStorage. To sync somewhere else later, swap this file.
import { CATEGORIES, PROGRESS, SERIES } from './constants.js';
import { isValidEvent } from './history.js';
import { cleanTitle } from './list-logic.js';

const LIST_KEY = 'mega-list:v1';
const BROKEN_KEY = 'mega-list:broken';
const PREFS_KEY = 'mega-list:prefs';
const NOTE_KEY = 'mega-list:note';
const HISTORY_KEY = 'mega-list:history';
const BACKUP_KEY = 'mega-list:backed-up';
const HINT_KEY = 'mega-list:hint-seen';
const OWNER_KEY = 'mega-list:owner-key';
const DEFAULT_PREFS = { groupBy: 'progress', category: 'shonen', progress: 'planned' };

const isValidItem = (item) =>
  Boolean(item) &&
  typeof item.id === 'string' && item.id !== '' &&
  typeof item.title === 'string' && item.title !== '' && item.title === cleanTitle(item.title) &&
  CATEGORIES.includes(item.category) &&
  PROGRESS.includes(item.progress) &&
  ['', ...SERIES].includes(item.series) &&
  [undefined, true, false].includes(item.favorite) &&
  Number.isFinite(item.createdAt);

// Backups include the history. The saved list and the shared page leave it out.
export function listToText(items, history) {
  return JSON.stringify({ version: 1, items, history }, null, 2);
}

// The history in a backup, or null if it has none.
export function textToHistory(text) {
  try {
    const { history } = JSON.parse(text);
    return Array.isArray(history) ? history.filter(isValidEvent) : null;
  } catch {
    return null;
  }
}

// The saved list and backup files share one format. Returns null if the text is not a valid list.
export function textToList(text) {
  try {
    const { version, items } = JSON.parse(text);
    const valid =
      version === 1 &&
      Array.isArray(items) &&
      items.every(isValidItem) &&
      new Set(items.map((item) => item.id)).size === items.length &&
      new Set(items.map((item) => item.title)).size === items.length;
    return valid ? items : null;
  } catch {
    return null;
  }
}

export function loadList() {
  try {
    const text = localStorage.getItem(LIST_KEY);
    if (text === null) return [];
    const items = textToList(text);
    if (items) return items;
    // Keep a copy of the broken data, because the next save replaces it.
    localStorage.setItem(BROKEN_KEY, text);
  } catch {
    // Storage is blocked or full. The site still works, and saving will report the problem.
  }
  return [];
}

// Returns false if saving failed.
export function saveList(items) {
  try {
    localStorage.setItem(LIST_KEY, listToText(items));
    return true;
  } catch {
    return false;
  }
}

export function loadHistory() {
  try {
    return textToHistory(localStorage.getItem(HISTORY_KEY)) ?? [];
  } catch {
    return [];
  }
}

export function saveHistory(history) {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify({ history }));
  } catch {
    // Not worth a message: only the dates are lost, and saving the list reports a full browser.
  }
}

// How many titles the list had when it was last backed up, or when the reminder was dismissed.
export function loadBackupCount() {
  try {
    return Number(localStorage.getItem(BACKUP_KEY)) || 0;
  } catch {
    return 0;
  }
}

export function saveBackupCount(count) {
  try {
    localStorage.setItem(BACKUP_KEY, count);
  } catch {
    // Not worth a message: the reminder only shows again.
  }
}

// Calls onChange when another tab saves, so an old tab can't overwrite newer changes.
export function watchList(onChange) {
  const onStorage = (event) => {
    const items = event.key === LIST_KEY && event.newValue && textToList(event.newValue);
    if (items) onChange(items);
  };
  window.addEventListener('storage', onStorage);
  return () => window.removeEventListener('storage', onStorage);
}

export function loadPrefs() {
  try {
    const saved = JSON.parse(localStorage.getItem(PREFS_KEY)) ?? {};
    return {
      groupBy: ['progress', 'category'].includes(saved.groupBy) ? saved.groupBy : DEFAULT_PREFS.groupBy,
      category: CATEGORIES.includes(saved.category) ? saved.category : DEFAULT_PREFS.category,
      progress: PROGRESS.includes(saved.progress) ? saved.progress : DEFAULT_PREFS.progress,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function savePrefs(prefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Not worth a message: only the remembered chips are lost.
  }
}

// Whether the "drag to spin" hint has done its job.
export function loadHintSeen() {
  try {
    return localStorage.getItem(HINT_KEY) !== null;
  } catch {
    return false;
  }
}

export function saveHintSeen() {
  try {
    localStorage.setItem(HINT_KEY, 'yes');
  } catch {
    // Not worth a message: the hint only shows again next time.
  }
}

export function loadNote() {
  try {
    return localStorage.getItem(NOTE_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveNote(note) {
  try {
    localStorage.setItem(NOTE_KEY, note);
  } catch {
    // Not worth a message: only the note is lost.
  }
}

export function loadOwnerKey() {
  try {
    return localStorage.getItem(OWNER_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveOwnerKey(key) {
  try {
    localStorage.setItem(OWNER_KEY, key);
  } catch {
    // The key still works until this tab closes.
  }
}
