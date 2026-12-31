import { useLayoutEffect, useRef, useState } from 'react';
import { GROUP, labelSides, linksOf, looseEnd } from '../constellation.js';
import { progressLabel } from '../constants.js';

const STEP = 190; // milliseconds between two stars while the path is drawn
let pen; // only measures names

function widthOf(label, small) {
  pen ||= document.createElement('canvas').getContext('2d');
  pen.font = `600 ${small ? 13 : 15}px Figtree, Arial, sans-serif`;
  return Math.min(pen.measureText(label).width + 16, small ? 112 : 180);
}

// The constellation over the planet: a star for each installment, joined in watch order.
// It unfolds from the title's own dot, and folds back into it when `leaving`.
export default function SeriesChart({ item, starId, onStar, replays, leaving, planetRef }) {
  const ref = useRef(null);
  const [box, setBox] = useState(null); // { size, dot }: the chart's width, and where the title's dot is inside it
  const [openedOn] = useState(item.id);

  useLayoutEffect(() => {
    const chart = ref.current;
    function measure() {
      const [x, y] = planetRef.current.restingPlace(item.id);
      setBox({ size: chart.clientWidth, dot: [x - chart.offsetLeft, y - chart.offsetTop] });
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(chart.parentElement); // the dot also moves when only the page's height changes
    return () => observer.disconnect();
  }, [item.id]);

  const { installments } = item;
  const group = Math.floor(installments.findIndex((entry) => entry.id === starId) / GROUP);
  return (
    <div
      ref={ref}
      className={leaving ? 'series-chart leaving' : 'series-chart'}
      style={{ '--tint': `var(--${item.category})` }}
      role="group"
      aria-label={`${item.title} constellation`}
      inert={leaving}
    >
      {/* The key draws it again from the start. A change to the list keeps it, so the stars stay steady. */}
      {box && (
        <Drawing
          key={`${item.id}/${group}/${replays}`}
          wait={replays ? 0 : item.id === openedOn ? 120 : 520} // the planet first has to turn to another title
          installments={installments}
          group={group}
          box={box}
          starId={starId}
          onStar={onStar}
        />
      )}
    </div>
  );
}

function Drawing({ wait, installments, group, box: { size, dot }, starId, onStar }) {
  const small = size < 400;
  const shown = installments.slice(group * GROUP, (group + 1) * GROUP);
  const links = linksOf(installments);
  const at = new Map(shown.map(({ id, x, y }) => [id, [x, y]]));
  const stars = [...at.values()];

  // A line belongs to the installment it leads to. Links to another group end in the open.
  const lines = [];
  const loose = [];
  for (const [i, entry] of installments.entries()) {
    const from = links.get(entry.id);
    if (!from) continue;
    const ends = [at.get(from), at.get(entry.id)];
    const line = { id: entry.id, future: !['finished', 'in progress'].includes(entry.progress) };
    const order = Math.max(i, installments.findIndex((other) => other.id === from)) - group * GROUP;
    if (ends[0] && ends[1]) lines.push({ ...line, ends, order });
    else if (ends[0] || ends[1]) loose.push({ ...line, star: ends[0] ?? ends[1], order: ends[0] ? shown.length : 0 });
  }
  for (const line of loose) {
    line.ends = [line.star, looseEnd(line.star, stars, lines.map(({ ends }) => ends))];
    lines.push({ ...line, loose: true });
  }
  const sides = labelSides(stars, lines.map(({ ends }) => ends), shown.map(({ label }) => widthOf(label, small)), size);

  // Whatever arrives after the first drawing appears at once.
  const [drawnAt] = useState(() => performance.now() + wait + shown.length * STEP);
  const delay = (order) => (performance.now() < drawnAt ? wait + order * STEP : 0);

  return (
    <>
      <svg aria-hidden="true" viewBox={`0 0 ${size} ${size}`}>
        {lines.map(({ id, ends, future, order, loose: open }) => {
          const [[x1, y1], [x2, y2]] = ends.map((end) => end.map((v) => v * size));
          return (
            <Late key={`${id}/${Boolean(open)}`} delay={delay(order) - 90}>
              {(style) => (
                <line
                  className={['series-line', future && 'future', open && 'loose'].filter(Boolean).join(' ')}
                  style={{ ...style, transformOrigin: `${x1}px ${y1}px` }}
                  x1={x1} y1={y1} x2={x2} y2={y2}
                />
              )}
            </Late>
          );
        })}
      </svg>
      {shown.map(({ id, label, progress, x, y, parentId }, i) => (
        <Late key={id} delay={delay(i)}>
          {(style) => (
            <button
              type="button"
              className={`series-star ${sides[i]} ${i ? '' : 'first'}`}
              data-progress={progress}
              style={{ ...style, left: x * size, top: y * size, '--dot-x': `${dot[0] - x * size}px`, '--dot-y': `${dot[1] - y * size}px` }}
              aria-pressed={id === starId}
              aria-label={[label, progressLabel(progress), parentId && `after ${installments.find((other) => other.id === parentId).label}`].filter(Boolean).join(', ')}
              onClick={() => onStar(id)}
            >
              <i />
              <span className="series-name">{label}</span>
            </button>
          )}
        </Late>
      ))}
    </>
  );
}

// Keeps the delay something was first drawn with, so its animation never restarts.
function Late({ delay, children }) {
  const [first] = useState(Math.max(0, delay));
  return children({ '--delay': `${first}ms` });
}
