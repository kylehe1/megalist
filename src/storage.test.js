import { beforeEach, expect, it, vi } from 'vitest';
import startingItems from './data/anime.json';
import { listToText, loadList, loadPrefs, saveList, savePrefs, textToList } from './storage.js';

let saved;
beforeEach(() => {
  saved = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (key) => saved.get(key) ?? null,
    setItem: (key, value) => saved.set(key, value),
  });
});

it('loads the starting data only when nothing is saved', () => {
  expect(loadList()).toEqual(startingItems);
  saveList(startingItems.slice(0, 3));
  expect(loadList()).toEqual(startingItems.slice(0, 3));
});

it('treats an empty list as a real list', () => {
  saveList([]);
  expect(loadList()).toEqual([]);
});

it('keeps a copy of broken data', () => {
  saved.set('mega-list:v1', '{"version":1,"items":[{]');
  expect(loadList()).toEqual(startingItems);
  expect(saved.get('mega-list:broken')).toBe('{"version":1,"items":[{]');
});

it('reports a failed save', () => {
  vi.stubGlobal('localStorage', { setItem: () => { throw new Error('full'); } });
  expect(saveList([])).toBe(false);
  expect(loadList()).toEqual(startingItems);
});

it('rejects lists that are not valid', () => {
  const [item] = startingItems;
  expect(textToList(listToText([item]))).toEqual([item]);
  for (const items of [[{ ...item, category: 'manhwa' }], [{ ...item, title: '' }], [null], [item, item], 'no']) {
    expect(textToList(listToText(items))).toBeNull();
  }
  expect(textToList('null')).toBeNull();
  expect(textToList('hello')).toBeNull();
});

it('remembers the chips, and ignores values it does not know', () => {
  expect(loadPrefs()).toEqual({ groupBy: 'progress', category: 'shonen', progress: 'planned' });
  savePrefs({ groupBy: 'category', category: 'story', progress: 'nonsense' });
  expect(loadPrefs()).toEqual({ groupBy: 'category', category: 'story', progress: 'planned' });
});
