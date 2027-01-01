import { useEffect, useRef } from 'react';
import { GROUP } from '../constellation.js';
import { categoryLabel, PROGRESS, progressLabel } from '../constants.js';
import { addInstallment, changeInstallment, installmentSummary, removeInstallment } from '../installments.js';
import Icon from '../list/Icon.jsx';
import Chip from '../ui/Chip.jsx';
import Marker from '../ui/Marker.jsx';
import { showRow } from '../ui/show-row.js';
import Star from '../ui/Star.jsx';

// The panel while exploring a series: its seasons and movies, in watch order. Without onUpdate it only informs.
// `onStep` goes to another series, and is null when this is the only one.
export default function SeriesPanel({ item, starId, onStar, onStep, onReplay, onUpdate, onEdit, onExit }) {
  const { installments } = item;
  const at = installments.findIndex((entry) => entry.id === starId);
  const star = installments[at];
  const headingRef = useRef(null);
  const listRef = useRef(null);

  useEffect(() => {
    headingRef.current.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const list = listRef.current;
    showRow(list, list.querySelector('.title-item.on'));
  }, [starId, installments.length]);

  useEffect(() => {
    const onKeyDown = (event) => event.key === 'Escape' && !event.defaultPrevented && onExit();
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // Only eight stars fit in the sky at once. The button goes round the groups.
  const first = Math.floor(at / GROUP) * GROUP;
  const range = (from) => (from + 1 === installments.length ? `${from + 1}` : `${from + 1}–${Math.min(from + GROUP, installments.length)}`);
  const next = first + GROUP < installments.length ? first + GROUP : 0;

  // A movie branches off the selected season, or off the last one.
  function add(type) {
    const season = star.type === 'season' ? star : installments.findLast((entry) => entry.type === 'season');
    const added = addInstallment(item.id, installments, { type, parentId: type === 'movie' ? season?.id : undefined });
    onUpdate(item, { installments: added });
    onStar(added.at(-1).id);
  }

  function remove() {
    onUpdate(item, { installments: removeInstallment(item.id, installments, star.id) });
    const neighbor = installments[at - 1] ?? installments[at + 1];
    if (neighbor) onStar(neighbor.id);
    if (neighbor) headingRef.current.focus({ preventScroll: true }); // its own button is gone
  }

  return (
    <div className="panel series-panel" style={{ '--tint': `var(--${item.category})` }}>
      <div className="series-heading">
        <h2 ref={headingRef} className="panel-label" tabIndex={-1}>{item.title}</h2>
        {onStep && (
          <div className="series-steps">
            <button type="button" className="tool" aria-label="Previous series" onClick={() => onStep(-1)}><Icon name="down" /></button>
            <button type="button" className="tool" aria-label="Next series" onClick={() => onStep(1)}><Icon name="down" /></button>
          </div>
        )}
      </div>
      <p className="intro series-intro">
        <span className="title-dot" style={{ background: 'var(--tint)' }} /> {categoryLabel(item.category)} · {installmentSummary(installments)}
        {item.favorite && <> · <Star size={14} filled /> favorite</>}
      </p>

      <div className="panel-heading">
        <h2>{installments.length > GROUP ? `${range(first)} of ${installments.length}` : 'Seasons & movies'}</h2>
        {installments.length > GROUP && <button type="button" onClick={() => onStar(installments[next].id)}>Show {range(next)}</button>}
        <button type="button" onClick={onReplay}>Replay</button>
      </div>

      <div className="title-list" ref={listRef}>
        {installments.map((entry) => {
          const on = entry === star;
          const parent = entry.parentId && installments.find((other) => other.id === entry.parentId);
          return (
            <div key={entry.id} className={on ? 'title-item on' : 'title-item'}>
              <button type="button" className="title-row" aria-pressed={on} onClick={() => onStar(entry.id)}>
                <Marker name={entry.progress} />
                <span>{entry.label}{parent && <small> after {parent.label}</small>}</span>
                <small className="series-progress">{progressLabel(entry.progress)}</small>
              </button>
              {on && onUpdate && (
                <div className="series-edit" role="group" aria-label={`About ${entry.label}`}>
                  <div className="chips" role="group" aria-label="Progress">
                    {PROGRESS.map((progress) => (
                      <Chip
                        key={progress}
                        on={entry.progress === progress}
                        onClick={() => entry.progress !== progress && onUpdate(item, { installments: changeInstallment(item.id, installments, entry.id, { progress }) })}
                      >
                        {progressLabel(progress)}
                      </Chip>
                    ))}
                  </div>
                  <div className="details-actions">
                    <button type="button" onClick={remove}>Remove</button>
                    <button type="button" onClick={onEdit}>Edit title</button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
      {onUpdate && (
        <div className="series-add">
          <button type="button" onClick={() => add('season')}><Icon name="plus" />Add season</button>
          <button type="button" onClick={() => add('movie')}><Icon name="plus" />Add movie</button>
        </div>
      )}
    </div>
  );
}
