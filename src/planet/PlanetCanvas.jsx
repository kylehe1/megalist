import { useEffect, useRef } from 'react';
import { createPlanet } from './planet-engine.js';

// Connects React to the planet engine. The engine draws and animates by itself,
// so nothing here changes from frame to frame.
// `landing` is a new { id } object each time a title should drop onto the planet.
export default function PlanetCanvas({ items, query, status, category, selectedId, compact, landing, example, visible, onSelect, onCategory, onDrag }) {
  const canvasRef = useRef(null);
  const planetRef = useRef(null);

  // The engine keeps the first function it is given, so it reads the latest one from here.
  const onSelectRef = useRef(onSelect);
  const onCategoryRef = useRef(onCategory);
  const onDragRef = useRef(onDrag);
  useEffect(() => {
    onSelectRef.current = onSelect;
    onCategoryRef.current = onCategory;
    onDragRef.current = onDrag;
  });

  useEffect(() => {
    const planet = createPlanet(canvasRef.current, {
      onSelect: (id) => onSelectRef.current(id),
      onCategory: (name) => onCategoryRef.current(name),
      onDrag: () => onDragRef.current(),
    });
    planetRef.current = planet;
    return () => planet.destroy();
  }, []);

  // The order of these effects matters: the engine must know a title before it can focus or land it.
  useEffect(() => {
    planetRef.current.setVisible(visible);
  }, [visible]);

  useEffect(() => {
    planetRef.current.setData({ items, query, status, category, selectedId, compact });
  }, [items, query, status, category, selectedId, compact]);

  // A title's dot moves when its category changes or it goes on or off the ring,
  // so follow the selected title there too.
  const selected = items.find((item) => item.id === selectedId);
  const place = selected && (selected.progress === 'unreleased' ? 'ring' : selected.category);
  useEffect(() => {
    planetRef.current.focus(selectedId);
  }, [selectedId, place, category]);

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
