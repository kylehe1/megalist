// Where the stars of a series go. Pure geometry: every position is a share (0 to 1) of a square, so the same
// shape fits any screen. A star's place comes from the title's id and its own id, and is then saved with it,
// so nothing that happens later can move it by accident.
import { hash, makeRandom } from './random.js';

export const GROUP = 8; // how many stars are shown at once. Each group has the whole square to itself.

const TAU = Math.PI * 2;
const REACH = 0.42; // stars stay within this distance of the middle, which is about where the planet ends
const GAP = 0.2; // between two stars
const CLEAR = 0.095; // between a line and a star it doesn't belong to

const away = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const angleOf = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
const turnBetween = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const between = (rnd, from, to) => from + (to - from) * rnd();

function awayFromLine(p, [a, b]) {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const t = Math.min(1, Math.max(0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return away(p, [a[0] + dx * t, a[1] + dy * t]);
}

export function crosses([a, b], [c, d]) {
  const side = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
}

// What each installment follows, as a Map from its id to another id or null. A movie with a parent branches off.
// Everything else is the path itself, in watch order.
export function linksOf(installments) {
  let last = null;
  return new Map(installments.map(({ id, parentId }) => {
    if (parentId) return [id, parentId];
    const link = [id, last];
    last = id;
    return link;
  }));
}

const groupsOf = (installments) => new Map(installments.map(({ id }, i) => [id, Math.floor(i / GROUP)]));

// How badly a star at p would crowd the rest. 0 is a good place.
function trouble(p, neighbors, others, lines) {
  const mine = neighbors.map((other) => [p, other]);
  let sum = Math.max(0, away(p, [0.5, 0.5]) - REACH);
  for (const other of others) {
    sum += Math.max(0, GAP - away(p, other));
    for (const line of mine) if (line[1] !== other) sum += Math.max(0, CLEAR - awayFromLine(other, line));
  }
  for (const line of lines) {
    if (!neighbors.includes(line[0]) && !neighbors.includes(line[1])) for (const own of mine) if (crosses(own, line)) sum += 1;
    sum += Math.max(0, CLEAR - awayFromLine(p, line));
  }
  return sum;
}

// Gives a position to every installment that needs one, and returns the list. `before` is the list as it was:
// a star only moves if what it follows, or the group it is in, has changed and its old place no longer works.
export function arrange(titleId, installments, before = []) {
  const links = linksOf(installments);
  const groups = groupsOf(installments);
  const [oldLinks, oldGroups] = [linksOf(before), groupsOf(before)];
  const placed = new Map(installments.filter(({ x }) => x !== undefined).map(({ id, x, y }) => [id, [x, y]]));

  for (const { id, parentId } of installments) {
    const settled = placed.has(id) && links.get(id) === oldLinks.get(id) && groups.get(id) === oldGroups.get(id);
    if (settled) continue;

    const here = (other) => other !== id && groups.get(other) === groups.get(id) && placed.get(other);
    const others = installments.map((other) => here(other.id)).filter(Boolean);
    const lines = [...links].map(([a, b]) => [here(a), here(b)]).filter(([a, b]) => a && b);
    const from = here(links.get(id));
    const neighbors = [from, ...[...links].map(([a, b]) => b === id && here(a))].filter(Boolean);
    if (placed.has(id) && trouble(placed.get(id), neighbors, others, lines) === 0) continue;

    // The title decides the character of the whole path, and the installment its own small differences.
    const title = makeRandom(hash(`${titleId}/${groups.get(id)}`) || 1);
    const own = makeRandom(hash(`${titleId}/${id}`) || 1);
    title(); own(); // similar seeds begin with similar numbers
    const start = title() * TAU;
    const facing = start + Math.PI + between(title, -0.6, 0.6);
    const stride = between(title, 0.23, 0.35);
    const sway = between(title, 0.35, 1.35);
    const style = Math.floor(title() * 3); // zigzag, one long curve, or wandering
    const side = title() < 0.5 ? -1 : 1;
    const out = between(title, 0.12, 0.34);
    const first = [0.5 + out * Math.cos(start), 0.5 + out * Math.sin(start)];

    let heading = facing;
    let length = stride + between(own, -0.05, 0.05);
    if (from) {
      const beforeIt = here(links.get(links.get(id)));
      if (beforeIt) heading = angleOf(beforeIt, from);
      const earlier = beforeIt && here(links.get(links.get(links.get(id))));
      const lastTurn = earlier && Math.sin(heading - angleOf(earlier, beforeIt)) < 0 ? -1 : 1;
      const random = own() < 0.5 ? -1 : 1;
      const turn = !earlier ? side : style === 0 ? -lastTurn : style === 1 ? side : random;
      if (parentId) {
        heading += random * between(own, 1.2, 1.9);
        length = between(own, 0.21, 0.27);
      } else heading += turn * sway * between(own, 0.7, 1.2);
    }

    // Tries places around the one before it, then anywhere on the planet.
    const options = [];
    const consider = (p, taste) => options.push({ p, taste, bad: trouble(p, neighbors, others, lines) });
    if (from) {
      const shift = own();
      for (let i = 0; i < 40; i++) {
        const angle = ((i + shift) / 40) * TAU;
        for (const far of [length, 0.21, 0.25, 0.29, 0.33, 0.37]) {
          const p = [from[0] + far * Math.cos(angle), from[1] + far * Math.sin(angle)];
          const nearest = Math.min(1, ...others.filter((other) => other !== from).map((other) => away(p, other)));
          // The last part keeps the whole shape balanced around the middle.
          const middle = [0, 1].map((k) => [p, ...others].reduce((sum, other) => sum + other[k], 0) / (others.length + 1));
          consider(p, 1.6 * turnBetween(angle, heading) + 5 * Math.abs(far - length) + 4 * Math.max(0, 0.26 - nearest) + (others.length < 4 ? 9 : 2) * away(middle, [0.5, 0.5]) + 8 * Math.max(0, away(p, [0.5, 0.5]) - 0.34));
        }
      }
    }
    if (!options.some(({ bad }) => bad === 0)) {
      const target = from ? [from[0] + length * Math.cos(heading), from[1] + length * Math.sin(heading)] : first;
      for (let x = 0.08; x <= 0.92; x += 0.03) {
        for (let y = 0.08; y <= 0.92; y += 0.03) consider([x, y], 10 * away([x, y], target));
      }
    }
    options.sort((a, b) => a.bad - b.bad || a.taste - b.taste);

    // Of the good ones, takes the first that leaves the path a way to go on, so it doesn't box itself in.
    const tail = !parentId || !from ? null : here(installments.findLast((other) => !other.parentId && here(other.id))?.id);
    const waysOn = (p) => {
      const [end, stars, paths] = [tail ?? p, [...others, p], from ? [...lines, [from, p]] : lines];
      let ways = 0;
      for (let i = 0; i < 48; i++) {
        const far = i % 2 ? 0.22 : 0.3;
        if (trouble([end[0] + far * Math.cos((i / 48) * TAU), end[1] + far * Math.sin((i / 48) * TAU)], [end], stars, paths) === 0) ways++;
      }
      return ways;
    };
    let best = options[0];
    let most = -1;
    for (const option of options.slice(0, 80)) {
      if (option.bad > best.bad) break;
      const ways = waysOn(option.p);
      if (ways > most) [best, most] = [option, ways];
      if (ways >= 8) break;
    }
    placed.set(id, best.p.map((v) => Math.round(v * 1000) / 1000));
  }

  return installments.map((entry) => {
    const [x, y] = placed.get(entry.id);
    return entry.x === x && entry.y === y ? entry : { ...entry, x, y };
  });
}

// A short loose end for a link to a star in another group: which way it can point without touching anything.
export function looseEnd(star, stars, lines) {
  let best = null;
  for (let i = 0; i < 16; i++) {
    const end = [star[0] + 0.17 * Math.cos((i / 16) * TAU), star[1] + 0.17 * Math.sin((i / 16) * TAU)];
    const room = Math.min(
      1,
      ...stars.filter((other) => other !== star).map((other) => away(end, other)),
      ...lines.map((line) => awayFromLine(end, line)),
    ) + 0.3 * away(end, [0.5, 0.5]);
    if (!best || room > best.room) best = { end, room };
  }
  return best.end;
}

// Which side of its star each name goes on, for a square of `size` pixels. `widths` are the names' widths.
const SIDES = {
  below: (w) => [0, 34, w],
  above: (w) => [0, -34, w],
  right: (w) => [26 + w / 2, 0, w],
  left: (w) => [-26 - w / 2, 0, w],
};
const HEIGHT = 24;

export function labelBox([x, y], width, side) {
  const [dx, dy, w] = SIDES[side](width);
  return { left: x + dx - w / 2, right: x + dx + w / 2, top: y + dy - HEIGHT / 2, bottom: y + dy + HEIGHT / 2 };
}

const overlap = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));

