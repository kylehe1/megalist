import { useEffect, useRef } from 'react';
import { CATEGORY_COLORS } from '../planet/planet-engine.js';

// The horizon above the editor, in the color of the category.
function draw(canvas, color) {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (!w) return; // the phone sheet is closed
  const scale = Math.max(2, window.devicePixelRatio);
  canvas.width = w * scale;
  canvas.height = h * scale;
  const g = canvas.getContext('2d');
  g.scale(scale, scale);

  // The same dots every time.
  let seed = 42;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;

  const r = w * 0.86;
  const cx = w * 0.62;
  const cy = h * 0.44 + r;
  const reach = r + h * 0.55;

  const glow = g.createRadialGradient(cx, cy, 0, cx, cy, reach);
  glow.addColorStop(0, '#10111f');
  glow.addColorStop((r - h * 0.4) / reach, '#141427');
  glow.addColorStop(r / reach, `${color}72`);
  glow.addColorStop(1, '#0a0b18');
  g.fillStyle = glow;
  g.fillRect(0, 0, w, h);

  g.fillStyle = '#dedbff';
  for (let i = 0; i < 340; i++) {
    g.globalAlpha = random() * 0.8;
    g.fillRect(random() * w, random() * h, random() * 1.6, 1);
  }

  for (let i = 0; i < 13000; i++) {
    const angle = (random() - 0.5) * 1.64;
    const depth = random() ** 2 * h * 0.8;
    const distance = r - depth + (random() - 0.5) * 4;
    const x = cx + Math.sin(angle) * distance;
    const y = cy - Math.cos(angle) * distance;
    g.globalAlpha = random() * 0.95 * Math.max(0, 1 - depth / (h * 0.64));
    g.fillStyle = random() < 0.23 ? '#f1eaff' : Math.sin(x / 43 + y / 27 + Math.sin(x / 24)) > -0.35 ? color : '#9891ff';
    g.fillRect(x, y, random() * 1.55, 0.95);
  }

  g.globalAlpha = 0.55;
  g.beginPath();
  g.ellipse(cx, h * 0.53, w * 0.75, h * 0.12, -0.17, 0, Math.PI * 2);
  g.strokeStyle = '#d8ceff';
  g.lineWidth = 0.65;
  g.stroke();

  const x = w * 0.7;
  const y = cy - Math.sqrt(r * r - (x - cx) ** 2);
  g.globalAlpha = 1;
  g.shadowColor = color;
  g.shadowBlur = 16;
  g.fillStyle = '#fff';
  g.beginPath();
  g.arc(x, y, 3, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.arc(x, y, 8, 0, Math.PI * 2);
  g.strokeStyle = '#fff9';
  g.stroke();

  const fade = g.createLinearGradient(0, h * 0.54, 0, h);
  fade.addColorStop(0, '#10111f00');
  fade.addColorStop(1, '#10111f');
  g.fillStyle = fade;
  g.fillRect(0, 0, w, h);
}

export default function Sky({ category }) {
  const ref = useRef(null);
  useEffect(() => {
    const redraw = () => draw(ref.current, CATEGORY_COLORS[category]);
    redraw();
    const observer = new ResizeObserver(redraw); // also when the phone sheet opens
    observer.observe(ref.current);
    window.addEventListener('resize', redraw); // moving to a sharper screen changes only the pixel ratio
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', redraw);
    };
  }, [category]);
  return <canvas ref={ref} className="sky" aria-hidden="true" />;
}
