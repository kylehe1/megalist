import { PROGRESS, progressLabel } from '../constants.js';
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
    <button type="button" className="tool" aria-label={label} title={label} onClick={onClick} popoverTarget={popoverTarget}>
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        {children}
      </svg>
    </button>
  );
}

// The dice and the question mark, in the heading of the list.
export default function Tools({ onPick }) {
  return (
    <div className="tools">
      <Tool label="Pick something planned for me" onClick={onPick}>
        <rect x="2" y="2" width="12" height="12" rx="3" />
        <path d="M5.4 5.4v0M10.6 5.4v0M8 8v0M5.4 10.6v0M10.6 10.6v0" strokeWidth="2" />
      </Tool>
      <Tool label="How the planet works" popoverTarget="help"><path d="M5.5 5.8a2.5 2.5 0 1 1 3.6 2.2c-.8.4-1.1.8-1.1 1.6M8 12.6v0" /></Tool>

      <div id="help" className="help" popover="auto">
        <h2>How the planet works</h2>
        <p>Every anime is a bright dot. Its color and continent show its category.</p>
        <ul>
          {[...PROGRESS, 'favorites'].map((name) => (
            <li key={name}><Marker name={name} /> <span><b>{progressLabel(name)}</b> {MEANING[name]}</span></li>
          ))}
        </ul>
        <p>Drag the planet to turn it, and select a dot to see which anime it is.</p>
        <p>Select a continent's name to see only its titles. Select it again to see everything.</p>
        <button type="button" className="edit-button" popoverTarget="help" popoverTargetAction="hide">Got it</button>
      </div>
    </div>
  );
}
