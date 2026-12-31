import { useEffect, useMemo, useRef, useState } from 'react';
import { readCommand } from './command.js';
import exampleItems from './data/example.json';
import ListScreen from './list/ListScreen.jsx';
import { cleanTitle, listForPlanet } from './list-logic.js';
import FullView from './planet/FullView.jsx';
import PictureDialog from './planet/PictureDialog.jsx';
import PlanetCanvas from './planet/PlanetCanvas.jsx';
import PlanetScreen from './planet/PlanetScreen.jsx';
import { IS_SHARED_PAGE, usePublishing, useSharedList } from './shared-list.js';
import { loadHintSeen, saveHintSeen } from './storage.js';
import SecretNote from './ui/SecretNote.jsx';
import Toast from './ui/Toast.jsx';
import { useAnimeList } from './useAnimeList.js';

const NO_ITEMS = [];
const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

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
  const [picked, setPicked] = useState(false); // false while the selected title is only a search's best match
  const [hint, setHint] = useState(() => !loadHintSeen());
  const [landing, setLanding] = useState(null); // { id } of a title to drop onto the planet
  const selected = items.find((item) => item.id === selectedId); // undefined once it is removed

  const [hoveredId, setHoveredId] = useState(null); // the title under the pointer, in the list or on the planet
  const [crowd, setCrowd] = useState([]); // ids of titles too close together for a finger to tell apart
  const [fullView, setFullView] = useState(false);
  const [paused, setPaused] = useState(false);
  const [picturing, setPicturing] = useState(false);
  const planetRef = useRef(null);

  const matches = useMemo(() => listForPlanet(items, { query, status, category }), [items, query, status, category]);
  const lit = useMemo(
    () => (cleanTitle(query) || status || category ? new Set(matches.map((item) => item.id)) : null),
    [matches, query, status, category],
  );
  const finished = items.filter((item) => item.progress === 'finished').length;
  const favorites = items.filter((item) => item.favorite).length;
  const counts = `${plural(items.length, 'title')} · ${finished} finished · ${plural(favorites, 'favorite')}`;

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

  function select(id) {
    setCrowd([]);
    setSelectedId(id);
    setPicked(id != null);
  }

  // Once the planet has been used, the hint under it has done its job.
  function hideHint() {
    if (!hint) return;
    setHint(false);
    saveHintSeen();
  }

  function selectOnPlanet(id) {
    if (id != null) hideHint();
    select(id);
  }

  function search(text) {
    setQuery(text);
    setStatus('');
    setCategory('');
    if (!text && picked) return; // clearing the search keeps a title I chose
    const bestMatch = cleanTitle(text).length >= 2 ? listForPlanet(items, { query: text })[0] : null;
    setSelectedId(bestMatch?.id ?? null);
    setPicked(false);
  }

  function filter(newStatus) {
    setStatus(newStatus);
    setQuery('');
    select(null);
  }

  // Picking the same category again goes back to the whole planet.
  function pickCategory(name) {
    setCategory(name === category ? '' : name);
    setQuery('');
    select(null);
  }

  function showLanding(id) {
    select(id);
    setLanding({ id });
  }

  function switchExample(on) {
    setExample(on);
    setQuery('');
    setStatus('');
    setCategory('');
    select(null);
  }

  function startOwn() {
    switchExample(false);
    inputRef.current.focus();
  }

  // A random planned title from what is showing.
  function pickForMe() {
    const planned = matches.filter((item) => item.progress === 'planned');
    const others = planned.filter((item) => item.id !== selectedId);
    const choices = others.length ? others : planned;
    if (choices.length) select(choices[Math.floor(Math.random() * choices.length)].id);
    else list.showMessage('Nothing planned to pick from here');
  }

  function leaveFullView() {
    setFullView(false);
    setPaused(false);
    keepFocus();
  }

  function openList(title) {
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
    showLanding(list.add({ title: query, category, progress: 'planned' }));
    keepFocus();
  }

  function remove(item) {
    list.remove(item);
    keepFocus();
  }

  // A change made beside the planet. If it moves the title out of the current filter, stay on the title.
  function updateHere(item, changes) {
    list.update(item, changes);
    if (item.id === selectedId) setPicked(true);
    else if (status === 'favorites' && 'favorite' in changes) keepFocus(); // its row is about to leave
  }

  // Shows the title afterwards, so it's clear which one changed.
  function applyCommand({ item, changes }) {
    list.update(item, changes);
    setQuery('');
    select(item.id);
  }

  function runCommand(text) {
    const answer = readCommand(items, text, selected);
    if (answer.problem) return answer;
    applyCommand(answer);
    return null;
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
        planetRef={planetRef}
        data={{
          items, status, category, hoveredId, lit, paused, query: cleanTitle(query), selectedId: selected?.id ?? null,
          compact: onPlanet && !fullView && query.trim() !== '', cinema: fullView,
        }}
        on={{
          select: selectOnPlanet,
          category(name) {
            hideHint();
            pickCategory(name);
          },
          drag: hideHint,
          hover: setHoveredId,
          crowd: setCrowd,
        }}
        landing={landing}
        example={example}
        visible={onPlanet}
      />

      {fullView && <FullView paused={paused} onPause={() => setPaused(!paused)} onExit={leaveFullView} />}

      <header className="header" hidden={fullView}>
        <div className="brand">
          <h1 className="wordmark">mega list</h1>
          {!IS_SHARED_PAGE && <SecretNote />}
        </div>
        {IS_SHARED_PAGE ? (
          <a className="switch-button" href="/">Make my own</a>
        ) : (
          <button type="button" className="switch-button" onClick={() => (example ? startOwn() : onPlanet ? openList('') : setView('planet'))}>
            {example ? 'Start my own list' : onPlanet ? 'Add or edit' : 'Back to planet'}
          </button>
        )}
      </header>

      <main className="main" ref={mainRef} tabIndex={-1}>
        {fullView ? null : onPlanet ? (
          <PlanetScreen
            items={items}
            history={list.history}
            matches={matches}
            query={query}
            status={status}
            category={category}
            selected={selected}
            picked={picked}
            hoveredId={hoveredId}
            onHover={setHoveredId}
            hint={hint}
            counts={counts}
            tools={{
              onPick: pickForMe,
              onFullView: () => setFullView(true),
              onPicture: () => setPicturing(true),
            }}
            onSearch={search}
            onFilter={filter}
            onCategory={pickCategory}
            onAllCategories={() => {
              pickCategory('');
              keepFocus();
            }}
            onSelect={select}
            onLand={landSearch}
            onUpdate={updateHere}
            onCommand={runCommand}
            onChoose={applyCommand}
            onEdit={() => openList(selected.title)}
            example={example}
            shared={IS_SHARED_PAGE && shared}
            onExample={() => {
              switchExample(true);
              keepFocus();
            }}
            searchRef={inputRef}
          />
        ) : (
          <ListScreen
            items={items}
            history={list.history}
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

      {crowd.length > 0 && (
        <div
          className="crowd"
          role="group"
          aria-label="Titles close together"
          onKeyDown={(event) => event.key === 'Escape' && setCrowd([])}
        >
          <p>Which one?</p>
          {crowd.map((id) => {
            const item = items.find((other) => other.id === id);
            return item && (
              <button key={id} type="button" onClick={() => selectOnPlanet(id)}>
                <span className="title-dot" style={{ background: `var(--${item.category})` }} /> {item.title}
              </button>
            );
          })}
          <button type="button" onClick={() => setCrowd([])}>Close</button>
        </div>
      )}

      {picturing && (
        <PictureDialog
          takePicture={(options) => planetRef.current.picture(options)}
          name={IS_SHARED_PAGE ? "kyle's planet" : ''}
          counts={counts}
          address={IS_SHARED_PAGE ? 'megalist.vercel.app/kyle' : 'megalist.vercel.app'}
          onClose={() => setPicturing(false)}
        />
      )}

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
