// Pure functions for working with the list. No React and no saving in here.
import { arrange } from './constellation.js';
import { CATEGORIES, categoryLabel, PROGRESS, progressLabel } from './constants.js';
import { describeInstallments, tidyLabels } from './installments.js';

export function cleanTitle(text) {
  return text.replace(/\s+/g, ' ').trim().toLowerCase();
}

// Without punctuation, for comparing what someone typed with a title.
export const simplify = (text) =>
  text.toLowerCase().replace(/['’‘]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

// True if b is a with at most one letter added, left out, replaced, or swapped with its neighbour.
export function almostSame(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}

export function findByTitle(items, title) {
  const wanted = cleanTitle(title);
  return items.find((item) => item.title === wanted);
}

export function searchTitles(items, text) {
  const wanted = cleanTitle(text);
  return items.filter((item) => item.title.includes(wanted));
}

// Returns a complete new item, or null if the title is blank or already on the list.
export function createItem(items, { title, category, progress, series = '', favorite = false, installments }) {
  const cleaned = cleanTitle(title);
  if (!cleaned || findByTitle(items, cleaned)) return null;
  const id = crypto.randomUUID();
  return {
    id,
    title: cleaned,
    category,
    progress,
    series: progress === 'finished' ? series : '',
    ...(favorite && { favorite }),
    // Their stars are placed again, because the title has its own id only now.
    ...(installments && { installments: arrange(id, tidyLabels(installments).map(({ x, y, ...entry }) => entry)) }),
    createdAt: Date.now(),
  };
}

const byTitle = (a, b) => a.title.localeCompare(b.title);
const byProgress = (a, b) => PROGRESS.indexOf(a.progress) - PROGRESS.indexOf(b.progress);

// 'waiting' is what I finished of a series that is still going.
export function hasStatus(item, status) {
  if (!status) return true;
  if (status === 'favorites') return Boolean(item.favorite);
  if (status === 'waiting') return item.progress === 'finished' && item.series === 'ongoing';
  return item.progress === status;
}

// Titles that contain the search, whatever the punctuation.
export function findExactly(items, query) {
  const [wanted, simple] = [cleanTitle(query), simplify(query)];
  return items.filter(({ title }) => title.includes(wanted) || (simple && simplify(title).includes(simple)));
}

// For when nothing contains it: small typos, unfinished words in any order, or initials such as mha.
function findNearly(items, query) {
  const wanted = simplify(query);
  if (wanted.length < 3) return [];
  return items.filter(({ title }) => {
    const words = simplify(title).split(' ');
    return words.map((word) => word[0]).join('').startsWith(wanted) ||
      wanted.split(' ').every((part) => words.some((word) => word.startsWith(part) || (part.length > 3 && almostSame(part, word))));
  });
}

// The rows beside the planet. `status` is a progress, 'favorites' or 'waiting', and can be combined
// with a category. A search wins over both.
// The first row of a search is also its best match.
export function listForPlanet(items, { query = '', status = '', category = '' }) {
  const wanted = cleanTitle(query);
  if (wanted) {
    const startsWithIt = (item) => Number(item.title.startsWith(wanted));
    const found = findExactly(items, query);
    return (found.length ? found : findNearly(items, query)).sort((a, b) => startsWithIt(b) - startsWithIt(a) || byTitle(a, b));
  }
  const shown = items.filter((item) =>
    (!category || item.category === category) && hasStatus(item, status));
  return shown.sort((a, b) => byProgress(a, b) || byTitle(a, b));
}

// Groups for the list view, as [{ name, items }]. Empty groups are left out.
// The just-added title goes to the top of its group.
export function groupItems(items, groupBy, justAddedId = null) {
  const names = groupBy === 'category' ? CATEGORIES : PROGRESS;
  const justAdded = (item) => Number(item.id === justAddedId);
  // Inside a progress group byProgress is always a tie, so this one order fits both.
  const order = (a, b) => justAdded(b) - justAdded(a) || byProgress(a, b) || byTitle(a, b);
  return names
    .map((name) => ({ name, items: items.filter((item) => item[groupBy] === name).sort(order) }))
    .filter((group) => group.items.length > 0);
}

export const seriesText = (series) => (series === 'unlikely' ? 'more is unlikely' : series && `series ${series}`);

// The small second line of a selected row: "story · finished · series ongoing".
export function describeItem({ category, progress, series }) {
  return [categoryLabel(category), progressLabel(progress), seriesText(series)].filter(Boolean).join(' · ');
}

// Says what an edit does, for the toast after it and for the choices before it. `item` is from before the edit.
export function describeChange(item, changes) {
  const { title } = item;
  if (Object.keys(changes).length > 1) return `${title} updated`;
  if (changes.progress) return `${title} · ${progressLabel(item.progress)} → ${progressLabel(changes.progress)}`;
  if (changes.category) return `${title} · ${categoryLabel(item.category)} → ${categoryLabel(changes.category)}`;
  if (changes.series) return `${title} · ${seriesText(changes.series)}`;
  if ('favorite' in changes) return `${title} ${changes.favorite ? 'added to' : 'removed from'} favorites`;
  if ('installments' in changes) return `${title} · ${describeInstallments(item.installments, changes.installments)}`;
  return `${title} updated`;
}

// Unsaved edits to one title, as { field: [the value it had, the new value] }.
const valueOf = (item, field) => (field === 'favorite' ? Boolean(item.favorite) : item[field]);

// Compares what is in them, because another tab or a restored backup brings equal lists that are new objects.
const same = (a, b) => a === b || (typeof a === 'object' && JSON.stringify(a) === JSON.stringify(b));

export function editDraft(item, draft, changes) {
  const edits = Object.entries(changes).map(([field, value]) => [field, [valueOf(item, field), value]]);
  return { ...draft, ...Object.fromEntries(edits) };
}

// What saving the draft would change. An edit is ignored once its field has been changed some other way,
// such as by a quick button, undo, a restored backup or another tab.
export function draftChanges(item, draft = {}) {
  return Object.fromEntries(
    Object.entries(draft)
      .filter(([field, [from, to]]) => same(from, valueOf(item, field)) && !same(to, from))
      .map(([field, [, to]]) => [field, to]),
  );
}
