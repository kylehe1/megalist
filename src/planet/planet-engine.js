/**
 * planet-engine.js
 * The dotted planet from the Mega List design. Plain canvas 2D, no dependencies.
 *
 * const planet = createPlanet(canvas, { onSelect, onCategory, onDrag, onHover, onCrowd });
 * planet.setData({ items, query, status, category, selectedId, hoveredId, lit, compact, cinema, paused });  // call whenever any of these change
 * planet.focus(id);      // spin to a title. focus(null) turns to the chosen category, or goes back to idle spinning
 * planet.showOff();     // turn to an angle with several continents, then go on spinning
 * planet.land(id);       // play the "new title drops onto the planet" animation
 * planet.setVisible(b);  // pause drawing while the list view is showing
 * planet.picture({ width, height, scale, transparent }); // the planet as it is now, on a new canvas
 * planet.destroy();
 *
 * item = { id, title, category, progress, favorite }
 *   category: 'romance' | 'shonen' | 'movies' | 'story'
 *   progress: 'in progress' | 'planned' | 'finished' | 'unreleased'
 *   favorite: true draws a bigger, glowing star instead of a dot
 *
 * status: '' for everything, a progress, or 'favorites'
 * category: '' for the whole planet, or the only continent to light up
 *
 * onCategory(category) fires when a continent's name is clicked.
 * lit: a Set of the ids that match the search and filters, or null for all
 * cinema: true centers a bigger planet and names a title now and then. paused: true freezes it.
 * compact: true shrinks the planet on a phone, to leave room for search results
 *
 * onHover(id | null) fires when the pointer moves onto or off a title.
 * onCrowd(ids) fires instead of onSelect when a finger covers several titles.
 * onDrag() fires after the planet was dragged.
 * onSelect(id | null) fires when a title dot (or empty space) is clicked.
 */

export const CATEGORY_COLORS = {
  romance: '#FF7FAE',
  shonen: '#FF9A3C',
  movies: '#B196FF',
  story: '#F5E36B',
};

const BG = '#04060E';
const OCEAN = 4;
const HIDDEN = -1; // a dot that is in the ocean but not shown there
const TAU = Math.PI * 2;

// Each category is a continent around a center point on the sphere. It grows with its number of titles.
const LANDS = [
  { key: 'romance', hues: ['#FF7FAE', '#FF5C8A', '#FFB3D1'], center: [0.6, 0.3, 0.75] },
  { key: 'shonen', hues: ['#FF9A3C', '#FF6B3D', '#FFC46B'], center: [-0.8, 0.3, 0.4] },
  { key: 'movies', hues: ['#B196FF', '#8B6BFF', '#E3A8FF'], center: [-0.1, -0.85, 0.4] },
  { key: 'story', hues: ['#F5E36B', '#C9E85A', '#FFF3B0'], center: [0.3, 0.3, -0.9] },
].map((l) => {
  const n = Math.hypot(...l.center);
  return { ...l, center: l.center.map((v) => v / n) };
});
const OCEAN_HUES = ['#4C6FC4', '#3E5BA8', '#6C8FE0'];
const MAX_SIZE = 1.15;
// 0 titles: 0.5, 5: 0.66, 20: 0.87, 40: 0.97, 80: 1.05. Quick at first, then slower, so no continent takes over.
const sizeFor = (titles) => 0.5 + ((MAX_SIZE - 0.5) * titles) / (titles + 15);
const REST_AFTER_DRAG = 2500; // milliseconds
const SLOTS = 120; // title positions on each continent
const EXTRA_SLOTS = 60; // more positions, only used once the first ones are full
const RING_SLOTS = 24; // and as many extra ones between them

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

const angleTo = (center, p) => Math.acos(clamp(p[0] * center[0] + p[1] * center[1] + p[2] * center[2], -1, 1));

// Moves a point straight toward or away from a center, along the sphere.
function stretch(center, p, by) {
  const angle = angleTo(center, p);
  if (angle < 1e-6) return p;
  const a = Math.sin(angle * (1 - by)) / Math.sin(angle);
  const b = Math.sin(angle * by) / Math.sin(angle);
  return p.map((v, i) => center[i] * a + v * b);
}

const length = (p) => Math.hypot(...p);

// Joins places into one constellation, as [from, to] indexes: each next one links to the nearest that is already in it.
function connect(points) {
  const units = points.map((p) => p.map((v) => v / length(p)));
  const best = units.map(() => ({ d: Infinity, from: 0 }));
  const left = new Set(units.keys());
  const out = [];
  let now = 0;
  while (left.delete(now) && left.size) {
    let next = -1;
    for (const i of left) {
      const d = dist(units[i], units[now]);
      if (d < best[i].d) best[i] = { d, from: now };
      if (next < 0 || best[i].d < best[next].d) next = i;
    }
    out.push([best[next].from, next]);
    now = next;
  }
  return out;
}

// Adds a five-pointed star to the current path.
function starPath(ctx, x, y, r) {
  for (let i = 0; i < 10; i++) {
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    const reach = i % 2 ? r * 0.5 : r;
    ctx.lineTo(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach);
  }
  ctx.closePath();
}

