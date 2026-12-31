// The same drawing as public/favicon.svg.
export default function PlanetMark() {
  return (
    <svg className="planet-mark" aria-hidden="true" viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="1.7">
      <circle cx="17" cy="19" r="11" />
      <ellipse cx="17" cy="19" rx="17" ry="4.6" transform="rotate(-32 17 19)" />
      <path fill="currentColor" stroke="none" d="M28 0q0 6 6 6-6 0-6 6 0-6-6-6 6 0 6-6" />
    </svg>
  );
}
