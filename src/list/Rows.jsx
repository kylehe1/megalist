import { categoryLabel, progressLabel } from '../constants.js';
import Marker from '../ui/Marker.jsx';
import Star from '../ui/Star.jsx';
import Icon from './Icon.jsx';

// The quick button moves a title one step forward. Finished titles have nowhere to go.
const NEXT_STEP = {
  planned: { label: 'Start', progress: 'in progress' },
  'in progress': { label: 'Finish', progress: 'finished' },
  unreleased: { label: "It's out", progress: 'planned' },
};

// One group of the library, which its heading opens and closes.
export default function Rows({ name, items, groupBy, open, onToggle, selectedId, justAddedId, unsaved, onPick, onUpdate }) {
  return (
    <section className="library-group">
      <h2>
        <button type="button" aria-expanded={open} onClick={onToggle}>
          <Icon name="down" />{groupBy === 'category' ? categoryLabel(name) : progressLabel(name)} <span>{items.length}</span>
        </button>
      </h2>
      {open && items.map((item) => {
        const { id, title } = item;
        const next = NEXT_STEP[item.progress];
        const selected = id === selectedId;
        return (
          <div key={id} style={{ '--tint': `var(--${item.category})` }} className={`library-row${selected ? ' active' : ''}${id === justAddedId ? ' just-added' : ''}`}>
            <button id={`row-${id}`} type="button" className="library-pick" aria-current={selected || undefined} onClick={() => onPick(id)}>
              <span className="title-dot" style={{ background: `var(--${item.category})` }} />
              <span>{title}<span className="visually-hidden">, {categoryLabel(item.category)}</span></span>
              {item.favorite && <span className="library-star"><Star size={16} filled /><span className="visually-hidden">favorite</span></span>}
            </button>
            {unsaved(item) && <span className="library-meta">unsaved</span>}
            {next ? (
              <button
                type="button"
                className="library-quick"
                aria-label={`${next.label}: ${title}`}
                title={next.label}
                onClick={() => onUpdate(item, { progress: next.progress })}
              >
                <Marker name={next.progress} /><span>{next.label}</span>
              </button>
            ) : (
              <span className="library-meta">{groupBy === 'progress' ? item.series : progressLabel(item.progress)}</span>
            )}
            {/* Does the same as the title, so the keyboard skips it. */}
            <button type="button" className="library-arrow" aria-label={`Edit ${title}`} tabIndex={-1} onClick={() => onPick(id)}>
              <Icon name="down" />
            </button>
          </div>
        );
      })}
    </section>
  );
}
