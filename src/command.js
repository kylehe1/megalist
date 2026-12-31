// Understands one typed change, such as "change blue box to finished". No React and no AI in here.

// What people may type for each value. "change it to finished" and "finished it" both work.
const PHRASES = [
  ['progress', 'finished', ['finished watching', 'done watching', 'finished', 'finish', 'done', 'complete', 'completed', 'watched']],
  ['progress', 'in progress', ['currently watching', 'started watching', 'in progress', 'watching', 'started', 'start']],
  ['progress', 'planned', ['want to watch', 'plan to watch', 'to watch', 'planned', 'plan']],
  ['progress', 'unreleased', ['not out yet', 'not released', 'unreleased', 'upcoming']],
  ['series', 'ongoing', ['still going', 'ongoing', 'on going', 'continuing']],
  ['series', 'ended', ['ended', 'ending', 'end', 'over']],
  ['series', 'unlikely', ['unlikely to continue', 'more is unlikely', 'unlikely']],
  ['category', 'shonen', ['shonen', 'shounen']],
  ['category', 'romance', ['romance']],
  ['category', 'story', ['story']],
  ['category', 'movies', ['movies', 'movie']],
  ['favorite', false, ['not a favorite', 'unfavorite', 'unstar']],
  ['favorite', true, ['favorites', 'favorite', 'favourites', 'favourite', 'star']],
].flatMap(([field, value, phrases]) => phrases.map((phrase) => ({ field, value, phrase })))
  .sort((a, b) => b.phrase.length - a.phrase.length);

// Small words around the title that say nothing about which title it is.
const BEFORE = new Set('hey hi ok okay please can could you i im ive just now change set mark make move put add update switch the title series show anime my'.split(' '));
const AFTER = new Set('to as is are into in now has was the a its my series title status progress category please'.split(' '));
const THIS = new Set(['', 'this', 'it', 'that', 'this one', 'that one']);

const simplify = (text) =>
  text.toLowerCase().replace(/['’‘]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

// Every way to leave out small words at both ends, longest first. The last one has none left.
function trims(text) {
  const words = text ? text.split(' ') : [];
  let last = words.length;
  const ends = [last];
  while (last > 0 && AFTER.has(words[last - 1])) ends.push(--last);
  const out = [];
  for (const end of ends) {
    let start = 0;
    out.push(words.slice(0, end).join(' '));
    while (start < end && BEFORE.has(words[start])) out.push(words.slice(++start, end).join(' '));
  }
  return out;
}

// True if b is a with at most one letter added, left out, replaced, or swapped with its neighbour.
function almostSame(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}

// The titles this could mean: the exact title, else titles with these words in a row, else titles with
// all of these words in any order, small typos allowed.
function findTitles(items, text) {
  const named = items.map((item) => ({ item, name: simplify(item.title) }));
  const only = (test) => named.filter(({ name }) => test(name)).map(({ item }) => item);
  const options = trims(text);
  for (const option of options) {
    const exact = only((name) => name === option);
    if (exact.length) return exact;
  }
  const wanted = options.at(-1);
  if (!wanted) return [];
  const inARow = only((name) => ` ${name} `.includes(` ${wanted} `));
  if (inARow.length) return inARow;
  const same = (word, other) => word === other || (word.length > 3 && almostSame(word, other));
  return only((name) => wanted.split(' ').every((word) => name.split(' ').some((other) => same(word, other))));
}

// Returns { item, changes } or { problem }, a sentence to show. `selected` is what "this" means.
export function readCommand(items, text, selected) {
  const command = simplify(text);
  const readings = []; // { field, value, rest }: the words can start or end with the new value
  for (const { field, value, phrase } of PHRASES) {
    if (` ${command}`.endsWith(` ${phrase}`)) readings.push({ field, value, rest: command.slice(0, -phrase.length).trim() });
  }
  for (const option of trims(command)) {
    for (const { field, value, phrase } of PHRASES) {
      if (`${option} `.startsWith(`${phrase} `)) readings.push({ field, value, rest: option.slice(phrase.length).trim() });
    }
  }
  if (!readings.length) return { problem: 'Try something like "blue box is finished" or "move blue box to story".' };

  let unclear = null;
  for (const { field, value, rest } of readings) {
    let name = rest;
    let newValue = value;
    if (field === 'favorite' && /^(remove|take) .* (from|off|out of)( my)?$/.test(name)) {
      name = name.replace(/^(remove|take) /, '').replace(/ (from|off|out of)( my)?$/, '');
      newValue = false;
    }
    const found = THIS.has(trims(name).at(-1)) ? [selected].filter(Boolean) : findTitles(items, name);
    if (found.length === 1) {
      const [item] = found;
      const same = field === 'favorite' ? Boolean(item.favorite) === newValue : item[field] === newValue;
      return same ? { problem: `${item.title} is already set that way` } : { item, changes: { [field]: newValue } };
    }
    if (found.length > 1) unclear ||= found;
  }
  if (unclear) {
    const names = unclear.slice(0, 3).map((item) => item.title).join(', ');
    return { problem: `Which one? ${names}${unclear.length > 3 ? ` or ${unclear.length - 3} more` : ''}` };
  }
  const name = trims(readings[0].rest).at(-1);
  return { problem: THIS.has(name) ? 'Which title? Pick one first, or type its name.' : `I couldn't find "${name}" on your list` };
}
