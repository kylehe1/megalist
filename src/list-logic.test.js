import { describe, expect, it } from 'vitest';
import items from './data/anime.json';
import {
  cleanTitle, createItem, describeChange, describeItem, draftChanges, editDraft, findByTitle, findExactly, groupItems, listForPlanet, searchTitles,
} from './list-logic.js';

const titles = (list) => list.map((item) => item.title);
const counts = (groupBy) =>
  Object.fromEntries(groupItems(items, groupBy).map((group) => [group.name, group.items.length]));

describe('starting data', () => {
  it('has the same counts as the sheet', () => {
    expect(items).toHaveLength(72);
    expect(counts('progress')).toEqual({ 'in progress': 5, planned: 19, finished: 44, unreleased: 4 });
    expect(counts('category')).toEqual({ shonen: 20, romance: 39, story: 5, movies: 8 });
  });
});

describe('titles', () => {
  it('are trimmed, lowercased and lose repeated spaces', () => {
    expect(cleanTitle('  Blue \t  Box ')).toBe('blue box');
  });

  it('count as duplicates whatever the capitals and spaces', () => {
    expect(findByTitle(items, 'Blue  Box').title).toBe('blue box');
    expect(findByTitle(items, 'blue')).toBeUndefined();
  });
});

describe('createItem', () => {
  const picks = { category: 'story', progress: 'finished', series: 'ended' };

  it('makes a clean, complete item', () => {
    expect(createItem(items, { ...picks, title: ' Blue Period ' })).toEqual({
      id: expect.any(String), title: 'blue period', ...picks, createdAt: expect.any(Number),
    });
  });

  it('refuses blanks and duplicates', () => {
    expect(createItem(items, { ...picks, title: '   ' })).toBeNull();
    expect(createItem(items, { ...picks, title: 'BLUE BOX' })).toBeNull();
  });

  it('only keeps series for finished titles', () => {
    expect(createItem(items, { ...picks, progress: 'planned', title: 'new' }).series).toBe('');
  });

  it('can start as a favorite', () => {
    expect(createItem(items, { ...picks, title: 'new', favorite: true }).favorite).toBe(true);
    expect(createItem(items, { ...picks, title: 'new' })).not.toHaveProperty('favorite');
  });
});

describe('listForPlanet', () => {
  it('starts with in progress, alphabetically', () => {
    const list = listForPlanet(items, {});
    expect(list).toHaveLength(72);
    expect(list[0].title).toBe('blue box');
    expect(list[5].title).toBe('5 centimeters per second');
  });

  it('puts titles that start with the search first', () => {
    const list = titles(listForPlanet(items, { query: ' LOV' }));
    expect(list).toHaveLength(9);
    expect(list.slice(0, 3)).toEqual(['love is war', 'love unseen beneath the clear night sky', 'black clover']);
  });

  it('filters by progress, alphabetically', () => {
    const starred = items.map((item) => ({ ...item, favorite: ['love is war', 'blue box'].includes(item.title) }));
    expect(titles(listForPlanet(starred, { status: 'favorites' }))).toEqual(['blue box', 'love is war']);
    expect(listForPlanet(items, { category: 'shonen' })).toHaveLength(20);
    const both = listForPlanet(items, { category: 'shonen', status: 'planned' });
    expect(both.length).toBeGreaterThan(0);
    expect(both.every((item) => item.category === 'shonen' && item.progress === 'planned')).toBe(true);
    const list = titles(listForPlanet(items, { status: 'unreleased' }));
    expect(list).toEqual(['fall in love, you false angels', 'gokurakugai', 'kagurabachi', "momose akira's first love is a failure"]);
  });
});

describe('groupItems', () => {
  it('orders category groups by progress, then title', () => {
    const [shonen] = groupItems(items, 'category');
    expect(titles(shonen.items).slice(4, 6)).toEqual(['windbreaker', 'black clover']);
  });

  it('puts the just-added title first', () => {
    const planned = groupItems(items, 'progress', findByTitle(items, 'hyouka').id)[1];
    expect(titles(planned.items).slice(0, 2)).toEqual(['hyouka', '5 centimeters per second']);
  });

  it('hides empty groups', () => {
    expect(groupItems(searchTitles(items, 'blue box'), 'progress').map((g) => g.name)).toEqual(['in progress']);
  });
});

it('describes a title in one line', () => {
  expect(describeItem(findByTitle(items, "frieren: beyond journey's end"))).toBe('story · finished · series ongoing');
  expect(describeItem(findByTitle(items, 'engage kiss'))).toBe('romance · finished · more is unlikely');
  expect(describeItem(findByTitle(items, 'kagurabachi'))).toBe('shonen · unreleased');
});

describe('searching the planet', () => {
  const search = (query) => titles(listForPlanet(items, { query }));

  it('forgives punctuation, typos and initials', () => {
    expect(search('hells paradise')).toEqual(["hell's paradise"]);
    expect(search('jujutsu kaisne')).toEqual(['jujutsu kaisen']);
    expect(search('mha')).toEqual(['my hero academia', 'my hero academia: vigilantes']);
    expect(search('naruto')).toEqual([]);
  });

  it('only guesses when nothing contains the words', () => {
    expect(search('blue')).toEqual(['blue box', 'blue lock']);
    expect(findExactly(items, 'blie box')).toEqual([]);
    expect(search('blie box')).toEqual(['blue box']);
  });

  it('finds finished titles with more to come', () => {
    const waiting = listForPlanet(items, { status: 'waiting' });
    expect(titles(waiting)).toContain('solo leveling');
    expect(waiting.every((item) => item.progress === 'finished' && item.series === 'ongoing')).toBe(true);
  });
});

describe('drafts', () => {
  const item = { id: '1', title: 'blue box', category: 'romance', progress: 'planned', series: '' };
  const draft = editDraft(item, editDraft(item, undefined, { progress: 'in progress' }), { category: 'story', favorite: true });

  it('collect every edited field, for saving at once', () => {
    expect(draftChanges(item, draft)).toEqual({ progress: 'in progress', category: 'story', favorite: true });
    expect(describeChange(item, draftChanges(item, draft))).toBe('blue box updated');
  });

  it('are empty without edits, or after changing a field back', () => {
    expect(draftChanges(item)).toEqual({});
    expect(draftChanges(item, editDraft(item, editDraft(item, {}, { favorite: true }), { favorite: false }))).toEqual({});
  });

  it('ignore a field that was changed elsewhere meanwhile, and keep the rest', () => {
    expect(draftChanges({ ...item, progress: 'finished' }, draft)).toEqual({ category: 'story', favorite: true });
  });
});
