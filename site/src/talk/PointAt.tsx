/** Choosing what a message points at: a shot or scene from the list, then one of its films at a moment. */
import { useEffect, useRef, useState } from 'react';
import type { Point } from '../../shared/director.ts';
import { PointFilm } from './PointFilm.tsx';
import { Key } from '../console/Key.tsx';
import { Field } from '../console/Slot.tsx';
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
    <div className="dt-point-shot">
      <Key className="dt-point-back" onClick={onBack}>All shots</Key>
      <div className="dt-point-screen">
        {!file ? <p>No picture or film of it yet.</p>
          : file.kind === 'video' ? <PointFilm key={file.path} src={fileUrl(file.path, file.mtime)} onSecond={setSecond} />
            : <Thumb media={file} width={1280} />}
      </div>
      {files.length > 1 && (
        <ul className="dt-point-files" aria-label="Its films and pictures">
          {files.map((m) => <li key={m.path}><button type="button" aria-pressed={m === file} title={m.path} onClick={() => { setFile(m); setSecond(0); }}><Thumb media={m} width={160} /></button></li>)}
        </ul>
      )}
      <div className="dt-point-foot">
        <Key onClick={() => onPoint({ thing: shot.id })}>The whole shot</Key>
        {file && <Key onClick={() => onPoint({ thing: shot.id, file: file.path })}>{file.kind === 'video' ? 'This film' : 'This picture'}</Key>}
        {file?.kind === 'video' && <Key kind="main" onClick={() => onPoint({ thing: shot.id, file: file.path, second: Math.round(second * 10) / 10 })}>{`This moment, ${length(second)}`}</Key>}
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
    <dialog ref={box} className={`dt-point-at${chosen ? ' has-shot' : ''}`} aria-label="Point at a shot or a film" onClose={onClose} onClick={(e) => { if (e.target === box.current) box.current.close(); }}>
      <header><h2>Point at a shot or a film</h2><Key sign="no" signSize={13} aria-label="Close" title="Close (Esc)" onClick={() => box.current?.close()} /></header>
      <div className="dt-point-list">
        <Field type="search" value={find} placeholder="Find a shot" aria-label="Find a shot" onChange={(e) => setFind(e.target.value)} />
        <ul>
          {shots.map((s) => (
            <li key={s.id}><button type="button" aria-pressed={s.id === chosen?.id} onClick={() => setChosen(s)}>
              <Thumb media={seen(s)[0]} width={160} /><b>{s.name}</b><small>{index.sceneOf(s.id)?.name}</small>
            </button></li>
          ))}
          {!shots.length && <li className="dt-point-none">{wanted ? 'No shot has that name.' : 'The film has no shots yet.'}</li>}
        </ul>
      </div>
      {chosen ? <OfShot key={chosen.id} shot={chosen} onPoint={onPoint} onBack={() => setChosen(undefined)} /> : <p className="dt-point-none dt-point-shot">Choose a shot.</p>}
    </dialog>
  );
}
