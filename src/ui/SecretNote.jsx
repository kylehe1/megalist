import { useState } from 'react';
import { loadNote, saveNote } from '../storage.js';

// A hidden text box under the site's name. Nothing hints at it until something is written there.
export default function SecretNote() {
  const [note, setNote] = useState(loadNote);

  function change(event) {
    setNote(event.target.value);
    saveNote(event.target.value);
  }

  return (
    <input
      className="secret-note"
      aria-label="Note"
      placeholder=" " // lets the CSS tell when it is empty
      autoComplete="off"
      spellCheck={false}
      maxLength={60}
      tabIndex={note ? 0 : -1} // tabbing to an empty one would give it away
      value={note}
      onChange={change}
      onKeyDown={(event) => ['Enter', 'Escape'].includes(event.key) && event.target.blur()}
    />
  );
}
