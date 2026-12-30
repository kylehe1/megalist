import { useState } from 'react';

export default function App() {
  const [view, setView] = useState('planet'); // 'planet' | 'list'
  const onPlanet = view === 'planet';

  return (
    <div className="page">
      <header className="header">
        <h1 className="wordmark">mega list</h1>
        <button type="button" className="switch-button" onClick={() => setView(onPlanet ? 'list' : 'planet')}>
          {onPlanet ? 'Add or edit' : 'Back to planet'}
        </button>
      </header>
      <main className="main" />
    </div>
  );
}
