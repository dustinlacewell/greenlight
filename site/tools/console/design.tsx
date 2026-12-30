/** The plan of the Director page, drawn with its real parts and made-up data: http://127.0.0.1:<port>/tools/console/design.html while the site is served by Vite. */
import type { CSSProperties, ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import '../../src/styles/colour.css';
import '../../src/styles/base.css';
import '../../src/console/console.css';
import '../../src/styles/dock.css';
import '../../src/styles/key-rail.css';
import './design.css';
import type { AtWorkNow } from '../../shared/at-work.ts';
import type { Models } from '../../shared/models.ts';
import { Key } from '../../src/console/Key.tsx';
import { Slot } from '../../src/console/Slot.tsx';
import { startTips } from '../../src/console/tip/tips.ts';
import { Dock } from '../../src/talk/dock/Dock.tsx';
import { Gauge } from '../../src/talk/dock/Gauge.tsx';
import { PairGrid } from '../../src/talk/dock/PairGrid.tsx';
import { NOTHING } from '../../src/talk/panel/work.ts';
import { WorkPanel } from '../../src/talk/panel/WorkPanel.tsx';
import { ofFive, ofWeek } from '../../src/allowance/gauges.ts';
import { ofTalk } from '../../src/talk/room/size.ts';

const NOW = Date.now();
const [MIN, H] = [60_000, 3600_000];
const none = () => undefined;
const five = { used: 71, resets: NOW + 1.35 * H };
const week = { used: 43, resets: NOW + 65 * H };
const size = { used: 76_000, window: 167_000, most: 1_000_000 };
const ALL = ['low', 'medium', 'high', 'xhigh', 'max'];
const models: Models = {
  models: [{ id: 'wren', name: 'Wren', efforts: [] }, { id: 'tern', name: 'Tern', efforts: ALL }, { id: 'heron', name: 'Heron', efforts: ALL }, { id: 'gull', name: 'Gull 3', efforts: ALL.slice(0, 3), older: true }],
  efforts: [['low', 'Low'], ['medium', 'Med'], ['high', 'High'], ['xhigh', 'Extra'], ['max', 'Max']].map(([id, name]) => ({ id, name })),
  now: { model: 'tern', effort: 'high' }, takes: 'after-turn', tooSmall: [],
};
const names = { matter: 'Matter', 'light-and-air': 'Light and air', sound: 'Sound', camera: 'Camera', motion: 'Motion' };
const at: AtWorkNow = {
  makers: [
    { id: 'a', what: 'Wet stone of the harbour wall at low tide', departments: ['matter', 'light-and-air', 'motion'], since: NOW - 42 * MIN },
    { id: 'b', what: 'The gulls come up over the wall in one swarm', departments: ['motion'], since: NOW - 17 * MIN },
    { id: 'c', what: 'Rope, water and wood for tilt-2', departments: ['sound'], since: NOW - 125 * MIN },
    { id: 'd', what: 'Looks for old pictures of the pier', departments: [], since: NOW - 3 * MIN },
  ],
  running: [
    { id: 'r', kind: 'card', what: 'Draws tilt-2 at full size', state: 'works', since: NOW - 6 * MIN, whose: 'a', whoseWords: 'Matter', output: false, stops: false },
    { id: 's', kind: 'command', what: 'Builds the wall from the scan', state: 'works', since: NOW - 9 * MIN, whose: 'director', whoseWords: 'Director', output: true, stops: true },
  ],
  planned: [{ id: 'p', title: 'Look at what came in overnight', words: '', when: { every: 'day', at: '09:00' }, whenWords: 'every day at 9:00 AM', next: new Date(NOW + 13 * H).setHours(9, 0, 0, 0), paused: false }],
};

const gauges = (known: boolean) => <><Gauge of={ofTalk(known ? size : undefined)} aria-haspopup="dialog" /><Gauge of={ofFive(known ? five : undefined, NOW)} /><Gauge of={ofWeek(known ? week : undefined, NOW)} /></>;
const Writing = ({ words, ready }: { words?: string; ready?: boolean }) => (
  <div className="dt-writing"><Slot><textarea aria-label="Write" placeholder="Write to the director" defaultValue={words} /></Slot>
    <div className="dt-put"><Key sign="shotOn" aria-label="Point" /><Key sign="picture" aria-label="Picture" /></div><Key kind="main" className="dt-send" disabled={!ready}>Send</Key></div>
);
const Whole = ({ full }: { full?: boolean }) => (
  <Dock pair={<Key className="dt-pair-key" disabled={!full}><b>{full ? 'Tern' : 'Model'}</b><small>{full ? 'High' : ''}</small></Key>} gauges={gauges(!!full)} work={<Key className="dt-work-key" lamp={full ? 'lit' : 'when-down'}>At work</Key>}
    away={!!full} onNewest={none} stops={!!full} stopping={false} onStop={none} writing={<Writing ready={full} words={full ? 'The wall is right now. Let the gulls come later, when the water is down, and let me hear the rope first.' : undefined} />} />
);
const Note = ({ n, name, size, empty }: { n: string; name: string; size: string; empty: string }) => <tr><th>{n}</th><td>{name}</td><td>{size}</td><td>{empty}</td></tr>;
const Card = ({ name, children, style }: { name: string; children: ReactNode; style?: CSSProperties }) => <section className="d-card" style={style}><h2>{name}</h2>{children}</section>;
const Pins = ({ at }: { at: [string, number, number][] }) => <>{at.map(([n, x, y]) => <i key={n} className="d-pin" style={{ left: x, top: y }}>{n}</i>)}</>;
const near = { '--d': .12 } as CSSProperties;

function Design() {
  return (
    <div className="d-page">
      <header><h1>The Director page: every place in it</h1><p>One rule: a control has one place and never leaves it. What has nothing to say stays there, dark. Only the talk moves.</p></header>
      <Card name="The page">
        <div className="d-map">
          <div className="d-rail"><span>Places</span><span>Settings, bell, help</span></div>
          <div className="d-talk"><span>The talk. It scrolls; nothing else does</span><div className="d-strip">Strip over the foot of the talk: a question of the director, trouble, what goes with the next message. It comes and goes and moves no control</div></div>
          <div className="d-dock">Dock, 900 wide, 150 high. Always the same</div>
        </div>
      </Card>
      <Card name="The dock, in use">
        <div className="d-plate"><Whole full /><Pins at={[['1', 19, -7], ['2', 192, -7], ['3', 320, -7], ['4', 448, -7], ['5', 700, -7], ['6', 738, -7], ['7', 829, -7], ['8', 3, 52], ['9', 894, 56], ['10', 890, 116]]} /></div>
        <h2>The same dock with nothing known and nobody at work</h2>
        <div className="d-plate"><Whole /></div>
      </Card>
      <Card name="Each place, its size on a desk, and what it is when it has nothing">
        <table><tbody>
          <Note n="1" name="Model and effort. A press opens the grid" size="148 x 28" empty="“Model”, dark" />
          <Note n="2" name="Chat: how full the talk is. A press opens the size and “Compact now”" size="106 x 28" empty="an empty groove" />
          <Note n="3" name="5 hours" size="106 x 28" empty="an empty groove" />
          <Note n="4" name="Week" size="106 x 28" empty="an empty groove" />
          <Note n="5" name="To the newest message" size="34 x 28" empty="dark: they are there" />
          <Note n="6" name="At work, with a lamp. A press opens the panel" size="86 x 28" empty="the lamp is out" />
          <Note n="7" name="Stop" size="54 x 28" empty="dark" />
          <Note n="8" name="What they write. Four lines are seen, more scroll inside" size="780 x 96" empty="“Write to the director”" />
          <Note n="9" name="Point at a shot; put in a picture" size="36 x 28 each" empty="always ready" />
          <Note n="10" name="Send" size="78 x 40" empty="dark" />
        </tbody></table>
      </Card>
      <div className="d-three">
        <Card name="1: the grid"><div className="slab d-open dt-pairs"><PairGrid of={models} onChoose={none} /></div>
          <h2>The one tip, for the whole site</h2><div className="tip d-open"><p>The week</p><p>Used<b>43 %</b></p><p>Even pace<b>61 %</b></p><p>Resets<b>Friday 1:20 PM, in 2 d 17 h</b></p></div>
          <p className="d-say">It comes at the pointer, at the keyboard and at a tap. The bars carry no number any more: all of it is here.</p></Card>
        <Card name="6: at work"><div className="slab d-open d-work"><WorkPanel doing="Reads the notes on wet stone" works since={NOW - 17 * MIN} at={at} names={names} now={NOW} onStop={none} /></div></Card>
        <Card name="6: with nothing in it"><div className="slab d-open d-work"><WorkPanel doing="Ready" works={false} at={NOTHING} names={names} now={NOW} onStop={none} /></div></Card>
      </div>
      <div className="d-two">
        <Card name="A phone, 390 wide"><iframe title="The dock on a phone" src="./design.html?phone" width={390} height={190} /><p className="d-say">Keys are 36 high here. The bars stand under them, and a tap shows the tip.</p></Card>
        <Card name="The keys, three times their size"><div className="d-keys"><Key>Up</Key><Key style={near} className="d-near">Finger on it</Key><Key on className="d-held">Stays down</Key><Key disabled>Dark</Key><Key kind="main" className="d-last">Send</Key></div>
          <p className="d-say">Corner 3, a gap of 1.3 round the key, a side of 2.9, and it sinks 3.7 into the gap.</p></Card>
      </div>
    </div>
  );
}
startTips();
createRoot(document.getElementById('root')!).render(location.search.includes('phone') ? <Whole full /> : <Design />);
