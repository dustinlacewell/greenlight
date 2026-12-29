/** Choosing what a message points at: a shot or scene from the list, then one of its films at a moment. */
import { useEffect, useRef, useState } from 'react';
import type { Point } from '../../shared/director.ts';
import type { Media, Shot } from '../../shared/types.ts';
import { fileUrl } from '../api.ts';
import { useHere } from '../things/here.tsx';
import { base, length } from '../ui/format.ts';
import { Thumb } from '../ui/Thumb.tsx';

const TO_SEE = 24;
const seen = (shot: Shot): Media[] => shot.media.filter((m) => m.kind !== 'audio').toSorted((a, b) => b.mtime - a.mtime).slice(0, TO_SEE);

function OfShot({ shot, onPoint, onBack }: { shot: Shot; onPoint: (on: Point) => void; onBack: () => void }) {
  const files = seen(shot);
  const [file, setFile] = useState(files[0]);
  const [second, setSecond] = useState(0);
  return (
    <div className="point-shot">
      <button type="button" className="point-back" onClick={onBack}>All shots</button>
      <div className="point-screen">
        {!file ? <p>No picture or film of it yet.</p>
          : file.kind === 'video' ? <video key={file.path} src={fileUrl(file.path, file.mtime)} controls playsInline preload="metadata" onTimeUpdate={(e) => setSecond(e.currentTarget.currentTime)} onSeeking={(e) => setSecond(e.currentTarget.currentTime)} />
            : <Thumb media={file} width={1280} />}
      </div>
      {files.length > 1 && (
        <ul className="point-files" aria-label="Its films and pictures">
          {files.map((m) => <li key={m.path}><button type="button" aria-pressed={m === file} title={m.path} onClick={() => { setFile(m); setSecond(0); }}><Thumb media={m} width={160} /></button></li>)}
        </ul>
      )}
      <div className="point-foot">
        <button type="button" onClick={() => onPoint({ thing: shot.id })}>The whole shot</button>
        {file && <button type="button" onClick={() => onPoint({ thing: shot.id, file: file.path })}>This {file.kind === 'video' ? 'film' : 'picture'}</button>}
        {file?.kind === 'video' && <button type="button" className="yes" onClick={() => onPoint({ thing: shot.id, file: file.path, second: Math.round(second * 10) / 10 })}>This moment, {length(second)}</button>}
      </div>
    </div>
  );
}

export function PointAt({ onPoint, onClose }: { onPoint: (on: Point) => void; onClose: () => void }) {
  const { index } = useHere();
  const box = useRef<HTMLDialogElement>(null);
  const [find, setFind] = useState('');
  const [chosen, setChosen] = useState<Shot>();
  useEffect(() => { box.current?.showModal(); }, []);
  const wanted = find.trim().toLowerCase();
  const shots = index.shots.filter((s) => s.state !== 'dropped' && (!wanted || `${s.name} ${s.id}`.toLowerCase().includes(wanted)));
  return (
    <dialog ref={box} className={`point-at${chosen ? ' has-shot' : ''}`} aria-label="Point at a shot or a film" onClose={onClose} onClick={(e) => { if (e.target === box.current) box.current.close(); }}>
      <header><h2>Point at a shot or a film</h2><button type="button" onClick={() => box.current?.close()}>Close</button></header>
      <div className="point-list">
        <input type="search" value={find} placeholder="Find a shot" aria-label="Find a shot" onChange={(e) => setFind(e.target.value)} />
        <ul>
          {shots.map((s) => (
            <li key={s.id}><button type="button" aria-pressed={s.id === chosen?.id} onClick={() => setChosen(s)}>
              <Thumb media={seen(s)[0]} width={160} /><b>{s.name}</b><small>{index.sceneOf(s.id)?.name}</small>
            </button></li>
          ))}
          {!shots.length && <li className="point-none">{wanted ? 'No shot has that name.' : 'The film has no shots yet.'}</li>}
        </ul>
      </div>
      {chosen ? <OfShot key={chosen.id} shot={chosen} onPoint={onPoint} onBack={() => setChosen(undefined)} /> : <p className="point-none point-shot">Choose a shot.</p>}
    </dialog>
  );
}
