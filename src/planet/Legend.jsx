import { CATEGORIES, PROGRESS, progressLabel } from '../constants.js';
import Marker from '../ui/Marker.jsx';

const MEANING = {
  'in progress': 'pulses',
  planned: 'a hollow dot',
  finished: 'a filled dot',
  unreleased: 'waits on the ring until it is out',
  favorites: 'glows as a star',
};

// Under the planet: the continents as buttons, help, and a hint until the planet has been used once.
export default function Legend({ items, category, onCategory, hint }) {
  return (
    <div className="legend">
      <div className="legend-row" role="group" aria-label="Show by category">
        {CATEGORIES.map((name) => {
          const count = items.filter((item) => item.category === name).length;
          return (
            <button key={name} type="button" className="legend-button" aria-pressed={category === name} onClick={() => onCategory(name)}>
              <span className="title-dot" style={{ background: `var(--${name})` }} />
              {name} <span className="legend-count">{count}</span>
            </button>
          );
        })}
        <button type="button" className="help-button" popoverTarget="help" aria-label="How the planet works">?</button>
      </div>
      {hint && (
        <p className="hint">
          <span className="for-mouse">Drag to rotate · Select a dot to explore</span>
          <span className="for-touch">Swipe to rotate · Tap a dot to explore</span>
        </p>
      )}

      <div id="help" className="help" popover="auto">
        <h2>How the planet works</h2>
        <p>Every anime is a bright dot. Its color and continent show its category.</p>
        <ul>
          {[...PROGRESS, 'favorites'].map((name) => (
            <li key={name}><Marker name={name} /> <span><b>{progressLabel(name)}</b> {MEANING[name]}</span></li>
          ))}
        </ul>
        <p>Select a continent to see only its titles. Select it again to see everything.</p>
        <button type="button" className="edit-button" popoverTarget="help" popoverTargetAction="hide">Got it</button>
      </div>
    </div>
  );
}
