import { PROGRESS, progressLabel } from './constants.js';
import { seriesText } from './list-logic.js';

// Understands one typed change, such as "change blue box to finished". No React and no AI in here.

// What people may type for each value. "change it to finished" and "finished it" both work.
const PHRASES = [
  ['progress', 'finished', ['finished watching', 'done watching', 'finished with', 'done with', 'finished', 'finish', 'done', 'complete', 'completed', 'watched']],
  ['progress', 'in progress', ['currently watching', 'started watching', 'start watching', 'in progress', 'watching', 'started', 'start']],
  ['progress', 'planned', ['want to watch', 'plan to watch', 'planning to watch', 'planning on watching', 'to watch', 'planned', 'plan']],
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
const BEFORE = new Set('hey hi ok okay please can could you i im ive am have been just now change set mark make move put add update switch the title series show anime my'.split(' '));
const AFTER = new Set('to as is are into in now has was the a its my series title status progress category please'.split(' '));
const TIMES = ['right now', 'at the moment', 'currently', 'these days', 'today', 'tonight', 'yesterday', 'last night'];
const THIS = new Set(['', 'this', 'it', 'that', 'this one', 'that one', 'this show', 'this anime', 'this title']);
const NOT = /(^| )(not|dont|didnt|isnt|wasnt|havent|hasnt|never)(?= )/;

const simplify = (text) =>
  text.toLowerCase().replace(/['’‘]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

// Every way to leave out small words at both ends, longest first. The last one has none left.
function trims(text) {
  const words = text ? text.split(' ') : [];
  const out = [];
  for (let end = words.length, cut = 1; cut; end -= cut) {
    for (let start = 0, skip = 1; skip; start += skip) {
      const left = words.slice(start, end).join(' ');
      out.push(left);
      const time = TIMES.find((phrase) => `${left} `.startsWith(`${phrase} `));
      skip = time ? time.split(' ').length : Number(BEFORE.has(words[start]) && start < end);
    }
    const left = ` ${words.slice(0, end).join(' ')}`;
    const time = TIMES.find((phrase) => left.endsWith(` ${phrase}`));
    cut = time ? time.split(' ').length : Number(AFTER.has(words[end - 1]));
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
// all of these words in any order. `sure` is false if that took allowing small typos.
function findTitles(items, text) {
  const named = items.map((item) => ({ item, name: simplify(item.title) }));
  const only = (test) => named.filter(({ name }) => test(name)).map(({ item }) => item);
  const options = trims(text);
  for (const option of options) {
    const exact = only((name) => name === option);
    if (exact.length) return { found: exact, sure: true };
  }
  const wanted = options.at(-1);
  if (!wanted) return { found: [], sure: true };
  const inARow = only((name) => ` ${name} `.includes(` ${wanted} `));
  if (inARow.length) return { found: inARow, sure: true };
  const hasAll = (same) => only((name) => wanted.split(' ').every((word) => name.split(' ').some((other) => same(word, other))));
  const anyOrder = hasAll((word, other) => word === other);
  if (anyOrder.length) return { found: anyOrder, sure: true };
  return { found: hasAll((word, other) => word === other || (word.length > 3 && almostSame(word, other))), sure: false };
}

// What a command could mean, most likely first, as { field, value, rest }. It can start or end with the new value.
function readings(command) {
  const out = [];
  const options = trims(command);
  for (const option of options.filter((text) => command.startsWith(text))) {
    for (const { field, value, phrase } of PHRASES) {
      if (` ${option}`.endsWith(` ${phrase}`)) out.push({ field, value, rest: option.slice(0, -phrase.length).trim() });
    }
  }
  for (const option of options) {
    for (const { field, value, phrase } of PHRASES) {
      if (`${option} `.startsWith(`${phrase} `)) out.push({ field, value, rest: option.slice(phrase.length).trim() });
    }
  }
  return out.map((reading) => {
    const removal = reading.field === 'favorite' && reading.rest.match(/^(?:remove|take) (.*) (?:from|off|out of)(?: my)?$/);
    return removal ? { ...reading, value: false, rest: removal[1] } : reading;
  });
}

const isSame = (item, { field, value }) => (field === 'favorite' ? Boolean(item.favorite) : item[field]) === value;

function alreadyText({ title }, { field, value }) {
  if (field === 'progress') return `${title} is already ${progressLabel(value)}`;
  if (field === 'category') return `${title} is already in ${value}`;
  if (field === 'series') return `${title} is already set to ${seriesText(value)}`;
  return `${title} is ${value ? 'already' : 'not'} a favorite`;
}

const shortest = (items) => items.reduce((best, item) => (!best || item.title.length < best.title.length ? item : best), null);

// Three commands that would work right now, with a title from this list.
export function exampleCommands(items, selected) {
  const item = selected ?? shortest(items.filter(({ progress }) => progress === 'in progress')) ?? shortest(items);
  if (!item) return [];
  const name = selected ? 'this' : item.title;
  return [
    item.progress === 'in progress' ? `finished ${name}` : `watching ${name}`,
    `move ${name} to ${item.category === 'story' ? 'romance' : 'story'}`,
    `${item.favorite ? 'unfavorite' : 'favorite'} ${name}`,
  ];
}

// Returns { item, changes }, or { problem, choices } when it can't be sure. `selected` is what "this" means.
// problem is a sentence to show, and each of the choices is { item, changes, same }, where same means nothing would change.
export function readCommand(items, text, selected) {
  const command = simplify(text);
  const options = readings(command);
  const find = (rest) =>
    THIS.has(trims(rest).at(-1)) ? { found: [selected].filter(Boolean), sure: true } : findTitles(items, rest);
  const choose = (problem, found, reading) => ({
    problem,
    choices: found
      .map((item) => ({ item, changes: { [reading.field]: reading.value }, same: isSame(item, reading) }))
      .sort((a, b) => a.same - b.same || a.item.title.localeCompare(b.item.title)),
  });
  const [example] = exampleCommands(items, selected);
  if (!options.length && !NOT.test(command)) return { problem: `Say what to change, such as "${example}".`, choices: [] };

  let unsure = null;
  for (const reading of options) {
    const { found, sure } = find(reading.rest);
    if (found.length === 1 && sure) {
      const [item] = found;
      return isSame(item, reading)
        ? { problem: alreadyText(item, reading), choices: [] }
        : { item, changes: { [reading.field]: reading.value } };
    }
    if (found.length) unsure ||= choose(found.length === 1 ? 'Did you mean this one?' : 'Which one?', found, reading);
  }
  if (unsure) return unsure;

  // "not" never changes anything by itself. If the rest is clear, offer the other statuses.
  if (NOT.test(command)) {
    for (const { field, value, rest } of readings(command.replace(NOT, '').trim())) {
      const { found, sure } = find(rest);
      if (field !== 'progress' || found.length !== 1 || !sure) continue;
      const [item] = found;
      const others = PROGRESS.filter((progress) => progress !== value && progress !== item.progress);
      return {
        problem: `What should ${item.title} be?`,
        choices: others.map((progress) => ({ item, changes: { progress }, same: false })),
      };
    }
    return { problem: `Say what it should be instead, such as "${example}".`, choices: [] };
  }

  const name = trims(options[0].rest).at(-1);
  if (THIS.has(name)) return { problem: 'Which title? Select one first, or type its name.', choices: [] };
  if (/ and |^and | and$/.test(name)) return { problem: `One change to one title at a time, such as "${example}".`, choices: [] };
  return { problem: `I couldn't find "${name}". Search for it above to add it.`, choices: [] };
}
