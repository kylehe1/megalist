import { useEffect, useRef } from 'react';

// The buttons over the planet while everything else is hidden.
export default function FullView({ paused, onPause, onExit }) {
  const exitRef = useRef(null);

  useEffect(() => {
    exitRef.current.focus({ preventScroll: true });
    const onKeyDown = (event) => event.key === 'Escape' && onExit();
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="full-view">
      <button type="button" onClick={onPause}>{paused ? 'Play' : 'Pause'}</button>
      <button type="button" ref={exitRef} onClick={onExit}>Exit full view</button>
    </div>
  );
}
