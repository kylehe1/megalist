import { expect, it } from 'vitest';
import { crosses, linksOf } from './constellation.js';
import { changesBetween } from './history.js';
import {
  addInstallment, changeInstallment, defaultLabel, describeInstallments, installmentSummary, isValidInstallments, moveInstallment, removeInstallment, tidyLabels,
} from './installments.js';
import { createItem, describeChange, draftChanges, editDraft } from './list-logic.js';
import { listToText, textToList } from './storage.js';
import { listReducer } from './useAnimeList.js';

const places = (list) => list.map(({ id, x, y }) => [id, x, y]);
const season = { type: 'season' };

// Three seasons and a movie after the second. The same ids for every title, so only the title differs.
function build(titleId, seasons = 3) {
  let list;
  for (let i = 0; i < seasons; i++) list = addInstallment(titleId, list, season);
  return addInstallment(titleId, list, { type: 'movie', parentId: list[1].id });
}
const title = (installments, more) => ({ id: 't1', title: 'blue lock', category: 'shonen', progress: 'finished', series: '', createdAt: 1, ...more, installments });

it('gives each title its own shape, and the same one every time', () => {
  const ids = ['a', 'b', 'c', 'd'];
  const shape = (titleId) => {
    const list = ids.map((id) => ({ id, type: 'season', label: id, progress: 'planned' }));
    return places(changeInstallment(titleId, list, 'none', {}));
  };
  expect(shape('one')).toEqual(shape('one'));
  expect(shape('one')).not.toEqual(shape('two'));
});

it('never moves a star when something is added or updated', () => {
  for (let t = 0; t < 60; t++) {
    let list;
    for (let i = 0; i < 11; i++) {
      const next = addInstallment(`title ${t}`, list, i % 4 === 3 ? { type: 'movie', parentId: list[1].id } : season);
      if (list) expect(places(next).slice(0, -1)).toEqual(places(list));
      list = next;
    }
    expect(places(changeInstallment(`title ${t}`, list, list[2].id, { progress: 'finished', label: 'new' }))).toEqual(places(list));
  }
});

it('keeps stars apart and their lines uncrossed', () => {
  let poor = 0;
  for (let t = 0; t < 150; t++) {
    const list = build(`title ${t}`, 7);
    const at = new Map(list.map(({ id, x, y }) => [id, [x, y]]));
    const lines = [...linksOf(list)].filter(([, from]) => from).map(([id, from]) => [at.get(from), at.get(id)]);
    const stars = [...at.values()];
    const close = stars.some((a, i) => stars.some((b, j) => i < j && Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.19));
    if (close || lines.some((a, i) => lines.some((b, j) => i < j && crosses(a, b)))) poor++;
  }
  expect(poor).toBeLessThan(5); // ids are random, and a rare full sky has to compromise
});

it('moves only what a new order affects', () => {
  const list = build('t1', 6);
  const moved = moveInstallment('t1', list, list[5].id, -1);
  expect(moved.map((entry) => entry.label)).toEqual(['Season 1', 'Season 2', 'Season 3', 'Season 4', 'Season 6', 'Season 5', 'Movie']);
  expect(places(moved).slice(0, 4)).toEqual(places(list).slice(0, 4));
});

it('keeps movies when the season they follow is removed', () => {
  const list = build('t1');
  const without = removeInstallment('t1', list, list[1].id);
  expect(without.at(-1).parentId).toBe(list[0].id);
  expect(isValidInstallments(without)).toBe(true);

  let first = addInstallment('t1', undefined, season);
  first = addInstallment('t1', first, { type: 'movie', parentId: first[0].id });
  const alone = removeInstallment('t1', first, first[0].id);
  expect(alone[0].parentId).toBe(undefined);
  expect(isValidInstallments(alone)).toBe(true);
  expect(removeInstallment('t1', alone, alone[0].id)).toBe(undefined);
});

it('offers names, and tidies them', () => {
  const list = build('t1');
  expect(defaultLabel(list, 'season')).toBe('Season 4');
  expect(defaultLabel(list, 'movie')).toBe('Movie 2');
  const [a, b] = tidyLabels([{ ...list[0], label: '  ' }, { ...list[1], label: ' The end ' }]);
  expect([a.label, b.label]).toEqual(['Season 1', 'The end']);
});

it('says what changed', () => {
  const list = build('t1');
  const finish = changeInstallment('t1', list, list[0].id, { progress: 'finished' });
  expect(installmentSummary(finish)).toBe('1 of 4 finished');
  expect(describeChange(title(list), { installments: finish })).toBe('blue lock · Season 1 is now finished');
  expect(describeInstallments(list, addInstallment('t1', list, season))).toBe('Season 4 added');
  expect(describeInstallments(list, undefined)).toBe('seasons & movies updated');
});

it('survives saving, and old lists stay valid', () => {
  const items = [title(build('t1'))];
  expect(textToList(listToText(items))).toEqual(items);
  expect(textToList(listToText([title(undefined)]))).toHaveLength(1);
});

it('refuses broken installments', () => {
  const list = build('t1');
  const broken = (change) => textToList(listToText([title(change(structuredClone(list)))]));
  expect(broken((l) => { l[3].parentId = 'gone'; return l; })).toBe(null);
  expect(broken((l) => { l[3].parentId = l[3].id; return l; })).toBe(null);
  expect(broken((l) => { l[1].parentId = l[0].id; return l; })).toBe(null);
  expect(broken((l) => { l[1].id = l[0].id; return l; })).toBe(null);
  expect(broken((l) => { l[1].x = 7; return l; })).toBe(null);
  expect(broken((l) => { l[1].label = ' '; return l; })).toBe(null);
  expect(broken((l) => { l[1].progress = 'dropped'; return l; })).toBe(null);
  expect(broken(() => [null])).toBe(null);
  expect(broken(() => ({}))).toBe(null);
});

it('undo restores the shape, and the title itself never changes', () => {
  const item = title(build('t1'));
  const start = { items: [item], history: [], previous: null, justAddedId: null, toast: null };
  const installments = addInstallment(item.id, item.installments, season);
  const after = listReducer(start, { type: 'update', item, changes: { installments }, at: 5 });
  expect(after.items[0]).toEqual({ ...item, installments });
  expect(after.history).toEqual([]);
  expect(changesBetween([item], after.items, 5)).toEqual([]);
  expect(listReducer(after, { type: 'undo' }).items).toEqual([item]);
  const finished = listReducer(start, { type: 'update', item, changes: { progress: 'planned' }, at: 5 });
  expect(finished.items[0].installments).toBe(item.installments);
});

it('keeps a draft over equal lists from another tab, and drops it after a newer edit', () => {
  const item = title(build('t1'));
  const next = addInstallment(item.id, item.installments, season);
  const draft = editDraft(item, {}, { installments: next });
  expect(draftChanges(structuredClone(item), draft)).toEqual({ installments: next });
  const newer = changeInstallment(item.id, item.installments, item.installments[0].id, { progress: 'finished' });
  expect(draftChanges({ ...item, installments: newer }, draft)).toEqual({});
});

it('gives a new title a shape of its own id', () => {
  const draft = build('');
  const { id, installments } = createItem([], { title: 'new', category: 'story', progress: 'planned', installments: draft });
  expect(installments.map(({ label }) => label)).toEqual(draft.map(({ label }) => label));
  expect(places(installments)).not.toEqual(places(draft));
  expect(createItem([], { title: 'plain', category: 'story', progress: 'planned' })).not.toHaveProperty('installments');
  expect(typeof id).toBe('string');
});
