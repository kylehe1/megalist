import { useEffect, useRef, useState } from 'react';
import { PROGRESS, progressLabel } from '../constants.js';
import {
  addInstallment, changeInstallment, defaultLabel, installmentSummary, MAX_LABEL, moveInstallment, removeInstallment,
} from '../installments.js';
import Marker from '../ui/Marker.jsx';
import Icon from './Icon.jsx';

// The optional seasons and movies in the editor. Like the rest of it, nothing is saved until Save.
export default function Installments({ titleId, list = [], onChange }) {
  const [openId, setOpenId] = useState(null);
  const openRef = useRef(null);
  useEffect(() => {
    openRef.current?.scrollIntoView({ block: 'nearest' });
  }, [openId]);
  const change = (next) => onChange({ installments: next });

  function add(type) {
    const parentId = type === 'movie' ? list.findLast((entry) => entry.type === 'season')?.id : undefined;
    const next = addInstallment(titleId, list, { type, parentId });
    change(next);
    setOpenId(next.at(-1).id);
  }

  return (
    <div role="group" aria-labelledby="installments-label">
      <div className="editor-label installments-label">
        <span id="installments-label">Seasons &amp; movies</span>
        {list.length > 0 && <span>{installmentSummary(list)}</span>}
      </div>
      {list.map((entry, i) => {
        const { id, type, label, progress, parentId } = entry;
        const open = id === openId;
        const update = (changes) => change(changeInstallment(titleId, list, id, changes));
        const name = label.trim() || defaultLabel(list.filter((other) => other !== entry), type);
        return (
          <div key={id} ref={open ? openRef : null} className={open ? 'installment open' : 'installment'}>
            <button type="button" id={`installment-${id}`} className="installment-row" aria-expanded={open} onClick={() => setOpenId(open ? null : id)}>
              <Marker name={progress} />
              <span>{name}</span>
              <small>{progressLabel(progress)}</small>
              <Icon name="down" />
            </button>
            {open && (
              <div className="installment-fields">
                <input
                  aria-label="Name"
                  className="installment-name"
                  autoComplete="off"
                  maxLength={MAX_LABEL}
                  value={label}
                  onChange={(event) => update({ label: event.target.value })}
                  onBlur={() => name !== label && update({ label: name })}
                />
                <div className="editor-fields">
                  <label className="editor-field">
                    <span className="visually-hidden">Progress of {name}</span>
                    <select value={progress} onChange={(event) => update({ progress: event.target.value })}>
                      {PROGRESS.map((value) => <option key={value} value={value}>{progressLabel(value)}</option>)}
                    </select>
                    <Icon name="down" />
                  </label>
                  {type === 'movie' && (
                    <label className="editor-field">
                      <span className="visually-hidden">{name} comes after</span>
                      <select value={parentId ?? ''} onChange={(event) => update({ parentId: event.target.value || undefined })}>
                        <option value="">in the main path</option>
                        {list.filter((other) => other.type === 'season').map((season) => (
                          <option key={season.id} value={season.id}>after {season.label}</option>
                        ))}
                      </select>
                      <Icon name="down" />
                    </label>
                  )}
                </div>
                <div className="installment-actions">
                  <button type="button" disabled={i === 0} onClick={() => change(moveInstallment(titleId, list, id, -1))}>Move up</button>
                  <button type="button" disabled={i === list.length - 1} onClick={() => change(moveInstallment(titleId, list, id, 1))}>Move down</button>
                  <button
                    type="button"
                    onClick={() => {
                      document.getElementById('installments-add').focus(); // this button is about to disappear
                      change(removeInstallment(titleId, list, id));
                    }}
                  >
                    Remove
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })}
      <div className="installment-actions">
        <button type="button" id="installments-add" onClick={() => add('season')}><Icon name="plus" />Add season</button>
        <button type="button" onClick={() => add('movie')}><Icon name="plus" />Add movie</button>
      </div>
    </div>
  );
}
