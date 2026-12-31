import { CATEGORIES, PROGRESS, progressLabel, SERIES } from '../constants.js';

// The quick button moves a title one step forward. Finished titles have nowhere to go.
const NEXT_STEP = {
  planned: { label: 'Start', progress: 'in progress' },
  'in progress': { label: 'Finish', progress: 'finished' },
  unreleased: { label: "It's out", progress: 'planned' },
};

// One group of the list. The group's name shares a line with the column labels.
export default function AnimeTable({ name, items, justAddedId, onUpdate, onRemove }) {
  const color = CATEGORIES.includes(name) ? `var(--${name})` : 'var(--text)';
  return (
    <table className="table">
      <thead>
        <tr>
          <th scope="col" className="col-title">
            <span className="group-name" style={{ color }}>{progressLabel(name)} {items.length}</span>
          </th>
          <th scope="col" className="col-category">Category</th>
          <th scope="col" className="col-progress">Progress</th>
          <th scope="col" className="col-series">Series</th>
          <th scope="col" className="col-actions"><span className="visually-hidden">Actions</span></th>
        </tr>
      </thead>
      <tbody>
        {items.map((item) => (
          <Row key={item.id} item={item} justAdded={item.id === justAddedId} onUpdate={onUpdate} onRemove={onRemove} />
        ))}
      </tbody>
    </table>
  );
}

function Row({ item, justAdded, onUpdate, onRemove }) {
  const { id, title } = item;
  const next = NEXT_STEP[item.progress];
  return (
    <tr className={justAdded ? 'just-added' : undefined}>
      <th scope="row">{title}</th>
      <td>
        <select
          id={`category-${id}`}
          aria-label={`Category of ${title}`}
          style={{ color: `var(--${item.category})` }}
          value={item.category}
          onChange={(event) => onUpdate(item, { category: event.target.value })}
        >
          {CATEGORIES.map((category) => <option key={category}>{category}</option>)}
        </select>
      </td>
      <td>
        <select
          id={`progress-${id}`}
          aria-label={`Progress of ${title}`}
          value={item.progress}
          onChange={(event) => onUpdate(item, { progress: event.target.value })}
        >
          {PROGRESS.map((progress) => <option key={progress} value={progress}>{progressLabel(progress)}</option>)}
        </select>
      </td>
      <td>
        <select
          aria-label={`Series status of ${title}`}
          value={item.series}
          onChange={(event) => onUpdate(item, { series: event.target.value })}
        >
          <option value="">–</option>
          {SERIES.map((series) => <option key={series}>{series}</option>)}
        </select>
      </td>
      <td>
        <div className="actions">
          {next && (
            <button
              type="button"
              className="next-button"
              aria-label={`${next.label}: ${title}`}
              onClick={() => onUpdate(item, { progress: next.progress })}
            >
              {next.label}
            </button>
          )}
          <button type="button" className="remove-button" aria-label={`Remove ${title}`} onClick={() => onRemove(item)}>
            <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" stroke="currentColor" strokeWidth="1.6">
              <path d="M1 1l10 10M11 1L1 11" />
            </svg>
          </button>
        </div>
      </td>
    </tr>
  );
}
