// Pure functions for working with the list. No React and no saving in here.
import { CATEGORIES, PROGRESS, progressLabel } from './constants.js';

export function cleanTitle(text) {
  return text.replace(/\s+/g, ' ').trim().toLowerCase();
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
export function createItem(items, { title, category, progress, series = '' }) {
  const cleaned = cleanTitle(title);
  if (!cleaned || findByTitle(items, cleaned)) return null;
  return {
    id: crypto.randomUUID(),
    title: cleaned,
    category,
    progress,
    series: progress === 'finished' ? series : '',
    createdAt: Date.now(),
  };
}

const byTitle = (a, b) => a.title.localeCompare(b.title);
const byProgress = (a, b) => PROGRESS.indexOf(a.progress) - PROGRESS.indexOf(b.progress);

// The rows beside the planet. `status` is a progress or 'favorites', and can be combined
// with a category. A search wins over both.
// The first row of a search is also its best match.
export function listForPlanet(items, { query = '', status = '', category = '' }) {
  const wanted = cleanTitle(query);
  if (wanted) {
    const startsWithIt = (item) => Number(item.title.startsWith(wanted));
    return searchTitles(items, wanted).sort((a, b) => startsWithIt(b) - startsWithIt(a) || byTitle(a, b));
  }
  const shown = items.filter((item) =>
    (!category || item.category === category) &&
    (!status || (status === 'favorites' ? item.favorite : item.progress === status)));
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
  return [category, progressLabel(progress), seriesText(series)].filter(Boolean).join(' · ');
}

// Says what an edit does, for the toast after it and for the choices before it. `item` is from before the edit.
export function describeChange(item, changes) {
  const { title } = item;
  if (changes.progress) return `${title} · ${progressLabel(item.progress)} → ${progressLabel(changes.progress)}`;
  if (changes.category) return `${title} · ${item.category} → ${changes.category}`;
  if (changes.series) return `${title} · ${seriesText(changes.series)}`;
  if ('favorite' in changes) return `${title} ${changes.favorite ? 'added to' : 'removed from'} favorites`;
  return `${title} updated`;
}
