// A dated record of changes to the list, kept so past years can be looked back on later.
// It stays in this browser and its backups. It is never part of the shared page.
// event = { at, id, title, what, from, to }, where what is 'added', 'removed' or the name of the field that changed.

const FIELDS = ['progress', 'category', 'series', 'favorite'];

export function changesBetween(before, after, at) {
  const old = new Map(before.map((item) => [item.id, item]));
  const events = [];
  for (const item of after) {
    const was = old.get(item.id);
    old.delete(item.id);
    const event = { at, id: item.id, title: item.title };
    if (!was) events.push({ ...event, what: 'added', to: item.progress });
    else if (was !== item) {
      for (const what of FIELDS) {
        const [from, to] = [was[what] ?? false, item[what] ?? false];
        if (from !== to) events.push({ ...event, what, from, to });
      }
    }
  }
  for (const item of old.values()) events.push({ at, id: item.id, title: item.title, what: 'removed', from: item.progress });
  return events;
}

export function isValidEvent(event) {
  return Boolean(event) && Number.isFinite(event.at) && typeof event.id === 'string' && typeof event.title === 'string' &&
    ['added', 'removed', ...FIELDS].includes(event.what);
}

// When a title got its current progress, or null if that was before dates were recorded.
export function progressSince(history, item) {
  const event = history.findLast(({ id, what }) => id === item.id && (what === 'progress' || what === 'added'));
  return event?.to === item.progress ? event.at : null;
}
