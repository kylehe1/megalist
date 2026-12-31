const PATHS = {
  search: 'M17 10a7 7 0 1 0-14 0 7 7 0 1 0 14 0M15 15l6 6',
  group: 'M3 7h5m4 0h9M3 17h10m4 0h4M8 4v6m9 4v6',
  down: 'M6 9l6 6 6-6',
  check: 'M5 12l4 4 10-10',
  plus: 'M12 6v12M6 12h12',
  close: 'M6 6l12 12M18 6L6 18',
  trash: 'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  'in progress': 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M10 8l6 4-6 4z',
  planned: 'M6 3h12v18l-6-4-6 4z',
  finished: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 12l3 3 5-6',
  unreleased: 'M4 7h16v14H4zM8 3v6m8-6v6M4 12h16',
};

export default function Icon({ name }) {
  return (
    <svg className={`icon icon-${name}`} aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round">
      <path d={PATHS[name]} />
    </svg>
  );
}
