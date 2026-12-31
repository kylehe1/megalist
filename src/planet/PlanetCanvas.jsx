import { useEffect, useRef } from 'react';
import { createPlanet } from './planet-engine.js';

// Connects React to the planet engine. The engine draws and animates by itself,
// so nothing here changes from frame to frame.
// `data` is what planet.setData takes, and `on` holds the engine's callbacks.
// `planetRef` lets the constellation ask the planet where a title is.
// `landing` is a new { id } object each time a title should drop onto the planet.
export default function PlanetCanvas({ data, on, landing, example, visible, planetRef }) {
  const canvasRef = useRef(null);

  // The engine keeps the first functions it is given, so they read the latest ones from here.
  const latest = useRef(on);
  useEffect(() => {
    latest.current = on;
  });

  useEffect(() => {
    const planet = createPlanet(canvasRef.current, {
      onSelect: (id) => latest.current.select(id),
      onCategory: (name) => latest.current.category(name),
      onHover: (id) => latest.current.hover(id),
      onCrowd: (ids) => latest.current.crowd(ids),
    });
    planetRef.current = planet;
    return () => planet.destroy();
  }, []);

  // The order of these effects matters: the engine must know a title before it can focus or land it.
  useEffect(() => {
    planetRef.current.setVisible(visible);
  }, [visible]);

  useEffect(() => {
    planetRef.current.setData(data);
  }, Object.values(data));

  // A title's dot moves when its category changes or it goes on or off the ring,
  // so follow the selected title there too.
  const { items, selectedId, category, exploring } = data;
  const selected = items.find((item) => item.id === selectedId);
  const place = selected && (selected.progress === 'unreleased' ? 'ring' : selected.category);
  useEffect(() => {
    planetRef.current.focus(selectedId);
  }, [selectedId, place, category, exploring]);

  useEffect(() => {
    if (example) planetRef.current.showOff();
  }, [example]);

  useEffect(() => {
    if (landing) planetRef.current.land(landing.id);
  }, [landing]);

  return (
    <canvas
      ref={canvasRef}
      className="planet"
      hidden={!visible}
      role="img"
      aria-label="A turning planet made of colored dots. Each continent is a category and each bright dot is a title."
    />
  );
}
