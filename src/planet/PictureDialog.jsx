import { useEffect, useRef, useState } from 'react';
import Chip from '../ui/Chip.jsx';

// Drawn at width × height, then scaled up to the size of the file.
const SIZES = {
  desktop: { width: 1280, height: 720, scale: 2 },
  phone: { width: 390, height: 844, scale: 3 },
  square: { width: 720, height: 720, scale: 2 },
  story: { width: 540, height: 960, scale: 2 },
};

// Saves the planet as it looks right now as an image. Nothing is uploaded.
export default function PictureDialog({ takePicture, name, counts, address, onClose }) {
  const dialogRef = useRef(null);
  const [size, setSize] = useState('desktop');
  const [transparent, setTransparent] = useState(false);
  const [title, setTitle] = useState(name);
  const [showCounts, setShowCounts] = useState(false);
  const [showAddress, setShowAddress] = useState(false);
  const [url, setUrl] = useState('');

  useEffect(() => dialogRef.current.showModal(), []);

  useEffect(() => {
    let made = '';
    let stale = false;
    const { width, height, scale } = SIZES[size];
    const canvas = takePicture({ width, height, scale, transparent });
    const ctx = canvas.getContext('2d');
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.textAlign = 'center';
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    const small = [showCounts && counts, showAddress && address].filter(Boolean).join(' · ');
    const bottom = height - (size === 'story' || size === 'phone' ? 120 : 34); // phones cover the bottom edge
    ctx.fillStyle = '#F1F4FC';
    ctx.font = "500 22px Unbounded, 'Arial Black', sans-serif";
    ctx.fillText(title.trim(), width / 2, bottom - (small ? 26 : 0), width - 40);
    ctx.fillStyle = '#A9B4D0';
    ctx.font = '500 14px Figtree, Arial, sans-serif';
    ctx.fillText(small, width / 2, bottom, width - 40);
    canvas.toBlob((blob) => {
      if (stale || !blob) return;
      made = URL.createObjectURL(blob);
      setUrl(made);
    });
    return () => {
      stale = true;
      setUrl('');
      if (made) URL.revokeObjectURL(made);
    };
  }, [size, transparent, title, showCounts, showAddress]);

  return (
    <dialog ref={dialogRef} className="picture" aria-labelledby="picture-title" onClose={onClose}>
      <h2 id="picture-title">Save a picture</h2>
      <div className={transparent ? 'picture-preview transparent' : 'picture-preview'}>
        {url && <img src={url} alt="Preview of your planet" />}
      </div>
      <div className="chips" role="group" aria-label="Size">
        {Object.keys(SIZES).map((name) => <Chip key={name} on={size === name} onClick={() => setSize(name)}>{name}</Chip>)}
      </div>
      <label className="picture-name">
        Name on the picture, optional
        <input value={title} maxLength={40} autoComplete="off" onChange={(event) => setTitle(event.target.value)} />
      </label>
      <label><input type="checkbox" checked={showCounts} onChange={(event) => setShowCounts(event.target.checked)} /> Show counts</label>
      <label><input type="checkbox" checked={showAddress} onChange={(event) => setShowAddress(event.target.checked)} /> Show web address</label>
      <label><input type="checkbox" checked={transparent} onChange={(event) => setTransparent(event.target.checked)} /> See-through background</label>
      <div className="chips picture-actions">
        <a className="switch-button" href={url || undefined} aria-disabled={!url} download={`my-planet-${size}.png`}>Save picture</a>
        <button type="button" className="edit-button" onClick={() => dialogRef.current.close()}>Close</button>
      </div>
    </dialog>
  );
}
