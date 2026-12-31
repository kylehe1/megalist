import { useRef } from 'react';
import { listToText, textToHistory, textToList } from '../storage.js';

export function downloadBackup(items, history) {
  const now = new Date();
  const date = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
  const url = URL.createObjectURL(new Blob([listToText(items, history)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `mega-list-${date}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000); // give the browser time to start the download
}

// The list lives in one browser, so these save a copy as a file and read it back.
export default function BackupButtons({ onDownload, onRestore, onMessage }) {
  const fileRef = useRef(null);

  async function restore(event) {
    const [file] = event.target.files;
    event.target.value = ''; // so picking the same file again still works
    if (!file) return;
    const text = await file.text().catch(() => '');
    const restored = textToList(text);
    if (restored) onRestore(restored, textToHistory(text));
    else onMessage('That file is not a mega list backup. Nothing changed.');
  }

  return (
    <div className="backup">
      <button type="button" onClick={onDownload}>Download backup</button>
      <button type="button" onClick={() => fileRef.current.click()}>Restore backup</button>
      <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={restore} />
    </div>
  );
}
