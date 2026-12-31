import { expect, it } from 'vitest';
import items from './data/anime.json';
import { listReducer } from './useAnimeList.js';

const start = { items, previous: null, justAddedId: null, toast: null };
const blueBox = items.find((item) => item.title === 'blue box');
const newItem = { ...blueBox, id: 'new', title: 'blue period' };

it.each([
  [{ type: 'add', item: newItem }, 'Added blue period', 73],
  [{ type: 'update', item: blueBox, changes: { progress: 'finished' } }, 'blue box · watching → finished', 72],
  [{ type: 'update', item: blueBox, changes: { category: 'story' } }, 'blue box · romance → story', 72],
  [{ type: 'update', item: blueBox, changes: { favorite: true } }, 'blue box added to favorites', 72],
  [{ type: 'remove', item: blueBox }, 'Removed blue box', 71],
  [{ type: 'restore', items: [newItem] }, 'Restored 1 anime', 1],
])('makes a change and undoes it: %j', (action, message, count) => {
  const changed = listReducer(start, action);
  expect(changed.items).toHaveLength(count);
  expect(changed.items).not.toEqual(items);
  expect(changed.toast).toMatchObject({ message, canUndo: true });
  expect(listReducer(changed, { type: 'undo' })).toEqual(start);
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
