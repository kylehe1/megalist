import { useEffect, useRef } from 'react';
import { PROGRESS, progressLabel } from '../constants.js';
import { describeItem } from '../list-logic.js';
import Chip from '../ui/Chip.jsx';
import Marker from '../ui/Marker.jsx';
import Star from '../ui/Star.jsx';
import CommandBox from './CommandBox.jsx';
import Legend from './Legend.jsx';
import TitleDetails from './TitleDetails.jsx';

const LANDING_CHOICES = ['romance', 'shonen', 'movies', 'story'];

// The panel beside the planet: search, quick updates, filters and the matching titles.
// `matches` is already filtered and in order. `picked` is false while the selected title is only the best match of a search.
// `shared` is set when this is Kyle's list, which visitors can only look at.
export default function PlanetScreen({
  items, matches, query, status, category, selected, picked, hint, onSearch, onFilter, onCategory, onAllCategories, onSelect, onLand, onUpdate, onEdit, onCommand, onChoose, example, shared, onExample, searchRef,
}) {
  const listRef = useRef(null);
  const readOnly = example || Boolean(shared);
  const searching = query.trim() !== '';

  // A dot can be clicked while a search or filter hides its title, and a change can move a title out of the filter.
  // Then show only that title, with a way back.
  const outsideFilter = selected && !matches.includes(selected);
  const rows = outsideFilter ? [selected] : matches;
  const isNew = items.length === 0 && !shared;
  const empty = items.length === 0 && !searching;
  const notFound = searching && rows.length === 0;
  const grouped = !searching && !status && !outsideFilter;

  const inCategory = category ? items.filter((item) => item.category === category) : items; // what the filters count

  const filterName = [progressLabel(status), category].filter(Boolean).join(' ');
  let heading = ['All', category, inCategory.length].filter(Boolean).join(' ');
  if (outsideFilter) heading = 'Selected';
  else if (searching) heading = matches.length === 1 ? '1 match' : `${matches.length} matches`;
  else if (status) heading = `All ${filterName}`;

  // New results start at the top.
  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = 0;
  }, [query, status, category]);

  // Bring the selected row into view by scrolling only this list, never the page.
  useEffect(() => {
    const list = listRef.current;
    const row = list?.querySelector('.title-item.on');
    if (!row) return;
    const heading = grouped ? 34 : 0; // the group's name covers the top
    const listBox = list.getBoundingClientRect();
    const rowBox = row.getBoundingClientRect();
    if (rowBox.top < listBox.top + heading || rowBox.bottom > listBox.bottom) {
      list.scrollTop += rowBox.top - listBox.top - heading;
    }
  }, [selected?.id, selected?.progress, picked, query, status, grouped]);

  // Closes the selected title. Its row is a good place for keyboard focus, if it is still there.
  function close() {
    const row = document.getElementById(`title-${selected.id}`);
    onSelect(null);
    row?.focus({ preventScroll: true });
  }

  // Escape closes the selected title from anywhere, unless something else on the page used it first.
  useEffect(() => {
    if (!selected) return;
    function onKeyDown(event) {
      if (event.key === 'Escape' && !event.defaultPrevented && !document.querySelector('.help:popover-open')) close();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selected?.id]);

  function clearSearch() {
    onSearch('');
    searchRef.current.focus();
  }

  return (
    <>
      <Legend items={items} category={category} onCategory={onCategory} hint={hint && items.length > 0} />

      <div className={searching ? 'panel searching' : 'panel'}>
        <label className="panel-label" htmlFor="search">{isNew ? 'Build your planet.' : 'What are you looking for?'}</label>
        {isNew && <p className="intro">Every anime you add becomes a point of light.</p>}
        <div className="search">
          <input
            id="search"
            ref={searchRef}
            className="search-input"
            placeholder={isNew ? 'enter your first anime' : 'search'}
            autoComplete="off"
            value={query}
            onChange={(event) => onSearch(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Escape' || !query) return;
              event.preventDefault();
              onSearch('');
            }}
          />
          {query && <button type="button" className="search-clear" onClick={clearSearch}>clear</button>}
        </div>

        {items.length > 0 && !readOnly && (
          <CommandBox items={items} selected={selected} onCommand={onCommand} onChoose={onChoose} />
        )}

        {example && <p className="intro">This is an example, so nothing here is saved. Your own list starts empty.</p>}

        {items.length > 0 && <div className="chips panel-filters" role="group" aria-label="Show by progress">
          {[...PROGRESS, 'favorites'].map((name) => {
            const count = inCategory.filter((item) => (name === 'favorites' ? item.favorite : item.progress === name)).length;
            return (
              <Chip key={name} on={status === name} onClick={() => onFilter(status === name ? '' : name)}>
                <Marker name={name} /> <span className={name === 'favorites' ? 'visually-hidden' : undefined}>{progressLabel(name)}</span> {count}
              </Chip>
            );
          })}
        </div>}

        {!empty && (
          <div className="panel-heading">
            <h2><span role="status">{heading}</span></h2>
            {outsideFilter && (searching || filterName) ? (
              <button type="button" onClick={() => onSelect(null)}>Back to {searching ? 'results' : filterName}</button>
            ) : category && !searching && (
              <button type="button" onClick={onAllCategories}>Show all categories</button>
            )}
          </div>
        )}

        {empty && shared ? (
          <p className="not-found">{shared.failed ? 'This list could not load. Try again in a minute.' : shared.items ? 'Nothing here yet.' : 'Loading…'}</p>
        ) : empty ? (
          <div className="welcome">
            <div className="chips">
              <button type="button" className="switch-button" onClick={() => searchRef.current.focus()}>Add an anime</button>
              <button type="button" className="edit-button" onClick={onExample}>Explore an example</button>
            </div>
            <p>No account needed. Saved in this browser.</p>
          </div>
        ) : !searching && rows.length === 0 ? (
          <p className="not-found">
            {status === 'favorites' && !readOnly ? 'No favorites here yet. Press the star next to a title to add one.' : 'Nothing here yet.'}
          </p>
        ) : notFound && readOnly ? (
          <p className="not-found">Not on this planet yet.</p>
        ) : notFound ? (
          <>
            <p className="not-found">Not on your planet yet. Pick a continent to add it as planned.</p>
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
            {rows.flatMap((item, i) => {
              const on = item === selected;
              const open = on && picked;
              const startsGroup = grouped && item.progress !== rows[i - 1]?.progress;
              return [
                startsGroup && (
                  <h3 key={item.progress} className="title-group">
                    {progressLabel(item.progress)} {inCategory.filter((other) => other.progress === item.progress).length}
                  </h3>
                ),
                <div key={item.id} className={on ? 'title-item on' : 'title-item'} style={{ '--tint': `var(--${item.category})` }}>
                  <button
                    type="button"
                    id={`title-${item.id}`}
                    className="title-row"
                    aria-expanded={open}
                    onClick={() => onSelect(open ? null : item.id)}
                  >
                    <span className="title-dot" style={{ background: `var(--${item.category})` }} />
                    <span>
                      {item.title}
                      {on && !picked && <span className="title-hint">{describeItem(item)}</span>}
                    </span>
                  </button>
                  {readOnly && item.favorite && (
                    <span className="star-button star-mark" role="img" aria-label="Favorite"><Star size={18} filled /></span>
                  )}
                  {!readOnly && (
                    <button
                      type="button"
                      className="star-button"
                      aria-label={`Favorite ${item.title}`}
                      aria-pressed={Boolean(item.favorite)}
                      onClick={() => onUpdate(item, { favorite: !item.favorite })}
                    >
                      <Star size={18} filled={item.favorite} />
                    </button>
                  )}
                  {open && <TitleDetails item={item} onUpdate={readOnly ? null : onUpdate} onEdit={onEdit} onClose={close} />}
                </div>,
              ];
            })}
          </div>
        )}
      </div>
    </>
  );
}
