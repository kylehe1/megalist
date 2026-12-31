import { CATEGORIES, PROGRESS, progressLabel } from '../constants.js';
import Marker from '../ui/Marker.jsx';

const MEANING = {
  'in progress': 'pulses',
  planned: 'a hollow dot',
  finished: 'a filled dot',
  unreleased: 'waits on the ring until it is out',
  favorites: 'glows as a star',
};

function Tool({ label, onClick, popoverTarget, children }) {
  return (
    <button type="button" className="help-button" aria-label={label} title={label} onClick={onClick} popoverTarget={popoverTarget}>
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        {children}
      </svg>
    </button>
  );
}

// Under the planet: the continents as buttons, tools, help, and a hint until the planet has been used once.
export default function Legend({ items, category, onCategory, hint, onPick, onFullView, onPicture }) {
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
      </div>
      <div className="tools">
        {items.length > 0 && (
          <>
            <Tool label="Pick something planned for me" onClick={onPick}>
              <rect x="2" y="2" width="12" height="12" rx="3" />
              <path d="M5.4 5.4v0M10.6 5.4v0M8 8v0M5.4 10.6v0M10.6 10.6v0" strokeWidth="2" />
            </Tool>
            <Tool label="Full view" onClick={onFullView}><path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" /></Tool>
            <Tool label="Save a picture" onClick={onPicture}><path d="M8 2v8M4.5 7L8 10.5 11.5 7M2.5 13.5h11" /></Tool>
          </>
        )}
        <Tool label="How the planet works" popoverTarget="help"><path d="M5.5 5.8a2.5 2.5 0 1 1 3.6 2.2c-.8.4-1.1.8-1.1 1.6M8 12.6v0" /></Tool>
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
