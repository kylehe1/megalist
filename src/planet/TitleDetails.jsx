import { PROGRESS, progressLabel } from '../constants.js';
import { installmentSummary } from '../installments.js';
import { describeItem } from '../list-logic.js';
import Chip from '../ui/Chip.jsx';

const SINCE = { 'in progress': 'started', finished: 'finished' };

// What opens under a selected title. On a phone it is a sheet at the bottom of the screen instead.
// Without onUpdate it only informs. `since` is when it got its current progress, if that is known.
export default function TitleDetails({ item, since, onUpdate, onEdit, onExplore, onStartSeries, onClose }) {
  return (
    <div className="details" role="group" aria-label={`About ${item.title}`}>
      <p className="details-title">{item.title}</p>
      <p className="details-text">{describeItem(item)}{item.favorite && ' · favorite'}</p>
      {since && SINCE[item.progress] && (
        <p className="details-text">{SINCE[item.progress]} {new Date(since).toLocaleDateString(undefined, { dateStyle: 'medium' })}</p>
      )}
      {onUpdate && (
        <div className="chips" role="group" aria-label="Progress">
          {PROGRESS.map((progress) => (
            <Chip key={progress} on={item.progress === progress} onClick={() => item.progress !== progress && onUpdate(item, { progress })}>
              {progressLabel(progress)}
            </Chip>
          ))}
        </div>
      )}
      {item.installments && (
        <div className="details-series">
          <button type="button" id="explore-series" className="explore-button" onClick={onExplore}>Explore series</button>
          <span>{installmentSummary(item.installments)}</span>
        </div>
      )}
      <div className="details-actions">
        {onUpdate && (
          <>
            <button type="button" className="details-favorite" onClick={() => onUpdate(item, { favorite: !item.favorite })}>
              {item.favorite ? 'Remove favorite' : 'Favorite'}
            </button>
            <button type="button" onClick={onEdit}>Edit title</button>
            {!item.installments && <button type="button" id="explore-series" onClick={onStartSeries}>Add seasons</button>}
          </>
        )}
        <button type="button" onClick={onClose}>Close</button>
      </div>
    </div>
  );
}
