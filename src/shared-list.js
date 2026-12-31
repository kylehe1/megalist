// Kyle's list, shown to anyone at /kyle. Every other visitor's list never leaves their browser.
import { useEffect, useRef, useState } from 'react';
import { listToText, loadOwnerKey, saveOwnerKey, textToList } from './storage.js';

export const IS_SHARED_PAGE = window.location.pathname.replace(/\/$/, '') === '/kyle';

const CHECK_EVERY = 60_000; // milliseconds

// Returns the shared list, or null until it has loaded, and keeps it up to date while the page is open.
export function useSharedList() {
  const [state, setState] = useState({ text: '', items: null, failed: false });

  useEffect(() => {
    if (!IS_SHARED_PAGE) return;
    document.title = "kyle's mega list";
    async function check() {
      if (document.hidden) return;
      try {
        const response = await fetch('/api/list');
        const text = await response.text();
        const items = response.ok ? textToList(text) : null;
        if (!items) throw new Error('No list');
        setState((old) => (old.text === text ? old : { text, items, failed: false }));
      } catch {
        setState((old) => (old.items ? old : { ...old, failed: true })); // keep showing the last good one
      }
    }
    check();
    const timer = setInterval(check, CHECK_EVERY);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, []);

  return state;
}

// The owner opens a private link ending in #key=... once. It is remembered and taken out of the address bar.
function takeOwnerKey() {
  const key = new URLSearchParams(window.location.hash.slice(1)).get('key');
  if (!key) return loadOwnerKey();
  saveOwnerKey(key);
  window.history.replaceState(null, '', window.location.pathname);
  return key;
}

// In the owner's browser, sends the list to /kyle when the site opens and after every change.
export function usePublishing(items, showMessage) {
  const [key] = useState(() => (IS_SHARED_PAGE ? '' : takeOwnerKey()));
  const firstItems = useRef(items);

  useEffect(() => {
    // An empty list on opening means this browser has no list yet, so don't wipe the shared one with it.
    if (!key || (items === firstItems.current && items.length === 0)) return;
    const timer = setTimeout(async () => {
      try {
        const response = await fetch('/api/list', {
          method: 'POST',
          headers: { Authorization: `Bearer ${key}` },
          body: listToText(items),
        });
        if (!response.ok) throw new Error(response.statusText);
      } catch {
        showMessage('Saved here, but your shared page did not update. Reopen the site to try again.');
      }
    }, 1000); // so several quick changes are sent once
    return () => clearTimeout(timer);
  }, [items]);
}
