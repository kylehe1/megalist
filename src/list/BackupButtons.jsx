import { useRef } from 'react';
import { listToText, textToList } from '../storage.js';

// The list lives in one browser, so these save a copy as a file and read it back.
export default function BackupButtons({ items, onRestore, onMessage }) {
  const fileRef = useRef(null);

  function download() {
    const now = new Date();
    const date = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
    const url = URL.createObjectURL(new Blob([listToText(items)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `mega-list-${date}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000); // give the browser time to start the download
  }

  async function restore(event) {
    const [file] = event.target.files;
    event.target.value = ''; // so picking the same file again still works
    if (!file) return;
    const restored = textToList(await file.text().catch(() => ''));
    if (restored) onRestore(restored);
    else onMessage('That file is not a mega list backup. Nothing changed.');
  }

  return (
    <div className="backup">
      <button type="button" onClick={download}>Download backup</button>
      <button type="button" onClick={() => fileRef.current.click()}>Restore backup</button>
      <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={restore} />
    </div>
  );
}
