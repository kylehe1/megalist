import { useEffect, useState } from 'react';

const SHOW_FOR = 6000;

// Give this a new key for each message, so the timer starts over.
export default function Toast({ message, onSee, onUndo, onHide }) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const paused = hovered || focused;

  useEffect(() => {
    if (paused) return;
    const timer = setTimeout(onHide, SHOW_FOR);
    return () => clearTimeout(timer);
    // onHide is left out on purpose: it is a new function on every render, which would restart the timer.
  }, [paused]);

  return (
    <div
      className="toast"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      <span className="toast-message">{message}</span>
      {onSee && <button type="button" className="toast-see" onClick={onSee}>See it on the planet</button>}
      {onUndo && <button type="button" className="toast-undo" onClick={onUndo}>Undo</button>}
    </div>
  );
}
