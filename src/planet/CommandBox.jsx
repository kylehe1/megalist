import { useState } from 'react';

// Takes a change in plain words. onCommand returns true if it worked; if not, the words stay to be fixed.
export default function CommandBox({ onCommand }) {
  const [text, setText] = useState('');

  function submit(event) {
    event.preventDefault();
    if (onCommand(text)) setText('');
  }

  return (
    <form className="command" onSubmit={submit}>
      <input
        className="command-input"
        aria-label="Tell me what to change"
        placeholder="or tell me: blue box is finished"
        autoComplete="off"
        enterKeyHint="send"
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <button type="submit" className="command-button" aria-label="Make this change" disabled={!text.trim()}>
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M8 14V2M3 7l5-5 5 5" />
        </svg>
      </button>
    </form>
  );
}
