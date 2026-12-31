import Star from './Star.jsx';

// The same symbols the planet uses for its titles. `name` is a progress or 'favorites'.
export default function Marker({ name }) {
  if (name === 'favorites') return <Star size={14} filled />;
  return (
    <svg className="marker" aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.4">
      {name === 'planned' && <circle cx="7" cy="7" r="3.8" />}
      {name === 'in progress' && <><circle cx="7" cy="7" r="3" fill="currentColor" stroke="none" /><circle cx="7" cy="7" r="5.8" /></>}
      {name === 'finished' && <circle cx="7" cy="7" r="4.4" fill="currentColor" stroke="none" />}
      {name === 'unreleased' && <><circle cx="7" cy="7" r="2.4" fill="currentColor" stroke="none" /><ellipse cx="7" cy="7" rx="6.2" ry="2.6" transform="rotate(-25 7 7)" strokeWidth="1.1" /></>}
    </svg>
  );
}
