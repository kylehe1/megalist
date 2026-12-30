// One pill for every filter and picker. A category chip fills with its own color when it is on.
export default function Chip({ on, category, onClick, children }) {
  const style = category && { '--chip-color': `var(--${category})` };
  return (
    <button type="button" className="chip" aria-pressed={on} style={style} onClick={onClick}>
      {children}
    </button>
  );
}
