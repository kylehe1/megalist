import { expect, it } from 'vitest';
import items from './data/anime.json';
import { progressSince } from './history.js';
import { listReducer } from './useAnimeList.js';

const start = { items, history: [], previous: null, justAddedId: null, toast: null };
const blueBox = items.find((item) => item.title === 'blue box');
const newItem = { ...blueBox, id: 'new', title: 'blue period' };

it.each([
  [{ type: 'add', item: newItem }, 'Added blue period', 73],
  [{ type: 'update', item: blueBox, changes: { progress: 'finished' } }, 'blue box · watching → finished', 72],
  [{ type: 'update', item: blueBox, changes: { category: 'story' } }, 'blue box · romance → story', 72],
  [{ type: 'update', item: blueBox, changes: { favorite: true } }, 'blue box added to favorites', 72],
  [{ type: 'update', item: blueBox, changes: { progress: 'finished', category: 'story', favorite: true } }, 'blue box updated', 72],
  [{ type: 'remove', item: blueBox }, 'Removed blue box', 71],
  [{ type: 'restore', items: [newItem] }, 'Restored 1 anime', 1],
])('makes a change and undoes it: %j', (action, message, count) => {
  const changed = listReducer(start, action);
  expect(changed.items).toHaveLength(count);
  expect(changed.items).not.toEqual(items);
  expect(changed.toast).toMatchObject({ message, canUndo: true });
  expect(listReducer(changed, { type: 'undo' })).toEqual(start);
});

it('records dated changes, and undo takes them back', () => {
  const finished = listReducer(start, { type: 'update', item: blueBox, changes: { progress: 'finished' }, at: 5 });
  const item = finished.items.find(({ id }) => id === blueBox.id);
  expect(finished.history).toEqual([{ at: 5, id: blueBox.id, title: 'blue box', what: 'progress', from: 'in progress', to: 'finished' }]);
  expect(progressSince(finished.history, item)).toBe(5);
  expect(progressSince(finished.history, blueBox)).toBeNull();
  const starred = listReducer(finished, { type: 'update', item, changes: { favorite: true }, at: 6 });
  expect(starred.history.at(-1)).toMatchObject({ what: 'favorite', from: false, to: true });
  const removed = listReducer(starred, { type: 'remove', item, at: 7 });
  expect(removed.history.at(-1)).toMatchObject({ what: 'removed', from: 'finished' });
  expect(listReducer(removed, { type: 'undo' }).history).toEqual(starred.history);
});

it('never records a restore as watching', () => {
  const finished = listReducer(start, { type: 'update', item: blueBox, changes: { progress: 'finished' }, at: 5 });
  expect(listReducer(finished, { type: 'restore', items: [blueBox] }).history).toEqual(finished.history); // no dates in the backup
  expect(listReducer(finished, { type: 'restore', items: [newItem] }).history).toEqual([]);
  expect(listReducer(finished, { type: 'restore', items: [newItem], history: [] }).history).toEqual([]);
});

it('highlights a new title only until the next change', () => {
  const added = listReducer(start, { type: 'add', item: newItem });
  expect(added.justAddedId).toBe('new');
  expect(listReducer(added, { type: 'remove', item: blueBox }).justAddedId).toBeNull();
});

it('can still undo after a failed save', () => {
  const removed = listReducer(start, { type: 'remove', item: blueBox });
  const failed = listReducer(removed, { type: 'save failed' });
  expect(failed.toast).toMatchObject({ message: expect.stringContaining('Could not save'), canUndo: true });
  expect(listReducer(failed, { type: 'undo' }).items).toEqual(items);
});
