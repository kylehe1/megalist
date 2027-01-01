import { CATEGORIES, categoryLabel, PROGRESS, progressLabel, SERIES } from '../constants.js';
import Marker from '../ui/Marker.jsx';
import Star from '../ui/Star.jsx';
import Icon from './Icon.jsx';
import Installments from './Installments.jsx';
import Sky from './Sky.jsx';

// The panel beside the list, or the sheet over it on a phone. Shows `values`: a title with its unsaved
// edits, or a new title when `adding`.
export default function Editor({ adding, values, dirty, note, onChange, onSave, onAddAnother, onDiscard, onRemove, onClose }) {
  const noSeries = adding && values.progress !== 'finished';
  return (
    <aside className="editor" aria-label={adding ? 'New' : 'Edit'}>
      <Sky category={values.category} />
      <div className="editor-eyebrow">{adding ? 'New' : 'Edit'}</div>
      <button type="button" className="editor-round editor-close" aria-label="Close editor" onClick={onClose}>
        <Icon name="close" />
      </button>

      <div className="editor-content">
        <div className="editor-heading">
          {adding ? (
            // Enter adds the title and stays here for the next one.
            <form onSubmit={(event) => { event.preventDefault(); onAddAnother(); }}>
              <input
                id="editor-title"
                className="editor-input"
                aria-label="Title"
                aria-describedby="editor-note"
                placeholder="Title"
                autoComplete="off"
                value={values.title}
                onChange={(event) => onChange({ title: event.target.value })}
              />
            </form>
          ) : (
            <h2 id="editor-title" tabIndex={-1}>{values.title}</h2>
          )}
          <button
            type="button"
            className="editor-round editor-favorite"
            aria-label="Favorite"
            aria-pressed={Boolean(values.favorite)}
            onClick={() => onChange({ favorite: !values.favorite })}
          >
            <Star size={20} filled={values.favorite} />
          </button>
        </div>
        <div id="editor-note" className="editor-note" role="status">{note}</div>

        <div className="editor-label" id="progress-label">Progress</div>
        <div className="editor-choices" role="group" aria-labelledby="progress-label">
          {PROGRESS.map((progress) => {
            const on = values.progress === progress;
            return (
              <button key={progress} type="button" className="editor-choice" aria-pressed={on} onClick={() => onChange({ progress })}>
                <Marker name={progress} />
                {progressLabel(progress)}
                {on && <Icon name="check" />}
              </button>
            );
          })}
        </div>

        <div className="editor-fields">
          <label className="editor-field">
            <span className="editor-label">Category</span>
            <span className="title-dot" style={{ background: `var(--${values.category})` }} />
            <select className="editor-category" value={values.category} onChange={(event) => onChange({ category: event.target.value })}>
              {CATEGORIES.map((category) => <option key={category} value={category}>{categoryLabel(category)}</option>)}
            </select>
            <Icon name="down" />
          </label>
          <label className="editor-field" title={noSeries ? 'You can set this once it is finished' : undefined}>
            <span className="editor-label">Series status</span>
            <select disabled={noSeries} value={noSeries ? '' : values.series} onChange={(event) => onChange({ series: event.target.value })}>
              <option value="">unknown</option>
              {SERIES.map((series) => <option key={series}>{series}</option>)}
            </select>
            <Icon name="down" />
          </label>
        </div>

        <Installments key={values.id ?? 'new'} titleId={values.id ?? ''} list={values.installments} onChange={onChange} />

        <div className="editor-actions">
          {adding ? (
            <button type="button" className="editor-quiet" onClick={onDiscard}>Cancel</button>
          ) : (
            <button type="button" className="editor-quiet editor-remove" onClick={onRemove}><Icon name="trash" />Remove</button>
          )}
          {dirty && <button type="button" className="editor-quiet editor-discard" onClick={onDiscard}>Discard</button>}
          <button type="button" className="library-primary" onClick={onSave}>{adding ? 'Add' : 'Save changes'}</button>
        </div>
      </div>
    </aside>
  );
}
