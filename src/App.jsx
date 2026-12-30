import { useEffect, useRef, useState } from 'react';
import ListScreen from './list/ListScreen.jsx';
import PlanetCanvas from './planet/PlanetCanvas.jsx';
import Toast from './ui/Toast.jsx';
import { useAnimeList } from './useAnimeList.js';

export default function App() {
  const list = useAnimeList();
  const { items, toast } = list;
  const [view, setView] = useState('planet'); // 'planet' | 'list'
  const onPlanet = view === 'planet';
  const [selectedId, setSelectedId] = useState(null);

  const mainRef = useRef(null);
  const inputRef = useRef(null); // the search box or the add input, whichever is showing

  // After switching views, start at the top with the main input focused. Not on first load.
  const lastView = useRef(view);
  useEffect(() => {
    if (lastView.current === view) return;
    lastView.current = view;
    window.scrollTo(0, 0);
    inputRef.current?.focus({ preventScroll: true });
  }, [view]);

  // These two make the clicked button disappear, so keep keyboard focus nearby.
  const keepFocus = () => mainRef.current.focus({ preventScroll: true });
  function remove(item) {
    list.remove(item);
    keepFocus();
  }
  function undo() {
    list.undo();
    keepFocus();
  }

  return (
    <div className="page">
      <PlanetCanvas
        items={items}
        query=""
        status=""
        selectedId={selectedId}
        landing={null}
        visible={onPlanet}
        onSelect={setSelectedId}
      />

      <header className="header">
        <h1 className="wordmark">mega list</h1>
        <button type="button" className="switch-button" onClick={() => setView(onPlanet ? 'list' : 'planet')}>
          {onPlanet ? 'Add or edit' : 'Back to planet'}
        </button>
      </header>

      <main className="main" ref={mainRef} tabIndex={-1}>
        {!onPlanet && (
          <ListScreen
            items={items}
            justAddedId={list.justAddedId}
            onAdd={list.add}
            onUpdate={list.update}
            onRemove={remove}
            inputRef={inputRef}
          />
        )}
      </main>

      {/* Always on the page, so screen readers announce what appears inside it. */}
      <div role="status">
        {toast && (
          <Toast key={toast.key} message={toast.message} onUndo={toast.canUndo ? undo : null} onHide={list.hideToast} />
        )}
      </div>
    </div>
  );
}
