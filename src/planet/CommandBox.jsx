import { useState } from 'react';
import { exampleCommands } from '../command.js';
import { describeChange } from '../list-logic.js';

const MOST_CHOICES = 5;

// Takes a change in plain words. `onCommand` makes the change and returns null, or returns what is unclear:
// { problem, choices }. Then the words stay to be fixed, and picking a choice makes that one change.
export default function CommandBox({ items, selected, onCommand, onChoose }) {
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false); // the help under the box
  const [unclear, setUnclear] = useState(null);
  const examples = exampleCommands(items, selected);
  const more = unclear ? unclear.choices.length - MOST_CHOICES : 0;

  function type(newText) {
    setText(newText);
    setUnclear(null);
    setOpen(true);
  }

  function finish() {
    setText('');
    setUnclear(null);
    setOpen(false);
  }

  function submit(event) {
    event.preventDefault();
    const answer = onCommand(text);
    setUnclear(answer);
    if (answer) setOpen(true);
    else finish();
  }

  function onKeyDown(event) {
    if (event.key !== 'Escape' || !open) return;
    event.preventDefault(); // so it doesn't also close the selected title
    setOpen(false);
    event.currentTarget.querySelector('input').focus();
  }

  return (
    <form
      className="command"
      onSubmit={submit}
      onKeyDown={onKeyDown}
      onFocus={(event) => event.target.matches('input') && !event.currentTarget.contains(event.relatedTarget) && setOpen(true)}
      onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && setOpen(false)}
    >
      <input
        className="command-input"
        aria-label="Quick update: type a change"
        placeholder={`quick update: ${examples[0]}`}
        autoComplete="off"
        enterKeyHint="send"
        value={text}
        onChange={(event) => type(event.target.value)}
        onClick={() => setOpen(true)} // it can be closed while still focused
      />
      <button type="submit" className="command-button" aria-label="Make this change" disabled={!text.trim()}>
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M8 14V2M3 7l5-5 5 5" />
        </svg>
      </button>

      {/* Pressing something in here must not take focus from the input, which would close this first. */}
      {open && (
        <div className="command-help" onMouseDown={(event) => event.preventDefault()}>
          <p role="status">
            {unclear ? unclear.problem : selected ? <>“this” means <b>{selected.title}</b></> : 'Name a title, or select one and call it “this”.'}
          </p>
          {unclear?.choices.slice(0, MOST_CHOICES).map((choice) => (
            <button
              key={choice.item.id + Object.values(choice.changes)}
              type="button"
              disabled={choice.same}
              onClick={() => {
                onChoose(choice);
                finish();
              }}
            >
              {choice.same ? `${choice.item.title} · already set` : describeChange(choice.item, choice.changes)}
            </button>
          ))}
          {more > 0 && <p>{more} more. Type more of the title to narrow it down.</p>}
          {!text && examples.map((example) => (
            <button key={example} type="button" onClick={() => type(example)}>{example}</button>
          ))}
        </div>
      )}
    </form>
  );
}
