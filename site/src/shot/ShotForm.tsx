import { useState, type ReactNode } from 'react';

export interface ShotValues { name: string; seconds: number; line: string }
/** What has no length, as an element, starts without one, and is not asked for it. `under`: what stands beneath the name while it is typed. */
interface Props<V> { title: string; start: V; action: string; under?: (name: string) => ReactNode; onSave: (v: V) => unknown; onCancel: () => void }

export function ShotForm<V extends { name: string; line: string; seconds?: number }>({ title, start, action, under, onSave, onCancel }: Props<V>) {
  const [v, setV] = useState(start);
  return (
    <form className="shot-form" onSubmit={(e) => { e.preventDefault(); void onSave(v); }} onKeyDown={(e) => { if (e.key === 'Escape') onCancel(); }}>
      <h3>{title}</h3>
      <label><span>Name</span><input autoFocus required maxLength={80} value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} /></label>
      {under?.(v.name)}
      {v.seconds !== undefined && <label><span>Seconds</span>
        <input type="number" min={0} max={3600} value={v.seconds} onChange={(e) => setV({ ...v, seconds: +e.target.value })} />
      </label>}
      <label><span>One line</span><textarea rows={2} maxLength={400} value={v.line} onChange={(e) => setV({ ...v, line: e.target.value })} /></label>
      <footer><button type="button" onClick={onCancel}>Cancel</button><button className="primary">{action}</button></footer>
    </form>
  );
}
