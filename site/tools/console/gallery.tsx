/** All parts of the console on one desk, for who works on them: http://127.0.0.1:<port>/tools/console/gallery.html while the site is served by Vite. A film of drawn colour stands in for a picture. */
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { createRoot } from 'react-dom/client';
import '../../src/styles/colour.css';
import '../../src/styles/base.css';
import '../../src/console/console.css';
import { Badge, Signal } from '../../src/console/Badge.tsx';
import { Bank, Choice } from '../../src/console/Bank.tsx';
import { Chooser } from '../../src/console/Chooser.tsx';
import { Fader } from '../../src/console/Fader.tsx';
import { Key } from '../../src/console/Key.tsx';
import { Meter } from '../../src/console/Meter.tsx';
import { Field } from '../../src/console/Slot.tsx';
import { YesNo } from '../../src/console/YesNo.tsx';
import { Table } from '../../src/ui/table/Table.tsx';

const LIGHTS: Record<string, [string, string]> = { blue: ['#0a1c4a', '#5aa0ff'], orange: ['#3a1204', '#ff9a3c'], none: ['#000', '#000'] };
function Film({ of }: { of: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const pen = ref.current!.getContext('2d')!;
    const [a, b] = LIGHTS[of] ?? LIGHTS.none;
    const g = pen.createRadialGradient(240, 90, 10, 200, 100, 220);
    g.addColorStop(0, b); g.addColorStop(1, a);
    pen.fillStyle = g; pen.fillRect(0, 0, 480, 200);
  }, [of]);
  return <canvas ref={ref} data-lamp width={480} height={200} style={{ display: 'block', borderRadius: 4 }} />;
}
const VERDICTS = [{ is: 'loved', words: 'Loved', sign: 'heart', lamp: '--v-loved' }, { is: 'liked', words: 'Liked', sign: 'up', lamp: '--v-liked' }, { is: 'mixed', words: 'Mixed', sign: 'mix', lamp: '--v-mixed' }, { is: 'refused', words: 'No', sign: 'no', lamp: '--v-refused' }] as const;
const at = (d: number) => ({ '--d': d }) as CSSProperties;

function Gallery() {
  const q = new URLSearchParams(location.search);
  const [on, setOn] = useState(true);
  const [verdict, setVerdict] = useState<string>('liked');
  const [yes, setYes] = useState(true);
  const [time, setTime] = useState(38);
  const [pick, setPick] = useState<'a' | 'b' | 'c'>('a');
  const row: CSSProperties = { display: 'grid', gridAutoFlow: 'column', justifyContent: 'start', alignItems: 'center', gap: 12 };
  return (
    <><Table />
      <div style={{ display: 'grid', gap: 18, padding: 24, justifyItems: 'start' }}>
        <div id="states" style={row}>
          <Key id="up">Harbour</Key><Key id="under">Harbour</Key><span id="half" style={row}><Key style={at(.5)}>Harbour</Key></span><Key id="pressed">Harbour</Key>
          <Key on={on} onClick={() => setOn(!on)}>Harbour</Key><Key disabled>Harbour</Key><Key id="focus">Harbour</Key><Key busy>Harbour</Key>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'auto auto auto', gap: 12, alignItems: 'end' }}>
          <div style={{ display: 'grid', gap: 12 }}><Key sign="reply" aria-label="Reply" /><Key kind="main">Send</Key></div>
          <Film of={q.get('film') ?? 'blue'} />
          <div style={{ display: 'grid', gap: 12 }}><Key sign="heart" on aria-label="Heart" style={{ '--lamp': 'var(--v-loved)' } as CSSProperties} /><Key kind="danger" sign="no">Stop</Key></div>
        </div>
        <div style={row}><Choice label="Verdict" of={VERDICTS} chosen={verdict as 'liked'} onChoose={setVerdict} /><Key kind="main" sign="send">Send</Key><Bank><Key sign="folder" aria-label="Folder" /><Key sign="heart" aria-label="Heart" /><Key sign="full" aria-label="Large" /></Bank></div>
        <div style={{ ...row, gridTemplateColumns: '220px 180px auto auto' }}><Field placeholder="Find a boat" /><Field wrong defaultValue="gull" /><Chooser label="Tide" of={[{ is: 'a', words: 'High tide' }, { is: 'b', words: 'Low tide' }, { is: 'c', words: 'Slack water' }]} chosen={pick} onChoose={setPick} /><YesNo checked={yes} onChange={(e) => setYes(e.target.checked)}>Follow the tide</YesNo></div>
        <div style={{ ...row, gridTemplateColumns: '360px 90px 60px auto auto auto' }}><Fader label="Time" value={time} most={100} step={1} words={(v) => `${v}`} onMove={setTime} /><Fader label="Loudness" value={70} most={100} step={5} words={(v) => `${v}`} onMove={() => {}} /><Meter used={64} mark={78} label="64 %" /><Badge count={3} /><Signal /><Signal waits /></div>
      </div>
    </>
  );
}
createRoot(document.getElementById('root')!).render(<Gallery />);
