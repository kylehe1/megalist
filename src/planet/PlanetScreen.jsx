import { useEffect, useRef } from 'react';
import { PROGRESS } from '../constants.js';
import { describeItem } from '../list-logic.js';
import Chip from '../ui/Chip.jsx';
import Star from '../ui/Star.jsx';

const LANDING_CHOICES = ['romance', 'shonen', 'movies', 'story'];

// The panel beside the planet: search, filters and the matching titles.
// `matches` is already filtered and in order.
export default function PlanetScreen({
  items, matches, query, status, selected, onSearch, onFilter, onSelect, onLand, onFavorite, onEdit, example, onStart, onExample, searchRef,
}) {
  const listRef = useRef(null);
  const searching = query.trim() !== '';

  // A dot can be clicked while a search or filter hides its title. Then show only that title.
  const outsideFilter = selected && !matches.includes(selected);
  const rows = outsideFilter ? [selected] : matches;
  const empty = items.length === 0 && !searching;
  const notFound = searching && rows.length === 0;

  let heading = `All ${items.length}`;
  if (outsideFilter) heading = 'Selected';
  else if (searching) heading = matches.length === 1 ? '1 match' : `${matches.length} matches`;
  else if (status) heading = `All ${status}`;

  // New results start at the top.
  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = 0;
  }, [query, status]);

  // Bring the selected row into view by scrolling only this list, never the page.
  useEffect(() => {
    const list = listRef.current;
    const row = list?.querySelector('.title-row[aria-pressed="true"]');
    if (!row) return;
    const listBox = list.getBoundingClientRect();
    const rowBox = row.getBoundingClientRect();
    if (rowBox.top < listBox.top || rowBox.bottom > listBox.bottom) {
      list.scrollTop += rowBox.top - listBox.top;
    }
  }, [selected?.id, query, status]);

  return (
    <div className="panel">
      <label className="panel-label" htmlFor="search">What are you looking for?</label>
      <input
        id="search"
        ref={searchRef}
        className="search-input"
        placeholder="search"
        autoComplete="off"
        value={query}
        onChange={(event) => onSearch(event.target.value)}
        onKeyDown={(event) => event.key === 'Escape' && onSearch('')}
      />

      {example && (
        <div className="welcome">
          <p>This is an example list. Yours starts empty.</p>
          <button type="button" className="switch-button" onClick={onStart}>Start my own list</button>
        </div>
      )}

      {items.length > 0 && <div className="chips panel-filters" role="group" aria-label="Show by progress">
        {PROGRESS.map((name) => (
          <Chip key={name} on={status === name} onClick={() => onFilter(status === name ? '' : name)}>
            {name} {items.filter((item) => item.progress === name).length}
          </Chip>
        ))}
        {!example && (
          <Chip on={status === 'favorites'} onClick={() => onFilter(status === 'favorites' ? '' : 'favorites')}>
            <span className="visually-hidden">favorites</span>
            <Star size={14} filled /> {items.filter((item) => item.favorite).length}
          </Chip>
        )}
      </div>}

      {!empty && <h2 className="panel-heading"><span role="status">{heading}</span></h2>}

      {empty ? (
        <div className="welcome">
          <p>Welcome! This planet is yours to fill. Every anime you add becomes a bright dot on it.</p>
          <div className="chips">
            <button type="button" className="switch-button" onClick={onStart}>Add my first anime</button>
            <button type="button" className="edit-button" onClick={onExample}>See an example</button>
          </div>
        </div>
      ) : status === 'favorites' && rows.length === 0 ? (
        <p className="not-found">No favorites yet. Press the star next to a title to add one.</p>
      ) : notFound ? (
        <>
          <p className="not-found">Not on your planet yet. Where should it land?</p>
          <div className="chips">
            {LANDING_CHOICES.map((category) => (
              <button
                key={category}
                type="button"
                className="land-button"
                style={{ background: `var(--${category})` }}
                onClick={() => onLand(category)}
              >
                {category}
              </button>
            ))}
          </div>
        </>
      ) : (
        <div className="title-list" ref={listRef}>
          {rows.map((item) => {
            const on = item === selected;
            return (
              <div key={item.id} className="title-item">
                <button
                  type="button"
                  className="title-row"
                  aria-pressed={on}
                  onClick={() => onSelect(on ? null : item.id)}
                >
                  <span className="title-dot" style={{ background: `var(--${item.category})` }} />
                  <span>
                    {item.title}
                    {on && <span className="title-details">{describeItem(item)}</span>}
                  </span>
                </button>
                {!example && (
                  <button
                    type="button"
                    className="star-button"
                    aria-label={`Favorite ${item.title}`}
                    aria-pressed={Boolean(item.favorite)}
                    onClick={() => onFavorite(item)}
                  >
                    <Star size={18} filled={item.favorite} />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {selected && !example && <button type="button" className="edit-button" onClick={onEdit}>Edit this title</button>}
    </div>
  );
}
