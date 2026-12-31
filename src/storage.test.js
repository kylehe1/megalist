import { beforeEach, expect, it, vi } from 'vitest';
import exampleItems from './data/anime.json';
import { listToText, loadHistory, loadList, loadNote, loadPrefs, saveHistory, saveList, saveNote, savePrefs, textToHistory, textToList } from './storage.js';

let saved;
beforeEach(() => {
  saved = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (key) => saved.get(key) ?? null,
    setItem: (key, value) => saved.set(key, value),
  });
});

it('starts empty, then loads what was saved', () => {
  expect(loadList()).toEqual([]);
  saveList(exampleItems.slice(0, 3));
  expect(loadList()).toEqual(exampleItems.slice(0, 3));
});

it('treats an empty list as a real list', () => {
  saveList([]);
  expect(loadList()).toEqual([]);
});

it('keeps a copy of broken data', () => {
  saved.set('mega-list:v1', '{"version":1,"items":[{]');
  expect(loadList()).toEqual([]);
  expect(saved.get('mega-list:broken')).toBe('{"version":1,"items":[{]');
});

it('reports a failed save', () => {
  vi.stubGlobal('localStorage', { setItem: () => { throw new Error('full'); } });
  expect(saveList([])).toBe(false);
  expect(loadList()).toEqual([]);
});

it('rejects lists that are not valid', () => {
  const [item] = exampleItems;
  expect(textToList(listToText([item]))).toEqual([item]);
  expect(textToList(listToText([{ ...item, favorite: true }]))).toEqual([{ ...item, favorite: true }]);
  for (const items of [[{ ...item, category: 'manhwa' }], [{ ...item, favorite: 'yes' }], [{ ...item, title: '' }], [null], [item, item], 'no']) {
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

it('keeps history in backups only, and still reads backups without it', () => {
  const event = { at: 1, id: 'a', title: 'a', what: 'added', to: 'planned' };
  const [item] = exampleItems;
  const backup = listToText([item], [event, { at: 'yesterday' }, null]);
  expect(textToList(backup)).toEqual([item]);
  expect(textToHistory(backup)).toEqual([event]);
  expect(listToText([item])).not.toContain('history');
  expect(textToHistory(listToText([item]))).toBeNull();
  saveHistory([event]);
  expect(loadHistory()).toEqual([event]);
});

it('remembers the note', () => {
  expect(loadNote()).toBe('');
  saveNote('since 6/24/21');
  expect(loadNote()).toBe('since 6/24/21');
});
