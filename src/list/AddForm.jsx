import { useState } from 'react';
import { CATEGORIES, progressLabel, SERIES } from '../constants.js';
import { cleanTitle } from '../list-logic.js';
import Chip from '../ui/Chip.jsx';

// The most common choice comes first here, unlike in the table.
const PROGRESS_CHOICES = ['planned', 'in progress', 'finished', 'unreleased'];

export default function AddForm({ text, onText, duplicate, picks, onPick, onAdd, inputRef }) {
  const [series, setSeries] = useState('');
  const canAdd = cleanTitle(text) !== '' && !duplicate;

  // Pressing Enter in the input submits the form too, unless the Add button is disabled.
  function submit(event) {
    event.preventDefault();
    onAdd({ title: text, category: picks.category, progress: picks.progress, series });
    onText('');
    setSeries('');
    inputRef.current.focus();
  }

  return (
    <form className="add-form" aria-label="Add an anime" onSubmit={submit}>
      <div className="add-row">
        <label className="visually-hidden" htmlFor="add">Add or find an anime</label>
        <input
          id="add"
          ref={inputRef}
          className="add-input"
          placeholder="Add an anime"
          autoComplete="off"
          value={text}
          onChange={(event) => onText(event.target.value)}
          onKeyDown={(event) => event.key === 'Escape' && onText('')}
        />
        <button className="add-button" disabled={!canAdd}>Add</button>
      </div>

      <div className="add-picks">
        <div className="chips" role="group" aria-label="Category">
          {CATEGORIES.map((category) => (
            <Chip key={category} category={category} on={picks.category === category} onClick={() => onPick({ category })}>
              {category}
            </Chip>
          ))}
        </div>
        <div className="chips" role="group" aria-label="Progress">
          {PROGRESS_CHOICES.map((progress) => (
            <Chip key={progress} on={picks.progress === progress} onClick={() => onPick({ progress })}>
              {progressLabel(progress)}
            </Chip>
          ))}
        </div>
        {picks.progress === 'finished' && (
          <div className="chips" role="group" aria-label="Series, optional">
            {SERIES.map((name) => (
              <Chip key={name} on={series === name} onClick={() => setSeries(series === name ? '' : name)}>
                series {name}
              </Chip>
            ))}
          </div>
        )}
      </div>

      <div role="status">
        {duplicate && (
          <p className="add-note">Already on your list as {progressLabel(duplicate.progress)}. You can change it below.</p>
        )}
      </div>
    </form>
  );
}