// Seeded random, so the planet looks identical on every load.
function makeRandom(seed) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function hash(text) {
  let h = 2166136261;
  for (const ch of String(text)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

function buildWorld(count) {
  const rnd = makeRandom(7);
  const golden = Math.PI * (3 - Math.sqrt(5));
  const coast = (x, y, z) =>
    0.13 * Math.sin(5.1 * x + 2.3 * z) + 0.1 * Math.sin(7.7 * y - 4.1 * x + 1) +
    0.07 * Math.sin(13 * z + 9 * y) + 0.04 * Math.sin(23 * x - 19 * z);

  // Dots: evenly spread over a sphere, slightly jittered. Land shows all of them, ocean about 30%.
  // Three shades in soft patches, so land is never one flat color.
  const dots = [];
  for (let i = 0; i < count; i++) {
    const y = 1 - (2 * (i + 0.5)) / count;
    const r = Math.sqrt(1 - y * y);
    const a = i * golden;
    const j = () => (rnd() - 0.5) * 0.022;
    const p = [Math.cos(a) * r + j(), y + j(), Math.sin(a) * r + j()];
    const u = Math.sin(6 * p[0] + 4 * p[1]) + Math.sin(8 * p[2] - 5 * p[1]) + (rnd() - 0.5) * 1.6;
    dots.push({
      p, land: HIDDEN, height: 1, angles: LANDS.map((l) => angleTo(l.center, p)),
      shade: u > 0.75 ? 2 : u < -0.65 ? 1 : 0, inOcean: rnd() < 0.3, lift: 0.035 * rnd(), phase: rnd() * TAU, size: 0.65 + rnd() * 0.8,
    });
  }

  // Neighbours that get a faint thread between them when both are on the same continent.
  const pairs = [];
  for (let i = 0; i < count; i++) {
    if (rnd() < 0.3) continue;
    let best = -1;
    let min = 0.07;
    for (const step of [89, 144, 233, 377, 610]) {
      if (i + step >= count) continue;
      const d = dist(dots[i].p, dots[i + step].p);
      if (d < min) { min = d; best = i + step; }
    }
    if (best >= 0) pairs.push([i, best]);
  }

  const groups = [];
  for (let k = 0; k <= OCEAN; k++) for (let v = 0; v < 3; v++) groups.push({ land: k, hue: (k === OCEAN ? OCEAN_HUES : LANDS[k].hues)[v], ids: [] });
  const links = LANDS.map(() => []);

  // Decides which dots are land for these continent sizes. The coast is stretched along, so each shape stays the same.
  function shape(sizes) {
    for (const g of groups) g.ids = [];
    dots.forEach((q, i) => {
      let land = 0;
      let d = 9;
      sizes.forEach((size, k) => { if (q.angles[k] / size < d) { d = q.angles[k] / size; land = k; } });
      const isLand = d < 0.58 || (d < 1.28 && d + coast(...stretch(LANDS[land].center, q.p, MAX_SIZE / sizes[land])) < 0.93);
      q.land = isLand ? land : q.inOcean ? OCEAN : HIDDEN;
      q.height = isLand ? 1 + q.lift : 0.985;
      if (q.land !== HIDDEN) groups[q.land * 3 + q.shade].ids.push(i);
    });
    for (const list of links) list.length = 0;
    for (const pair of pairs) {
      const { land } = dots[pair[0]];
      if (links[land] && dots[pair[1]].land === land) links[land].push(pair);
    }
  }

  // Well spaced places where titles can sit, picked with every continent at its largest.
  shape(LANDS.map(() => MAX_SIZE));
  const pools = LANDS.map((_, k) => dots.filter((q) => q.land === k && q.angles[k] / MAX_SIZE < 0.8).map((q) => q.p));
  const slots = pools.map((pool) => {
    const out = [];
    for (let gap = 0.2; out.length < SLOTS && gap > 0.02; gap *= 0.82) {
      for (const p of pool) {
        if (out.length >= SLOTS) break;
        if (rnd() < 0.4 && out.every((o) => dist(p, o) > gap)) out.push(p);
      }
    }
    return out;
  });

  const ring = [];
  for (let i = 0; i < 2600; i++) {
    const r = rnd() < 0.62 ? 1.3 + 0.13 * rnd() : 1.47 + 0.07 * rnd();
    const a = rnd() * TAU;
    ring.push([Math.cos(a) * r, (rnd() - 0.5) * 0.012, Math.sin(a) * r, rnd()]);
  }
  const stars = Array.from({ length: 170 }, () => [rnd(), rnd(), rnd()]);
  const sparks = Array.from({ length: 46 }, () => {
    const a = Math.floor(rnd() * 4);
    const b = rnd() < 0.6 ? a : Math.floor(rnd() * 4);
    const pick = (land) => [land, Math.floor(rnd() * SLOTS)];
    return { from: pick(a), to: pick(b), land: a, offset: rnd(), speed: 0.05 + rnd() * 0.07 };
  });

  // Extra places, each in the emptiest spot left. Added last, so everything above stays as it was.
  slots.forEach((out, k) => {
    const pool = pools[k];
    const room = pool.map((p) => Math.min(...out.map((o) => dist(p, o))));
    for (let i = 0; i < EXTRA_SLOTS; i++) {
      const next = pool[room.indexOf(Math.max(...room))];
      out.push(next);
      pool.forEach((p, j) => { room[j] = Math.min(room[j], dist(p, next)); });
    }
  });
  return { dots, groups, links, slots, ring, stars, sparks, shape };
}

export function createPlanet(canvas, { onSelect = () => {}, onCategory = () => {}, onDrag = () => {}, onHover = () => {}, onCrowd = () => {}, spin = 1, dotCount = 25000 } = {}) {
  const world = buildWorld(dotCount);
  const { dots } = world;
  const n = dots.length;
  const X = new Float32Array(n);
  const Y = new Float32Array(n);
  const Z = new Float32Array(n);
  let ctx = canvas.getContext('2d');
  let shot = null; // { width, height, scale, transparent } while drawing a picture
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  let data = { items: [], query: '', status: '', category: '', selectedId: null, hoveredId: null, lit: null, compact: false, cinema: false, paused: false };
  let places = new Map(); // id -> { zone, slot }, plus p on the ring
  let sizes = null; // of each continent right now. They glide to `goalSizes`.
  let goalSizes = null;
  let spots = []; // world.slots, moved to fit the current sizes
  const landing = new Map(); // id -> start time
  const moves = new Map(); // id -> { from, start } of titles gliding to a new place, such as off the ring
  const ripples = new Map(); // id -> start time, for titles that were just finished
  let shootingAt = 0; // when the next shooting star comes
  const cam = { yaw: -0.8, pitch: 0.3, dim: 0, focus: 0, names: 1, lines: 0, compact: 0, cinema: 0 };
  let constellation = []; // pairs of favorites to join, as [item, item]
  const shade = [...LANDS, 'ocean'].map(() => 1); // how lit each continent is, and the ocean last
  let goal = null;
  let drag = null;
  let ringTurn = 0; // how far the ring and its titles have turned, on top of the planet's own turning
  let restUntil = 0; // after a drag, the planet holds still until this time
  let hoverId = null;
  let hoverName = null;
  let hits = [];
  let showcase = { round: -1, id: null }; // the title that full view is naming
  let nameBoxes = []; // the clickable continent names on screen
  let W = 0;
  let H = 0;
  let last = 0;
  let raf = 0;
  let visible = true;

  const landOf = (item) => Math.max(0, LANDS.findIndex((l) => l.key === item.category));
  const zoneOf = (item) => (item.progress === 'unreleased' ? 'ring' : item.category);

  // A title keeps its spot between visits: the spot comes from its id, not from its place in the list.
  function placeItems(items) {
    const next = new Map();
    const taken = {};
    const use = (zone, slot) => (taken[zone] ||= new Set()).add(slot);
    for (const item of items) {
      const old = places.get(item.id);
      if (old && old.zone === zoneOf(item)) { next.set(item.id, old); use(old.zone, old.slot); }
    }
    const fresh = items.filter((i) => !next.has(i.id)).sort((a, b) => (String(a.id) < String(b.id) ? -1 : 1));
    for (const item of fresh) {
      const zone = zoneOf(item);
      const list = zone === 'ring' ? null : world.slots[landOf(item)];
      const size = list ? SLOTS : RING_SLOTS;
      const total = list ? list.length : RING_SLOTS * 2;
      const start = hash(item.id) % size;
      let slot = start;
      const set = (taken[zone] ||= new Set());
      for (let i = 0; i < size && set.has(slot); i++) slot = (start + i) % size;
      while (set.has(slot) && slot < total) slot = Math.max(size, slot + 1);
      if (slot === total) slot = start; // completely full, so this one shares a spot
      use(zone, slot);
      const a = ((slot < size ? slot : slot + 0.5) / size) * TAU;
      next.set(item.id, { zone, slot, p: list ? null : [Math.cos(a) * 1.45, 0, Math.sin(a) * 1.45] });
    }
    places = next;
  }

  function resize(next) {
    sizes = next;
    world.shape(sizes);
    spots = world.slots.map((list, k) => list.map((p) => stretch(LANDS[k].center, p, sizes[k] / MAX_SIZE)));
  }

  function turnWithRing(p) {
    const cos = Math.cos(ringTurn), sin = Math.sin(ringTurn);
    return [p[0] * cos + p[2] * sin, p[1], -p[0] * sin + p[2] * cos];
  }
  const spotOf = (place) => (place.zone === 'ring' ? turnWithRing(place.p) : spots[LANDS.findIndex((l) => l.key === place.zone)][place.slot].map((v) => v * 1.03));

  const isLit = (item) => !data.lit || data.lit.has(item.id);

  // Where a title is, as [direction from the middle, distance], including on its way to a new place.
  function whereIs(item, now) {
    const p = spotOf(places.get(item.id));
    const far = length(p);
    const unit = p.map((v) => v / far);
    const move = moves.get(item.id);
    if (!move) return [unit, far];
    const u = Math.max(0, now - move.start) / 1100;
    if (u >= 1) { moves.delete(item.id); return [unit, far]; }
    const e = u * u * (3 - 2 * u);
    const start = length(move.from);
    return [stretch(move.from.map((v) => v / start), unit, e), start + (far - start) * e + 0.12 * Math.sin(Math.PI * e)];
  }

  function draw(now) {
    const cw = shot ? shot.width : canvas.clientWidth;
    const ch = shot ? shot.height : canvas.clientHeight;
    if (!visible || !cw || !ch || !sizes) return;
    W = cw;
    H = ch;
    const dpr = shot ? shot.scale : Math.min(2, window.devicePixelRatio || 1);
    if (!shot && (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr))) {
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
    }
    const still = reduced.matches || data.paused;
    const t = now / 1000;
    const dt = Math.min(0.05, t - (last || t));
    last = t;
    const tm = still ? 0 : t;
    const ease = still ? 1 : 1 - Math.pow(0.02, dt);
    if (sizes.some((size, k) => size !== goalSizes[k])) {
      resize(sizes.map((size, k) => (Math.abs(goalSizes[k] - size) < 0.001 ? goalSizes[k] : size + (goalSizes[k] - size) * ease)));
    }
    const picky = !!(data.query.trim() || data.status);

    // Camera: glide to the goal, or drift.
    if (goal) {
      cam.yaw += (goal.yaw - cam.yaw) * ease;
      cam.pitch += (goal.pitch - cam.pitch) * ease;
      if (goal.passing && Math.abs(goal.yaw - cam.yaw) < 0.02) goal = null;
    } else if (!drag && !still && !data.category && now > restUntil) {
      cam.yaw += dt * 0.09 * spin;
      cam.pitch += (0.3 - cam.pitch) * ease * 0.15;
    }
    const pickedLand = LANDS.findIndex((l) => l.key === data.category);
    shade.forEach((v, i) => { shade[i] += ((pickedLand < 0 || i === pickedLand ? 1 : 0.18) - v) * ease; });
    cam.names += ((data.query.trim() || data.selectedId != null ? 0 : 1) - cam.names) * ease;
    if (!still && !goal?.onRing) ringTurn += dt * 0.05; // holds still while looking at a title on it
    cam.dim += ((picky || data.selectedId != null ? 1 : 0) - cam.dim) * ease;
    cam.focus += ((goal && !goal.passing ? 1 : 0) - cam.focus) * ease;
    cam.lines += ((data.status === 'favorites' && !data.query.trim() ? 1 : 0) - cam.lines) * ease;
    cam.compact += ((data.compact ? 1 : 0) - cam.compact) * ease;
    cam.cinema += ((data.cinema ? 1 : 0) - cam.cinema) * ease;

    const phone = W < 760 && !shot;
    let R = (phone ? Math.min(W * 0.31, 150) * (1 - 0.5 * cam.compact) : Math.min(H * 0.37, W * 0.232)) * (1 + 0.12 * cam.focus);
    let cx = phone ? W / 2 : W * 0.645;
    let cy = phone ? 225 - 90 * cam.compact : H * 0.525;
    const middle = shot ? 1 : cam.cinema;
    R += ((shot ? Math.min(H * 0.36, W * 0.285) : Math.min(H * 0.4, W * 0.31)) - R) * middle;
    cx += (W / 2 - cx) * middle;
    cy += (H / 2 - cy) * middle;
    const unit = Math.max(0.75, R / 330);

    const cosY = Math.cos(cam.yaw), sinY = Math.sin(cam.yaw);
    const cosP = Math.cos(cam.pitch), sinP = Math.sin(cam.pitch);
    const roll = -0.3 * (1 - 0.4 * cam.focus);
    const cosR = Math.cos(roll), sinR = Math.sin(roll);
    const project = (p, h) => {
      const x = p[0] * cosY + p[2] * sinY;
      const z0 = -p[0] * sinY + p[2] * cosY;
      const y = p[1] * cosP - z0 * sinP;
      const z = p[1] * sinP + z0 * cosP;
      const k = h * R * (1 + 0.1 * z);
      return [cx + (x * cosR + y * sinR) * k, cy - (y * cosR - x * sinR) * k, z];
    };

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    if (!shot?.transparent) {
      ctx.fillStyle = BG;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#8FA3D6';
      for (const s of world.stars) {
        ctx.globalAlpha = 0.15 + 0.4 * s[2];
        const x = s[0] * W + cam.yaw * (4 + 14 * s[2]); // brighter stars are nearer, so they shift more
        ctx.fillRect(((x % W) + W) % W, s[1] * H, 1.3, 1.3);
      }
    }

    // A rare shooting star, never while someone is looking for something.
    if (!shootingAt) shootingAt = now + 45000 + Math.random() * 45000;
    if (now > shootingAt && !shot) {
      const u = (now - shootingAt) / 900;
      if (u > 1 || still || picky || data.selectedId != null) shootingAt = 0;
      else {
        const across = (shootingAt % 997) / 997;
        const x = W * (0.35 + 0.5 * across) + u * 260;
        const y = H * 0.08 + u * 90;
        ctx.strokeStyle = '#C9D4F2';
        ctx.lineWidth = 1.2;
        for (let i = 0; i < 5; i++) {
          ctx.globalAlpha = 0.55 * Math.sin(Math.PI * u) * (1 - i / 5);
          ctx.beginPath();
          ctx.moveTo(x - i * 16, y - i * 5.5);
          ctx.lineTo(x - (i + 1) * 16, y - (i + 1) * 5.5);
          ctx.stroke();
        }
      }
    }

    // Overlapping dots add up to light, which gives the glowing edge.
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 1;
    // A thin atmosphere, brighter toward the light in the upper left.
    const air = ctx.createRadialGradient(cx - R * 0.05, cy - R * 0.05, R * 0.9, cx - R * 0.05, cy - R * 0.05, R * 1.16);
    air.addColorStop(0, 'rgba(104, 112, 255, 0)');
    air.addColorStop(0.4, 'rgba(104, 112, 255, 0.08)');
    air.addColorStop(1, 'rgba(104, 112, 255, 0)');
    ctx.fillStyle = air;
    ctx.beginPath(); // only the band where it shows, because large gradients are slow to paint
    ctx.arc(cx - R * 0.05, cy - R * 0.05, R * 1.16, 0, TAU);
    ctx.arc(cx - R * 0.05, cy - R * 0.05, R * 0.9, 0, TAU, true);
    ctx.fill();
    const selected = data.items.find((i) => i.id === data.selectedId);
    const selectedLand = selected ? landOf(selected) : -1;
    const glow = (land) => shade[land] * (1 - (land === selectedLand || land === pickedLand ? 0.1 : 0.42) * cam.dim);

    for (let i = 0; i < n; i++) {
      const q = dots[i];
      if (q.land === HIDDEN) continue;
      const s = project(q.p, q.height + 0.012 * Math.sin(tm * 1.3 + q.phase));
      X[i] = s[0]; Y[i] = s[1]; Z[i] = s[2];
    }

    ctx.lineWidth = 0.6;
    for (let k = 0; k < LANDS.length; k++) {
      for (const front of [false, true]) {
        ctx.strokeStyle = LANDS[k].hues[0];
        ctx.globalAlpha = (front ? 0.24 : 0.06) * glow(k);
        ctx.beginPath();
        for (const [a, b] of world.links[k]) {
          if (Z[a] > 0 === front) { ctx.moveTo(X[a], Y[a]); ctx.lineTo(X[b], Y[b]); }
        }
        ctx.stroke();
      }
    }

    const alpha = [0.26, 0.7, 1]; // far side, edge, facing you
    for (const g of world.groups) {
      ctx.fillStyle = g.hue;
      for (let band = 0; band < 3; band++) {
        ctx.globalAlpha = alpha[band] * glow(g.land) * (g.land === OCEAN ? 0.75 : 1);
        for (const i of g.ids) {
          const z = Z[i];
          if ((z < 0 ? 0 : z < 0.45 ? 1 : 2) !== band) continue;
          const light = 1 - 0.4 * clamp((X[i] - cx + Y[i] - cy) / (R * 1.4), -0.2, 1); // smaller dots toward the lower right, away from the light
          const s = light * dots[i].size * unit * (band ? 1.95 : 1.3) * (0.82 + 0.18 * Math.sin(tm * 2.2 + dots[i].phase));
          ctx.fillRect(X[i] - s / 2, Y[i] - s / 2, s, s);
        }
      }
    }

    ctx.fillStyle = '#C9D4F2';
    for (const q of world.ring) {
      const s = project(turnWithRing(q), 1);
      const behind = s[2] < 0 && Math.hypot(s[0] - cx, s[1] - cy) < R;
      ctx.globalAlpha = (behind ? 0.05 : (0.2 + 0.5 * q[3]) * (0.8 + 0.25 * s[2])) * (1 - 0.35 * cam.focus);
      const size = unit * (0.8 + q[3]);
      ctx.fillRect(s[0], s[1], size, size);
    }

    // Little comets that hop between titles.
    for (const f of world.sparks) {
      const u = (f.offset + tm * f.speed) % 1;
      ctx.fillStyle = LANDS[f.land].hues[0];
      const [from, to] = [f.from, f.to].map(([land, slot]) => spots[land][slot]);
      for (let j = 0; j < 7; j++) {
        const v = u - j * 0.012;
        if (v < 0) continue;
        const p = from.map((a, i) => a + (to[i] - a) * v);
        const m = Math.hypot(...p) || 1;
        const s = project(p.map((a) => a / m), 1.03 + 0.2 * Math.sin(Math.PI * v));
        ctx.globalAlpha = (s[2] > 0 ? 0.9 : 0.15) * (1 - j / 7) * (1 - 0.55 * cam.dim) * shade[f.land];
        const size = unit * (2.6 - j * 0.25);
        ctx.fillRect(s[0] - size / 2, s[1] - size / 2, size, size);
      }
    }

    // Arcs between favorites, following the sphere. The parts behind the planet are faint.
    if (cam.lines > 0.02) {
      ctx.strokeStyle = '#DCE4FF';
      ctx.lineWidth = 1.2;
      for (const pair of constellation) {
        const [a, b] = pair.map((item) => spotOf(places.get(item.id)));
        const [ra, rb] = [length(a), length(b)];
        const from = a.map((v) => v / ra);
        const to = b.map((v) => v / rb);
        const steps = 1 + Math.ceil(angleTo(from, to) * 16);
        let before = null;
        for (let i = 0; i <= steps; i++) {
          const s = project(stretch(from, to, i / steps), ra + ((rb - ra) * i) / steps);
          if (before) {
            const hidden = s[2] < 0 && Math.hypot(s[0] - cx, s[1] - cy) < R;
            ctx.globalAlpha = (hidden ? 0.07 : 0.55) * cam.lines;
            ctx.beginPath();
            ctx.moveTo(before[0], before[1]);
            ctx.lineTo(s[0], s[1]);
            ctx.stroke();
          }
          before = s;
        }
      }
    }

    // Titles.
    ctx.globalCompositeOperation = 'source-over';
    hits = [];
    const tags = [];
    const candidates = []; // titles that full view could name
    const stars = []; // names to show in the constellation
    for (const item of data.items) {
      const place = places.get(item.id);
      if (!place) continue;
      let drop = 1;
      if (landing.has(item.id)) {
        drop = clamp((now - landing.get(item.id)) / 1300, 0, 1);
        if (drop === 1) landing.delete(item.id);
      }
      const [direction, far] = whereIs(item, still ? Infinity : now);
      const s = project(direction, far + 1.4 * Math.pow(1 - (still ? 1 : drop), 3));
      const onRing = place.zone === 'ring' && Math.hypot(s[0] - cx, s[1] - cy) > R;
      const front = s[2] > -0.05 || onRing;
      const lit = isLit(item);
      const hot = !shot && (item.id === data.selectedId || item.id === hoverId || item.id === data.hoveredId);
      const strong = hot || (picky && lit);
      const hue = LANDS[landOf(item)].hues[0];
      if (front) hits.push([item.id, s[0], s[1]]);
      if (data.status === 'favorites' && lit && !hot && (onRing || s[2] > 0.3)) stars.push([item.title, s[0], s[1], s[2]]);
      const r = unit * (hot ? 6 : picky && lit ? 5 : 3.7) * (item.favorite ? 2 : 1);
      const a = (front ? 1 : 0.16) * (lit || hot ? 1 : 0.3);
      if (item.favorite) {
        ctx.fillStyle = hue;
        ctx.globalAlpha = a * 0.22;
        for (const spread of [1.5, 2.1]) {
          ctx.beginPath();
          ctx.arc(s[0], s[1], r * spread, 0, TAU);
          ctx.fill();
        }
      }
      if (ripples.has(item.id)) {
        const u = Math.max(0, now - ripples.get(item.id)) / 700; // a frame can begin just before the click it shows
        if (u >= 1 || still) ripples.delete(item.id);
        else if (front) {
          const reach = unit * (10 + 46 * (1 - (1 - u) ** 3));
          const shine = ctx.createRadialGradient(s[0], s[1], 0, s[0], s[1], reach);
          shine.addColorStop(0, hue);
          shine.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = shine;
          ctx.strokeStyle = hue;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(s[0], s[1], reach, 0, TAU);
          ctx.globalAlpha = 0.45 * (1 - u);
          ctx.fill();
          ctx.globalAlpha = 1 - u;
          ctx.stroke();
        }
      }
      ctx.globalAlpha = a;
      ctx.beginPath();
      if (item.favorite) starPath(ctx, s[0], s[1], r);
      else ctx.arc(s[0], s[1], r, 0, TAU);
      if (item.progress === 'planned') {
        ctx.fillStyle = BG;
        ctx.fill();
        ctx.strokeStyle = strong ? '#fff' : hue;
        ctx.lineWidth = 1.8;
        ctx.stroke();
      } else {
        ctx.fillStyle = item.progress === 'finished' && !strong ? hue : '#fff';
        ctx.fill();
        if (item.progress !== 'in progress') { ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.stroke(); }
      }
      if (item.progress === 'in progress' && front) {
        const wave = still ? 0.4 : (t * 0.6 + (hash(item.id) % 100) / 100) % 1;
        ctx.globalAlpha = a * (1 - wave);
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(s[0], s[1], r + 13 * wave * unit, 0, TAU);
        ctx.stroke();
      }
      if (hot && (front || item.id === data.selectedId)) tags.push([item.title, s[0], s[1], r]);
      else if (front && data.cinema && !shot && s[2] > 0.5) candidates.push([item.title, s[0], s[1], r, s[2], item.id]);
    }

    // Full view names the title nearest to the viewer for four of every seven seconds.
    if (data.cinema && !shot && !still && !tags.length && candidates.length) {
      const round = Math.floor(now / 7000);
      if (showcase.round !== round) showcase = { round, id: candidates.reduce((a, b) => (b[4] > a[4] ? b : a))[5] };
      const named = candidates.find((one) => one[5] === showcase.id);
      if (named && now % 7000 < 4000) tags.push(named);
    }

    // Continent names, which are buttons. They fade out while searching or looking at one title.
    ctx.textBaseline = 'middle';
    nameBoxes = [];
    LANDS.forEach((l, i) => {
      const [x, y, z] = project(l.center, 1.08);
      const a = clamp((z - 0.35) * 3, 0, 1) * cam.names * (1 - middle);
      if (a < 0.02) return;
      const count = data.items.filter((item) => item.category === l.key).length;
      ctx.font = `500 ${phone ? 11 : 13}px Unbounded, 'Arial Black', sans-serif`;
      const nameWidth = ctx.measureText(l.key).width;
      ctx.font = `500 ${phone ? 12 : 13}px Figtree, Arial, sans-serif`;
      const countWidth = count ? ctx.measureText(count).width + 7 : 0;
      const w = nameWidth + countWidth + (phone ? 18 : 28);
      const h = phone ? 24 : 30;
      const on = i === pickedLand;
      const strong = on || l.key === hoverName;
      if (a > 0.4) nameBoxes.push([l.key, x, y, w, h]);
      // Quiet until pointed at or picked, so the land shows through.
      ctx.globalAlpha = a * (strong ? 1 : 0.62);
      ctx.fillStyle = on ? l.hues[0] : BG;
      ctx.fillRect(x - w / 2, y - h / 2, w, h);
      ctx.strokeStyle = l.key === hoverName ? '#fff' : l.hues[0];
      ctx.lineWidth = 1;
      ctx.strokeRect(x - w / 2, y - h / 2, w, h);
      ctx.globalAlpha = a;
      ctx.fillStyle = on ? BG : '#fff';
      ctx.textAlign = 'right';
      if (count) ctx.fillText(count, x + w / 2 - (phone ? 9 : 14), y + 1);
      ctx.textAlign = 'left';
      ctx.font = `500 ${phone ? 11 : 13}px Unbounded, 'Arial Black', sans-serif`;
      ctx.fillText(l.key, x - w / 2 + (phone ? 9 : 14), y + 1);
    });

    // Names in the constellation, nearest first, skipping any that would cover another.
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.font = '500 14px Figtree, Arial, sans-serif';
    ctx.fillStyle = '#F1F4FC';
    ctx.strokeStyle = BG; // a dark edge, so names stand out from the land
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    const taken = nameBoxes.map(([, x, y, w, h]) => [x - w / 2, y - h / 2, w, h]);
    for (const [title, x, y] of cam.lines > 0.02 && !phone ? stars.sort((a, b) => b[3] - a[3]).slice(0, 12) : []) {
      const box = [x + 16, y - 11, ctx.measureText(title).width, 22];
      const covers = ([bx, by, w, h]) => box[0] < bx + w && bx < box[0] + box[2] && box[1] < by + h && by < box[1] + box[3];
      if (box[0] + box[2] > W - 8 || taken.some(covers)) continue;
      taken.push(box);
      ctx.globalAlpha = 0.9 * cam.lines;
      ctx.strokeText(title, box[0], y + 1);
      ctx.fillText(title, box[0], y + 1);
    }

    // Label on the hovered or selected title.
    ctx.textAlign = 'left';
    ctx.font = '600 17px Figtree, Arial, sans-serif';
    for (const [fullTitle, x, y, r] of tags) {
      let title = fullTitle;
      while (ctx.measureText(title).width > Math.min(420, W - 40)) title = `${title.replace(/…$/, '').slice(0, -1).trimEnd()}…`;
      const w = ctx.measureText(title).width;
      const gap = Math.max(20, r + 14); // keeps the label off a favorite's bigger star
      const tx = x + gap + 4 + w > W - 16 ? Math.max(12, x - gap - w) : x + gap;
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, r + 6, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = '#F1F4FC';
      ctx.fillRect(tx - 8, y - 16, w + 16, 32);
      ctx.fillStyle = BG;
      ctx.fillText(title, tx, y + 1);
    }
    ctx.globalAlpha = 1;
  }

  function pointAt(e) {
    const r = canvas.getBoundingClientRect();
    return [((e.clientX - r.left) * W) / r.width, ((e.clientY - r.top) * H) / r.height];
  }
  function nameAt(e) {
    const [mx, my] = pointAt(e);
    const extra = e.pointerType === 'touch' ? 8 : 0;
    const box = nameBoxes.find(([, x, y, w, h]) => Math.abs(mx - x) <= w / 2 + extra && Math.abs(my - y) <= h / 2 + extra);
    return box ? box[0] : null;
  }
  function dotAt(e) {
    const [mx, my] = pointAt(e);
    let found = null;
    let min = e.pointerType === 'touch' ? 24 : 15;
    for (const [id, x, y] of hits) {
      const d = Math.hypot(x - mx, y - my);
      if (d < min) { min = d; found = id; }
    }
    return found;
  }
  // Titles about equally close to a finger, nearest first.
  function crowdAt(e) {
    const [mx, my] = pointAt(e);
    const near = hits.map(([id, x, y]) => [id, Math.hypot(x - mx, y - my)]).filter(([, d]) => d < 24).sort((a, b) => a[1] - b[1]);
    return near.filter(([, d]) => d < near[0][1] + 7).slice(0, 5).map(([id]) => id);
  }
  function onDown(e) {
    drag = { x: e.clientX, y: e.clientY, yaw: cam.yaw, pitch: cam.pitch, moved: false };
  }
  function onMove(e) {
    if (drag) {
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (Math.hypot(dx, dy) > 5) { drag.moved = true; goal = null; }
      if (drag.moved) {
        cam.yaw = drag.yaw + dx * 0.006;
        cam.pitch = clamp(drag.pitch + dy * 0.005, -1.2, 1.2);
      }
      return;
    }
    hoverName = e.target === canvas ? nameAt(e) : null;
    const id = e.target === canvas && !hoverName && e.pointerType !== 'touch' ? dotAt(e) : null;
    if (id !== hoverId) onHover(id);
    hoverId = id;
    canvas.style.cursor = hoverName || hoverId != null ? 'pointer' : 'grab';
  }
  function endDrag() {
    if (drag?.moved) {
      restUntil = performance.now() + REST_AFTER_DRAG;
      onDrag();
    }
    drag = null;
  }
  function onUp(e) {
    if (drag && !drag.moved) {
      const name = nameAt(e);
      const crowd = name || e.pointerType !== 'touch' ? [] : crowdAt(e);
      if (name) onCategory(name);
      else if (crowd.length > 1) onCrowd(crowd);
      else onSelect(dotAt(e));
    }
    endDrag();
  }

  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', endDrag);

  const loop = (now) => {
    raf = requestAnimationFrame(loop);
    if (!document.hidden) draw(now);
  };
  raf = requestAnimationFrame(loop);

  return {
    setData(next) {
      const before = data.items;
      data = { ...data, ...next };
      if (!next.items || next.items === before) return;
      const now = performance.now();
      const old = new Map(before.map((item) => [item.id, { item, place: places.get(item.id), from: spotOf(places.get(item.id)) }]));
      placeItems(next.items);
      for (const item of next.items) {
        const was = old.get(item.id);
        if (!was) continue;
        if (was.place.zone !== places.get(item.id).zone) moves.set(item.id, { from: was.from, start: now });
        if (item.progress === 'finished' && was.item.progress !== 'finished') ripples.set(item.id, now);
      }
      const favorites = next.items.filter((item) => item.favorite);
      constellation = connect(favorites.map((item) => {
        const place = places.get(item.id);
        return place.p ?? world.slots[landOf(item)][place.slot]; // where they rest, so the links don't change while things turn
      })).map((pair) => pair.map((i) => favorites[i]));
      goalSizes = LANDS.map((l) => sizeFor(next.items.filter((item) => zoneOf(item) === l.key).length)); // the ring's titles don't count
      if (!sizes) resize(goalSizes);
    },
    focus(id) {
      const land = LANDS.find((l) => l.key === data.category);
      const place = id != null ? places.get(id) : null;
      if (id != null ? !place : !land) { goal = null; return; }
      const p = place ? spotOf(place) : land.center;
      const onRing = place?.zone === 'ring';
      let yaw = Math.atan2(-p[0], p[2]);
      yaw += Math.round((cam.yaw - yaw) / TAU) * TAU; // shortest way round
      goal = {
        onRing,
        yaw: yaw + (onRing ? 0.35 : 0),
        pitch: onRing ? 0.34 : clamp(Math.atan2(p[1], Math.hypot(p[0], p[2])), -1.1, 1.1),
      };
    },
    showOff() {
      const yaw = 0.15; // between romance and shonen
      goal = { yaw: yaw + Math.round((cam.yaw - yaw) / TAU) * TAU, pitch: 0.3, passing: true };
    },
    picture({ width, height, scale, transparent }) {
      const out = document.createElement('canvas');
      out.width = width * scale;
      out.height = height * scale;
      const screen = { ctx, hits, nameBoxes };
      ctx = out.getContext('2d');
      shot = { width, height, scale, transparent };
      draw(last * 1000); // no time passes, so the planet on screen doesn't jump
      shot = null;
      ({ ctx, hits, nameBoxes } = screen);
      return out;
    },
    land(id) { landing.set(id, performance.now()); },
    setVisible(v) { visible = v; hoverId = null; hoverName = null; },
    destroy() {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', endDrag);
    },
  };
}
