import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { progressLabel } from '../constants.js';
import { cleanTitle, draftChanges, editDraft, findByTitle, groupItems, searchTitles } from '../list-logic.js';
import { tidyLabels } from '../installments.js';
import { loadBackupCount, loadPrefs, saveBackupCount, savePrefs } from '../storage.js';
import BackupButtons, { downloadBackup } from './BackupButtons.jsx';
import Editor from './Editor.jsx';
import Icon from './Icon.jsx';
import Rows from './Rows.jsx';

const REMIND_EVERY = 25;
const NEW = ''; // where the unsaved new title is kept in `drafts`. No real id is empty.
const EMPTY = { title: '', series: '', favorite: false };

const phoneQuery = window.matchMedia('(max-width: 759px)');
const onPhoneChange = (listener) => {
  phoneQuery.addEventListener('change', listener);
  return () => phoneQuery.removeEventListener('change', listener);
};

// `editId` is the title to open when I come here from "Edit title".
export default function ListScreen({ items, history, editId, drafts, onDrafts, justAddedId, onAdd, onUpdate, onRemove, onRestore, onMessage }) {
  const isPhone = useSyncExternalStore(onPhoneChange, () => phoneQuery.matches);
  const [text, setText] = useState('');
  const [prefs, setPrefs] = useState(loadPrefs); // { groupBy, category, progress }, the last two for new titles
  const [closed, setClosed] = useState(new Set()); // collapsed groups. Each search starts with all of them open.
  const [backupCount, setBackupCount] = useState(loadBackupCount);

  const query = cleanTitle(text);
  const shown = searchTitles(items, text);
  const firstId = () => groupItems(items, prefs.groupBy)[0]?.items[0].id;

  // `nextId` takes over if the selected title is gone, and an undo brings the selection back with the title.
  const [{ id: selectedId, nextId }, setSelection] = useState(() => ({ id: editId ?? firstId() }));
  const [wantsNew, setWantsNew] = useState(false);
  const [open, setOpen] = useState(Boolean(editId)); // the sheet, which only phones have
  const [noTitle, setNoTitle] = useState(false); // tried to add without a title

  const find = (id) => items.find((item) => item.id === id);
  const adding = wantsNew || items.length === 0;
  const selected = adding ? null : find(selectedId) ?? find(nextId) ?? find(firstId());
  const sheet = isPhone && open && (adding || selected.id === selectedId);

  const draft = { ...EMPTY, ...drafts[NEW], category: prefs.category, progress: prefs.progress };
  const changes = selected ? draftChanges(selected, drafts[selected.id]) : {};
  const duplicate = adding && findByTitle(items, draft.title);

  const setDraft = (id, value) => onDrafts((all) => ({ ...all, [id]: value }));

  // Focus moves after the next render, once the element is in its new place.
  const focusNext = useRef(null); // { id, ifLost, scroll }
  useEffect(() => {
    const next = focusNext.current;
    focusNext.current = null;
    if (!next || (next.ifLost && document.activeElement !== document.body)) return;
    const target = document.getElementById(next.id) ?? document.getElementById('library-heading');
    target.focus({ preventScroll: true });
  });

  useEffect(() => {
    if (editId) document.getElementById(`row-${editId}`).scrollIntoView({ block: 'center' });
    const id = editId ? 'editor-title' : isPhone ? 'library-heading' : 'library-search';
    document.getElementById(id).focus({ preventScroll: true });
  }, []);

  function pick(id) {
    setSelection({ id });
    setWantsNew(false);
    setOpen(true);
    focusNext.current = { id: 'editor-title' };
  }

  function startNew() {
    if (query && !findByTitle(items, text)) setDraft(NEW, { ...drafts[NEW], title: text.trim() });
    setNoTitle(false);
    setWantsNew(true);
    setOpen(true);
    focusNext.current = { id: 'editor-title' };
  }

  // Closing keeps what was typed. Only Cancel and Discard throw it away.
  function close() {
    setWantsNew(false);
    setOpen(false);
    focusNext.current = { id: adding ? 'library-add' : `row-${selected.id}` };
  }

  function discard() {
    setDraft(adding ? NEW : selected.id, undefined);
    setNoTitle(false);
    if (adding) close();
    else focusNext.current = { id: 'editor-title' };
  }

  function changePrefs(changed) {
    const next = { ...prefs, ...changed };
    setPrefs(next);
    savePrefs(next);
  }

  function change(changed) {
    if (!adding) setDraft(selected.id, editDraft(selected, drafts[selected.id], changed));
    else if ('category' in changed || 'progress' in changed) changePrefs(changed);
    else {
      setDraft(NEW, { ...drafts[NEW], ...changed });
      setNoTitle(false);
    }
  }

  function add(another) {
    const id = onAdd(draft);
    if (!id) {
      setNoTitle(!duplicate);
      focusNext.current = { id: 'editor-title' };
      return;
    }
    setDraft(NEW, undefined);
    setText('');
    setClosed(new Set());
    setSelection({ id, nextId: selectedId });
    setWantsNew(another);
    setOpen(another);
    focusNext.current = { id: another ? 'editor-title' : `row-${id}` };
  }

  function save() {
    if (Object.keys(changes).length) {
      onUpdate(selected, changes.installments ? { ...changes, installments: tidyLabels(changes.installments) } : changes);
      setDraft(selected.id, undefined);
    } else if (!isPhone) onMessage('Nothing has changed yet');
    if (isPhone) close();
  }

  function quickUpdate(item, changed) {
    onUpdate(item, changed);
    setSelection({ id: item.id });
    setWantsNew(false);
    focusNext.current = { id: `row-${item.id}`, ifLost: true };
  }

  function remove() {
    const order = groupItems(shown.includes(selected) ? shown : items, prefs.groupBy, justAddedId).flatMap((group) => group.items);
    const at = order.indexOf(selected);
    const neighbor = order[at + 1] ?? order[at - 1];
    onRemove(selected);
    setSelection({ id: selected.id, nextId: neighbor?.id });
    setOpen(false);
    focusNext.current = { id: `row-${neighbor?.id}` };
  }

  // "/" searches from anywhere, and Escape leaves the editor.
  const editorRef = useRef(null);
  useEffect(() => {
    function onKeyDown(event) {
      if (event.key === '/' && !sheet && !event.metaKey && !event.ctrlKey && !event.altKey && !event.target.closest('input, select, textarea')) {
        event.preventDefault();
        document.getElementById('library-search').focus();
      }
      if (event.key === 'Escape' && !event.isComposing && (sheet || editorRef.current.contains(event.target))) close();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  });

  // The header is outside this component, but the sheet covers it too.
  useEffect(() => {
    document.querySelector('.header').inert = sheet;
    return () => { document.querySelector('.header').inert = false; };
  }, [sheet]);

  // Keeps the sheet above a phone's keyboard, which covers the page without resizing it.
  useEffect(() => {
    const view = window.visualViewport;
    if (!sheet || !view) return;
    function fit() {
      const covered = view.scale === 1 ? Math.max(0, window.innerHeight - view.height - view.offsetTop) : 0;
      editorRef.current.style.setProperty('--keyboard', `${covered}px`);
    }
    fit();
    view.addEventListener('resize', fit);
    view.addEventListener('scroll', fit);
    return () => {
      view.removeEventListener('resize', fit);
      view.removeEventListener('scroll', fit);
    };
  }, [sheet]);

  // Reminds at 25 titles, and again after every 25 more since the last backup or "Not now".
  function stopReminding() {
    setBackupCount(items.length);
    saveBackupCount(items.length);
  }
  function download() {
    downloadBackup(items, history);
    stopReminding();
  }
  const reminder = items.length >= backupCount + REMIND_EVERY && (
    <p className="backup-reminder">
      You have {items.length} titles, saved only in this browser. A backup keeps them safe.{' '}
      {isPhone && <button type="button" onClick={download}>Download backup</button>}
      <button type="button" onClick={stopReminding}>Not now</button>
    </p>
  );
  const backup = <BackupButtons onDownload={download} onRestore={onRestore} onMessage={onMessage} />;

  return (
    <div className="library-screen">
      <section className="library-list" aria-labelledby="library-heading" inert={sheet}>
        <div className="library-top">
          <h1 id="library-heading" className="panel-label" tabIndex={-1}>my library</h1>
          <span className={query ? 'library-count matching' : 'library-count'} role="status">
            {query ? `${shown.length} matching` : <>{items.length}<span className="visually-hidden"> titles</span></>}
          </span>
          <button id="library-add" type="button" className="library-primary" onClick={startNew}><Icon name="plus" />Add</button>
        </div>

        <div className="library-tools">
          <label className="library-search">
            <input
              id="library-search"
              type="search"
              className="search-input"
              placeholder="search"
              aria-label="Search your list"
              aria-keyshortcuts="/"
              autoComplete="off"
              value={text}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Escape') setText('');
                if (event.key !== 'Enter' || event.nativeEvent.isComposing || !query) return;
                event.preventDefault();
                const exact = findByTitle(items, text);
                if (exact) pick(exact.id);
                else startNew();
              }}
            />
            <kbd aria-hidden="true">/</kbd>
          </label>
          <label className="library-group-by">
            <span>By {prefs.groupBy}</span>
            <Icon name="down" />
            <select aria-label="Group by" value={prefs.groupBy} onChange={(event) => changePrefs({ groupBy: event.target.value })}>
              <option value="progress">By progress</option>
              <option value="category">By category</option>
            </select>
          </label>
        </div>

        {isPhone && !query && reminder}

        {groupItems(shown, prefs.groupBy, justAddedId).map(({ name, items: rows }) => {
          const key = `${query}|${name}`;
          return (
            <Rows
              key={name}
              name={name}
              items={rows}
              groupBy={prefs.groupBy}
              open={!closed.has(key)}
              onToggle={() => setClosed((old) => (old.has(key) ? new Set([...old].filter((other) => other !== key)) : new Set([...old, key])))}
              selectedId={selected?.id}
              justAddedId={justAddedId}
              unsaved={(item) => Object.keys(draftChanges(item, drafts[item.id])).length > 0}
              onPick={pick}
              onUpdate={quickUpdate}
            />
          );
        })}
        {query && shown.length === 0 && <p className="library-empty">Not in your library yet. Press Enter to add it.</p>}
        {!query && items.length === 0 && <p className="library-empty">Your library is empty. Press Add to start it.</p>}
        {isPhone && backup}
      </section>

      <div
        ref={editorRef}
        className={sheet ? 'editor-wrap open' : 'editor-wrap'}
        role={sheet ? 'dialog' : undefined}
        aria-label={sheet ? (adding ? 'New' : 'Edit') : undefined}
        onClick={(event) => sheet && event.target === event.currentTarget && close()}
      >
        <Editor
          adding={adding}
          values={adding ? draft : { ...selected, ...changes }}
          dirty={Object.keys(changes).length > 0}
          note={duplicate ? (
            <>Already on your list as {progressLabel(duplicate.progress)}. <button type="button" onClick={() => pick(duplicate.id)}>Edit it</button></>
          ) : noTitle && 'Enter a title.'}
          onChange={change}
          onSave={() => (adding ? add(false) : save())}
          onAddAnother={() => add(true)}
          onDiscard={discard}
          onRemove={remove}
          onClose={close}
        />
        {!isPhone && reminder}
        {!isPhone && backup}
      </div>
    </div>
  );
}
