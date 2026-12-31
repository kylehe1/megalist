import { useEffect, useRef, useState } from 'react';
import { readCommand } from './command.js';
import exampleItems from './data/example.json';
import ListScreen from './list/ListScreen.jsx';
import { cleanTitle, listForPlanet } from './list-logic.js';
import PlanetCanvas from './planet/PlanetCanvas.jsx';
import PlanetScreen from './planet/PlanetScreen.jsx';
import { IS_SHARED_PAGE, usePublishing, useSharedList } from './shared-list.js';
import SecretNote from './ui/SecretNote.jsx';
import Toast from './ui/Toast.jsx';
import { useAnimeList } from './useAnimeList.js';

const NO_ITEMS = [];

export default function App() {
  const list = useAnimeList();
  const { toast } = list;
  usePublishing(list.items, list.showMessage);
  const shared = useSharedList();
  const [example, setExample] = useState(false); // looking at the example list, which is never saved
  const items = IS_SHARED_PAGE ? shared.items ?? NO_ITEMS : example ? exampleItems : list.items;
  const [view, setView] = useState('planet'); // 'planet' | 'list'
  const onPlanet = view === 'planet';
  const [editTitle, setEditTitle] = useState(''); // what the add input starts with

  // What the planet is showing. A search clears the filters, and a filter clears the search.
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [category, setCategory] = useState(''); // the only continent lit up, or '' for all
  const [selectedId, setSelectedId] = useState(null);
  const [landing, setLanding] = useState(null); // { id } of a title to drop onto the planet
  const selected = items.find((item) => item.id === selectedId); // undefined once it is removed

  const mainRef = useRef(null);
  const inputRef = useRef(null); // the search box or the add input, whichever is showing

  // After switching views, start at the top with the main input focused. Not on first load.
  const skipInputFocus = useRef(false);
  const lastView = useRef(view);
  useEffect(() => {
    if (lastView.current === view) return;
    lastView.current = view;
    window.scrollTo(0, 0);
    (skipInputFocus.current ? mainRef : inputRef).current.focus({ preventScroll: true });
    skipInputFocus.current = false;
  }, [view]);

  // For clicks that make their own button disappear: keep keyboard focus nearby.
  const keepFocus = () => mainRef.current.focus({ preventScroll: true });

  function search(text) {
    setQuery(text);
    setStatus('');
    setCategory('');
    const bestMatch = cleanTitle(text).length >= 2 ? listForPlanet(items, { query: text })[0] : null;
    setSelectedId(bestMatch?.id ?? null);
  }

  function filter(newStatus) {
    setStatus(newStatus);
    setQuery('');
    setSelectedId(null);
  }

  // Picking the same category again goes back to the whole planet.
  function pickCategory(name) {
    setCategory(name === category ? '' : name);
    setQuery('');
    setSelectedId(null);
  }

  function showLanding(id) {
    setSelectedId(id);
    setLanding({ id });
  }

  function switchExample(on) {
    setExample(on);
    setQuery('');
    setStatus('');
    setCategory('');
    setSelectedId(null);
  }

  function openList(title) {
    if (example) switchExample(false);
    setEditTitle(title);
    setView('list');
  }

  function seeOnPlanet(id) {
    setQuery('');
    setStatus('');
    setCategory('');
    showLanding(id);
    skipInputFocus.current = true; // a phone keyboard would cover the landing
    setView('planet');
    list.hideToast();
  }

  // Adds the title I searched for and could not find.
  function landSearch(category) {
    setExample(false);
    showLanding(list.add({ title: query, category, progress: 'planned' }));
    keepFocus();
  }

  function remove(item) {
    list.remove(item);
    keepFocus();
  }

  function favorite(item) {
    list.update(item, { favorite: !item.favorite });
    if (status === 'favorites') keepFocus(); // the row may leave the list
  }

  // A change typed in plain words. Shows the title afterwards, so it's clear which one changed.
  function runCommand(text) {
    const { item, changes, problem } = readCommand(items, text, selected);
    if (problem) {
      list.showMessage(problem);
      return false;
    }
    list.update(item, changes);
    setQuery('');
    setSelectedId(item.id);
    return true;
  }

  function undo() {
    if (example) switchExample(false);
    list.undo();
    keepFocus();
  }

  return (
    <div className="page">
      {/* Stays on the page behind the list view, so the planet comes back at the same angle. */}
      <PlanetCanvas
        items={items}
        query={cleanTitle(query)}
        status={status}
        category={category}
        selectedId={selected?.id ?? null}
        landing={landing}
        visible={onPlanet}
        onSelect={setSelectedId}
        onCategory={pickCategory}
      />

      <header className="header">
        <div className="brand">
          <h1 className="wordmark">mega list</h1>
          {IS_SHARED_PAGE ? <p className="shared-name">kyle's list</p> : <SecretNote />}
        </div>
        {IS_SHARED_PAGE ? (
          <a className="switch-button" href="/">Make my own</a>
        ) : (
          <button type="button" className="switch-button" onClick={() => (onPlanet ? openList('') : setView('planet'))}>
            {onPlanet ? 'Add or edit' : 'Back to planet'}
          </button>
        )}
      </header>

      <main className="main" ref={mainRef} tabIndex={-1}>
        {onPlanet ? (
          <PlanetScreen
            items={items}
            matches={listForPlanet(items, { query, status, category })}
            query={query}
            status={status}
            category={category}
            selected={selected}
            onSearch={search}
            onFilter={filter}
            onCategory={pickCategory}
            onAllCategories={() => {
              pickCategory('');
              keepFocus();
            }}
            onSelect={setSelectedId}
            onLand={landSearch}
            onFavorite={favorite}
            onCommand={runCommand}
            onEdit={() => openList(selected.title)}
            example={example}
            shared={IS_SHARED_PAGE && shared}
            onStart={() => openList('')}
            onExample={() => {
              switchExample(true);
              keepFocus();
            }}
            searchRef={inputRef}
          />
        ) : (
          <ListScreen
            items={items}
            editTitle={editTitle}
            justAddedId={list.justAddedId}
            onAdd={list.add}
            onUpdate={list.update}
            onRemove={remove}
            onRestore={list.restore}
            onMessage={list.showMessage}
            inputRef={inputRef}
          />
        )}
      </main>

      {/* Always on the page, so screen readers announce what appears inside it. */}
      <div role="status">
        {toast && (
          <Toast
            key={toast.key}
            message={toast.message}
            onSee={toast.addedId && !onPlanet ? () => seeOnPlanet(toast.addedId) : null}
            onUndo={toast.canUndo ? undo : null}
            onHide={list.hideToast}
          />
        )}
      </div>
    </div>
  );
}
