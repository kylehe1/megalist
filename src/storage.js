// The only file that touches localStorage. To sync somewhere else later, swap this file.
import startingItems from './data/anime.json';
import { CATEGORIES, PROGRESS, SERIES } from './constants.js';
import { cleanTitle } from './list-logic.js';

const LIST_KEY = 'mega-list:v1';
const BROKEN_KEY = 'mega-list:broken';
const PREFS_KEY = 'mega-list:prefs';
const DEFAULT_PREFS = { groupBy: 'progress', category: 'shonen', progress: 'planned' };

const isValidItem = (item) =>
  Boolean(item) &&
  typeof item.id === 'string' && item.id !== '' &&
  typeof item.title === 'string' && item.title !== '' && item.title === cleanTitle(item.title) &&
  CATEGORIES.includes(item.category) &&
  PROGRESS.includes(item.progress) &&
  ['', ...SERIES].includes(item.series) &&
  Number.isFinite(item.createdAt);

export function listToText(items) {
  return JSON.stringify({ version: 1, items }, null, 2);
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
    if (text === null) return startingItems;
    const items = textToList(text);
    if (items) return items;
    // Keep a copy of the broken data, because the next save replaces it.
    localStorage.setItem(BROKEN_KEY, text);
  } catch {
    // Storage is blocked or full. The site still works, and saving will report the problem.
  }
  return startingItems;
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
