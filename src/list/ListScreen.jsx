import { useEffect, useRef, useState } from 'react';
import { cleanTitle, findByTitle, groupItems, searchTitles } from '../list-logic.js';
import { loadBackupCount, loadPrefs, saveBackupCount, savePrefs } from '../storage.js';
import Chip from '../ui/Chip.jsx';
import AddForm from './AddForm.jsx';
import AnimeTable from './AnimeTable.jsx';
import BackupButtons, { downloadBackup } from './BackupButtons.jsx';

const REMIND_EVERY = 25;

// `editTitle` fills the input when I come here from "Edit this title".
export default function ListScreen({ items, history, editTitle, justAddedId, onAdd, onUpdate, onRemove, onRestore, onMessage, inputRef }) {
  const [text, setText] = useState(editTitle);
  const [prefs, setPrefs] = useState(loadPrefs); // { groupBy, category, progress }

  const [backupCount, setBackupCount] = useState(loadBackupCount);
  const typing = cleanTitle(text) !== '';
  // Another title can contain the edited one (my hero academia: vigilantes), but only its own row should show.
  const editing = typing && text === editTitle;
  const shown = searchTitles(items, text).filter((item) => !editing || item.title === editTitle);

  // Reminds at 25 titles, and again after every 25 more since the last backup or "Not now".
  const remind = !typing && items.length >= backupCount + REMIND_EVERY;
  function stopReminding() {
    setBackupCount(items.length);
    saveBackupCount(items.length);
  }

  function download() {
    downloadBackup(items, history);
    stopReminding();
  }

  function changePrefs(changes) {
    const next = { ...prefs, ...changes };
    setPrefs(next);
    savePrefs(next);
  }

  // Changing a dropdown can move its row to another table, which drops keyboard focus.
  // Remember the row and the control, then put focus back once the row is in its new place.
  const focusAfterMove = useRef(null);
  function update(item, changes) {
    if (document.activeElement !== document.body) {
      focusAfterMove.current = `${changes.category ? 'category' : 'progress'}-${item.id}`;
    }
    onUpdate(item, changes);
  }
  useEffect(() => {
    if (focusAfterMove.current && document.activeElement === document.body) {
      document.getElementById(focusAfterMove.current)?.focus({ preventScroll: true });
    }
    focusAfterMove.current = null;
  }, [items]);

  return (
    <div className="list-screen">
      <AddForm
        text={text}
        onText={setText}
        duplicate={findByTitle(items, text)}
        picks={prefs}
        onPick={changePrefs}
        onAdd={onAdd}
        inputRef={inputRef}
      />

      <div className="toolbar">
        <p className="toolbar-count">
          {typing ? `${shown.length} matching` : `${items.length} anime`}
        </p>
        <div className="chips" role="group" aria-label="Group the list by">
          <span className="toolbar-label">Group by</span>
          {['progress', 'category'].map((groupBy) => (
            <Chip key={groupBy} on={prefs.groupBy === groupBy} onClick={() => changePrefs({ groupBy })}>
              {groupBy}
            </Chip>
          ))}
        </div>
      </div>

      <div className="table-area">
        {remind && (
          <p className="backup-reminder">
            You have {items.length} anime, saved only in this browser. A backup keeps them safe.
            <button type="button" onClick={download}>Download backup</button>
            <button type="button" onClick={stopReminding}>Not now</button>
          </p>
        )}
        {groupItems(shown, prefs.groupBy, justAddedId).map((group) => (
          <AnimeTable
            key={group.name}
            name={group.name}
            items={group.items}
            justAddedId={justAddedId}
            onUpdate={update}
            onRemove={onRemove}
          />
        ))}
        {typing && shown.length === 0 && (
          <p className="no-rows">Not on your list yet. Pick a category and press Enter to add it.</p>
        )}
        {!typing && items.length === 0 && (
          <p className="no-rows">Your list is empty. Type a title above and press Enter to add it.</p>
        )}
        <BackupButtons onDownload={download} onRestore={onRestore} onMessage={onMessage} />
      </div>
    </div>
  );
}
