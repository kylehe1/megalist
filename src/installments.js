// The seasons and movies of one title, kept on it as an optional ordered list.
// installment = { id, type: 'season' | 'movie', label, progress, x, y, parentId }
//   parentId: only on a movie that branches off a season. Without one it is part of the path.
//   x, y: its star's place, see constellation.js
// Everything here returns a new list, or undefined once nothing is left, so the title is an ordinary one again.
import { arrange } from './constellation.js';
import { PROGRESS } from './constants.js';

export const MAX_LABEL = 60;
const share = (value) => Number.isFinite(value) && value >= 0 && value <= 1;

export function isValidInstallments(list) {
  if (list === undefined) return true;
  if (!Array.isArray(list) || !list.length) return false;
  const seasons = new Set(list.map((entry) => entry?.type === 'season' && entry.id));
  return new Set(list.map((entry) => entry?.id)).size === list.length && list.every((entry) =>
    Boolean(entry) &&
    typeof entry.id === 'string' && entry.id !== '' &&
    ['season', 'movie'].includes(entry.type) &&
    typeof entry.label === 'string' && entry.label !== '' && entry.label === entry.label.trim() && entry.label.length <= MAX_LABEL &&
    PROGRESS.includes(entry.progress) &&
    share(entry.x) && share(entry.y) &&
    (entry.parentId === undefined || (entry.type === 'movie' && seasons.has(entry.parentId))));
}

export function defaultLabel(list, type) {
  if (type === 'season') {
    return `Season ${1 + Math.max(0, ...list.map(({ label }) => Number(/^season (\d{1,3})$/i.exec(label.trim())?.[1] ?? 0)))}`;
  }
  const movies = list.filter((entry) => entry.type === 'movie').length;
  return movies ? `Movie ${movies + 1}` : 'Movie';
}

// Goes at the end. The new one is the last of the list.
export function addInstallment(titleId, list = [], { type, progress = 'planned', parentId }) {
  const entry = { id: crypto.randomUUID(), type, label: defaultLabel(list, type), progress, ...(parentId && { parentId }) };
  return arrange(titleId, [...list, entry], list);
}

export function changeInstallment(titleId, list, id, changes) {
  return arrange(titleId, list.map((entry) => (entry.id === id ? { ...entry, ...changes } : entry)), list);
}

export function moveInstallment(titleId, list, id, step) {
  const from = list.findIndex((entry) => entry.id === id);
  const next = list.filter((entry) => entry.id !== id);
  next.splice(from + step, 0, list[from]);
  return arrange(titleId, next, list);
}

// Movies that branched off a removed season go to the season before it, or the next one if it was the first.
export function removeInstallment(titleId, list, id) {
  const next = list.filter((entry) => entry.id !== id);
  if (!next.length) return undefined;
  const at = list.findIndex((entry) => entry.id === id);
  const isSeason = (entry) => entry.type === 'season';
  const heir = list.slice(0, at).findLast(isSeason) ?? list.slice(at + 1).find(isSeason);
  return arrange(titleId, next.map((entry) => (entry.parentId === id ? { ...entry, parentId: heir?.id } : entry)), list);
}

// Names as they are saved: without stray spaces, and never empty.
export function tidyLabels(list) {
  return list?.map((entry) => {
    const label = entry.label.trim() || defaultLabel(list.filter((other) => other !== entry), entry.type);
    return label === entry.label ? entry : { ...entry, label };
  });
}

export const installmentSummary = (list) =>
  `${list.filter((entry) => entry.progress === 'finished').length} of ${list.length} finished`;

// Where to start looking: what I'm watching, or else what comes next.
export const currentInstallment = (list) =>
  list.find((entry) => entry.progress === 'in progress') ?? list.find((entry) => entry.progress !== 'finished') ?? list[0];

// Says what changed, for the toast.
export function describeInstallments(before = [], after = []) {
  const has = (list, id) => list.some((entry) => entry.id === id);
  const added = after.filter(({ id }) => !has(before, id));
  const removed = before.filter(({ id }) => !has(after, id));
  const updated = after.filter((entry) => before.some((was) => was.id === entry.id && was.progress !== entry.progress));
  if (added.length + removed.length + updated.length !== 1) return 'seasons & movies updated';
  if (added.length) return `${added[0].label} added`;
  if (removed.length) return `${removed[0].label} removed`;
  return `${updated[0].label} is now ${updated[0].progress === 'in progress' ? 'watching' : updated[0].progress}`;
}
