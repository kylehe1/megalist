import { CATEGORIES, categoryLabel } from '../constants.js';

// A closer look at the shared list, on request.
export default function About({ items }) {
  const count = (name) => items.filter((item) => item.category === name).length;
  const categories = [...CATEGORIES].sort((a, b) => count(b) - count(a));
  const titles = (test) => items.filter(test).map((item) => item.title).sort().join(', ') || 'none right now';
  return (
    <>
      <button type="button" className="text-button" popoverTarget="about">About this planet</button>
      <div id="about" className="help" popover="auto">
        <h2>About kyle's planet</h2>
        <p>Mostly {categoryLabel(categories[0])}.</p>
        <ul>
          {categories.map((name) => (
            <li key={name}><span className="title-dot" style={{ background: `var(--${name})` }} /> <span><b>{categoryLabel(name)}</b> {count(name)}</span></li>
          ))}
        </ul>
        <p><b>Watching</b> {titles((item) => item.progress === 'in progress')}</p>
        <p><b>Favorites</b> {titles((item) => item.favorite)}</p>
        <button type="button" className="edit-button" popoverTarget="about" popoverTargetAction="hide">Close</button>
      </div>
    </>
  );
}
