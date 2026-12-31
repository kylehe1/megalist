import { useEffect, useReducer, useRef } from 'react';
import { changesBetween } from './history.js';
import { createItem, describeChange } from './list-logic.js';
import { loadHistory, loadList, saveHistory, saveList, watchList } from './storage.js';

const SAVE_FAILED = "Could not save. Download a backup so you don't lose changes.";

// state = {
//   items,        the list
//   history,      dated events, see history.js
//   previous,     { items, history } from before the last change, for undo (one level)
//   justAddedId,  highlighted in the list view until the next change
//   toast,        { key, message, canUndo, addedId } or null
// }
// Actions that change the list carry the time as `at`.
export function listReducer(state, action) {
  // A new key for each message restarts the toast's timer.
  const toast = (message, extra) => ({ key: (state.toast?.key ?? 0) + 1, message, canUndo: false, addedId: null, ...extra });
  const change = (items, message, { addedId = null, history } = {}) => ({
    items,
    history: history ?? [...state.history, ...changesBetween(state.items, items, action.at)],
    previous: { items: state.items, history: state.history },
    justAddedId: addedId,
    toast: toast(message, { canUndo: true, addedId }),
  });

  switch (action.type) {
    case 'add':
      return change([...state.items, action.item], `Added ${action.item.title}`, { addedId: action.item.id });
    case 'update': {
      const { item, changes } = action;
      const items = state.items.map((other) => (other.id === item.id ? { ...other, ...changes } : other));
      return change(items, describeChange(item, changes));
    }
    case 'remove':
      return change(state.items.filter((item) => item.id !== action.item.id), `Removed ${action.item.title}`);
    case 'restore': {
      // Restoring is not watching, so it adds no events. A backup without dates keeps the ones already here.
      const ids = new Set(action.items.map((item) => item.id));
      const history = action.history ?? state.history.filter((event) => ids.has(event.id));
      return change(action.items, `Restored ${action.items.length} ${action.items.length === 1 ? 'title' : 'titles'}`, { history });
    }
    case 'message':
      return { ...state, toast: toast(action.message) };
    case 'undo':
      return state.previous ? { ...state.previous, previous: null, justAddedId: null, toast: null } : state;
    case 'save failed':
      return { ...state, toast: toast(SAVE_FAILED, { canUndo: state.previous !== null }) };
    case 'changed in another tab':
      return { items: action.items, history: action.history, previous: null, justAddedId: null, toast: null };
    case 'hide toast':
      return { ...state, toast: null };
    default:
      throw new Error(`Unknown action: ${action.type}`);
  }
}

const startState = () => ({ items: loadList(), history: loadHistory(), previous: null, justAddedId: null, toast: null });

export function useAnimeList() {
  const [state, dispatch] = useReducer(listReducer, null, startState);
  const { items } = state;

  // Save after every change, but not on the first render, when nothing has changed yet.
  const savedItems = useRef(items);
  useEffect(() => {
    if (savedItems.current === items) return;
    savedItems.current = items;
    saveHistory(state.history); // before the list, because saving that tells other tabs to load both
    if (!saveList(items)) dispatch({ type: 'save failed' });
  }, [items]);

  useEffect(() => watchList((newItems) => {
    savedItems.current = newItems;
    dispatch({ type: 'changed in another tab', items: newItems, history: loadHistory() });
  }), []);

  return {
    ...state,
    // Returns the new title's id, or null if it was blank or a duplicate.
    add(fields) {
      const item = createItem(items, fields);
      if (!item) return null;
      dispatch({ type: 'add', item, at: Date.now() });
      return item.id;
    },
    update: (item, changes) => dispatch({ type: 'update', item, changes, at: Date.now() }),
    remove: (item) => dispatch({ type: 'remove', item, at: Date.now() }),
    restore: (newItems, history) => dispatch({ type: 'restore', items: newItems, history }),
    showMessage: (message) => dispatch({ type: 'message', message }),
    undo: () => dispatch({ type: 'undo' }),
    hideToast: () => dispatch({ type: 'hide toast' }),
  };
}