// About how much of a line runs under a box, in pixels.
function under(box, [a, b]) {
  let hits = 0;
  const steps = Math.ceil(away(a, b) / 4);
  for (let i = 0; i <= steps; i++) {
    const [x, y] = [a[0] + ((b[0] - a[0]) * i) / steps, a[1] + ((b[1] - a[1]) * i) / steps];
    if (x > box.left && x < box.right && y > box.top && y < box.bottom) hits += 4;
  }
  return hits;
}

export function labelSides(stars, lines, widths, size) {
  const points = stars.map((p) => p.map((v) => v * size));
  const paths = lines.map((line) => line.map((p) => p.map((v) => v * size)));
  const sides = points.map(() => 'below');
  const cost = (i, side) => {
    const box = labelBox(points[i], widths[i], side);
    let sum = Object.keys(SIDES).indexOf(side) * 3 + Math.max(0, -8 - box.left, box.right - size - 8) * 40;
    points.forEach(([x, y], j) => {
      if (j === i) return;
      sum += overlap(box, { left: x - 16, right: x + 16, top: y - 16, bottom: y + 16 }) * 6;
      sum += overlap(box, labelBox(points[j], widths[j], sides[j])) * 8;
    });
    for (const path of paths) sum += under(box, path) * 4;
    return sum;
  };
  // A few rounds, because moving one name can free the place another one wants.
  for (let round = 0; round < 4; round++) {
    points.forEach((_, i) => {
      sides[i] = Object.keys(SIDES).reduce((best, side) => (cost(i, side) < cost(i, best) ? side : best));
    });
  }
  return sides;
}
