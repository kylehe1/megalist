import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { readCommand } from './command.js';
import exampleItems from './data/example.json';
import { addInstallment, currentInstallment } from './installments.js';
import ListScreen from './list/ListScreen.jsx';
import { cleanTitle, listForPlanet } from './list-logic.js';
import PlanetCanvas from './planet/PlanetCanvas.jsx';
import PlanetScreen from './planet/PlanetScreen.jsx';
import SeriesChart from './planet/SeriesChart.jsx';
import SeriesPanel from './planet/SeriesPanel.jsx';
import { IS_SHARED_PAGE, usePublishing, useSharedList } from './shared-list.js';
import SecretNote from './ui/SecretNote.jsx';
import Toast from './ui/Toast.jsx';
import { useAnimeList } from './useAnimeList.js';

const NO_ITEMS = [];
// Fades between the two views. Browsers without view transitions just switch.
const fade = (change) => (document.startViewTransition ? document.startViewTransition(() => flushSync(change)) : change());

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
  const [editId, setEditId] = useState(null); // the title the library opens on
  const [drafts, setDrafts] = useState({}); // unsaved library edits, kept here so a look at the planet doesn't lose them

  // What the planet is showing. A search clears the filters, and a filter clears the search.
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [category, setCategory] = useState(''); // the only continent lit up, or '' for all
  const [selectedId, setSelectedId] = useState(null);
  const [picked, setPicked] = useState(false); // false while the selected title is only a search's best match
  const [landing, setLanding] = useState(null); // { id } of a title to drop onto the planet
  const selected = items.find((item) => item.id === selectedId); // undefined once it is removed

  // The series being explored, as { id, starId, replays, leaving }. What the planet showed stays selected behind it.
  const [series, setSeries] = useState(null);
  const explored = series && onPlanet && items.find((item) => item.id === series.id && item.installments);
  const exploring = Boolean(explored) && !series.leaving;
  const starId = explored && (explored.installments.find((entry) => entry.id === series.starId) ?? explored.installments.at(-1)).id;
  const allSeries = items.filter((item) => item.installments).sort((a, b) => a.title.localeCompare(b.title));

  const [hoveredId, setHoveredId] = useState(null); // the title under the pointer, in the list or on the planet
  const [crowd, setCrowd] = useState([]); // ids of titles too close together for a finger to tell apart

  const matches = useMemo(() => listForPlanet(items, { query, status, category }), [items, query, status, category]);
  const lit = useMemo(
    () => (cleanTitle(query) || status || category ? new Set(matches.map((item) => item.id)) : null),
    [matches, query, status, category],
  );
  const finished = items.filter((item) => item.progress === 'finished').length;
  const favorites = items.filter((item) => item.favorite).length;
  const counts = `${plural(items.length, 'title')} · ${finished} finished · ${plural(favorites, 'favorite')}`;

  const mainRef = useRef(null);
  const searchRef = useRef(null);
  const planetRef = useRef(null);

  // Exploring starts at the top, and leaving goes back to where I was.
  const wasExploring = useRef(false);
  const pageScroll = useRef(0);
  useLayoutEffect(() => {
    if (wasExploring.current === exploring) return;
    wasExploring.current = exploring;
    if (exploring) window.scrollTo(0, 0);
    else if (onPlanet) {
      window.scrollTo(0, pageScroll.current);
      (document.getElementById('explore-series') ?? mainRef.current).focus({ preventScroll: true });
    }
  }, [exploring, onPlanet]);

  // The stars fold back into their dot first. A series that is gone has nothing to fold.
  useEffect(() => {
    if (!series || exploring) return;
    const still = !explored || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = setTimeout(() => setSeries(null), still ? 0 : 300);
    return () => clearTimeout(timer);
  }, [series, exploring]);

  // After switching views, start at the top. Not on first load. The library then moves focus itself.
  const skipInputFocus = useRef(false);
  const lastView = useRef(view);
  useLayoutEffect(() => {
    if (lastView.current === view) return;
    lastView.current = view;
    window.scrollTo(0, 0);
    if (view === 'planet') (skipInputFocus.current ? mainRef : searchRef).current.focus({ preventScroll: true });
    skipInputFocus.current = false;
  }, [view]);

  // For clicks that make their own button disappear: keep keyboard focus nearby.
  const keepFocus = () => mainRef.current.focus({ preventScroll: true });

  function select(id) {
    setCrowd([]);
    setSelectedId(id);
    setPicked(id != null);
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
    searchRef.current.focus();
  }

  // A random planned title from what is showing.
  function pickForMe() {
    const planned = matches.filter((item) => item.progress === 'planned');
    const others = planned.filter((item) => item.id !== selectedId);
    const choices = others.length ? others : planned;
    if (choices.length) select(choices[Math.floor(Math.random() * choices.length)].id);
    else list.showMessage('Nothing planned to pick from here');
  }

  function explore(item, star = currentInstallment(item.installments)) {
    if (!exploring) pageScroll.current = window.scrollY;
    setHoveredId(null);
    setSeries({ id: item.id, starId: star.id, replays: 0 });
  }

  // A first season with the title's own progress, which can be changed or undone right there.
  function startSeries(item) {
    const installments = addInstallment(item.id, undefined, { type: 'season', progress: item.progress });
    updateHere(item, { installments });
    explore(item, installments[0]);
  }

  function stepSeries(by) {
    explore(allSeries[(allSeries.indexOf(explored) + by + allSeries.length) % allSeries.length]);
  }

  const leaveSeries = () => setSeries((old) => old && { ...old, leaving: true });

  function openList(id = null) {
    fade(() => {
      setEditId(id);
      setView('list');
    });
  }

  function seeOnPlanet(id) {
    skipInputFocus.current = true; // a phone keyboard would cover the landing
    fade(() => {
      setQuery('');
      setStatus('');
      setCategory('');
      showLanding(id);
      setView('planet');
      list.hideToast();
    });
  }

  // Adds the title I searched for and could not find.
  function landSearch(category) {
    showLanding(list.add({ title: query, category, progress: 'planned' }));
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
    <div className={onPlanet ? 'page' : 'page library'}>
      {/* Stays on the page behind the list view, so the planet comes back at the same angle. */}
      <PlanetCanvas
        data={{
          items, status, hoveredId, lit, query: cleanTitle(query), exploring,
          category: exploring ? '' : category,
          selectedId: (explored || selected)?.id ?? null,
          compact: onPlanet && !exploring && query.trim() !== '',
        }}
        on={{
          select: exploring ? leaveSeries : select,
          category: pickCategory,
          hover: setHoveredId,
          crowd: setCrowd,
        }}
        landing={landing}
        example={example}
        visible={onPlanet}
        planetRef={planetRef}
      />

      <header className="header">
        <div className="brand">
          {onPlanet ? <h1 className="wordmark">mega list</h1> : <p className="wordmark">mega list</p>}
          {onPlanet && !exploring && !IS_SHARED_PAGE && <SecretNote />}
        </div>
        {exploring ? (
          <button type="button" className="switch-button" onClick={leaveSeries}>Back to planet</button>
        ) : IS_SHARED_PAGE ? (
          <a className="switch-button" href="/">Make my own</a>
        ) : (
          <button type="button" className="switch-button" onClick={() => (example ? startOwn() : onPlanet ? openList() : fade(() => setView('planet')))}>
            {example ? 'Start my own list' : onPlanet ? 'Add or edit' : 'Back to planet'}
          </button>
        )}
      </header>

      <main className="main" ref={mainRef} tabIndex={-1}>
        {onPlanet ? (
          <PlanetScreen
            hidden={exploring}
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
            counts={counts}
            onPick={pickForMe}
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
            onEdit={() => openList(selected.id)}
            onExplore={(item) => explore(item)}
            onStartSeries={startSeries}
            example={example}
            shared={IS_SHARED_PAGE && shared}
            onExample={() => {
              switchExample(true);
              keepFocus();
            }}
            searchRef={searchRef}
          />
        ) : (
          <ListScreen
            items={items}
            history={list.history}
            editId={editId}
            drafts={drafts}
            onDrafts={setDrafts}
            justAddedId={list.justAddedId}
            onAdd={list.add}
            onUpdate={list.update}
            onRemove={list.remove}
            onRestore={list.restore}
            onMessage={list.showMessage}
          />
        )}
        {exploring && (
          <SeriesPanel
            item={explored}
            starId={starId}
            onStar={(id) => setSeries((old) => ({ ...old, starId: id }))}
            onStep={allSeries.length > 1 ? stepSeries : null}
            onReplay={() => setSeries((old) => ({ ...old, replays: old.replays + 1 }))}
            onUpdate={example || IS_SHARED_PAGE ? null : updateHere}
            onEdit={() => openList(explored.id)}
            onExit={leaveSeries}
          />
        )}
      </main>

      {explored && (
        <SeriesChart
          item={explored}
          starId={starId}
          onStar={(id) => setSeries((old) => ({ ...old, starId: id }))}
          replays={series.replays}
          leaving={!exploring}
          planetRef={planetRef}
        />
      )}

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
              <button key={id} type="button" onClick={() => select(id)}>
                <span className="title-dot" style={{ background: `var(--${item.category})` }} /> {item.title}
              </button>
            );
          })}
          <button type="button" onClick={() => setCrowd([])}>Close</button>
        </div>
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
