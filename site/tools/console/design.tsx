/** The dock of the Director page beside the bar it follows, and what follows from it, drawn with its real parts and made-up data: http://127.0.0.1:<port>/tools/console/design.html while the site is served by Vite. */
import { createRoot } from 'react-dom/client';
import '../../src/styles/colour.css';
import '../../src/styles/base.css';
import '../../src/console/console.css';
import '../../src/styles/dock.css';
import '../../src/styles/key-rail.css';
import '../../src/styles/director.css';
import '../../src/styles/talk.css';
import './design.css';
import type { AtWorkNow } from '../../shared/at-work.ts';
import type { Models } from '../../shared/models.ts';
import { Key } from '../../src/console/Key.tsx';
import { Act } from '../../src/console/Act.tsx';
import { Badge } from '../../src/console/Badge.tsx';
import { PlaceLink } from '../../src/console/PlaceLink.tsx';
import { Icon, type IconName } from '../../src/deck/icons.tsx';
import { PairWords } from '../../src/talk/dock/PairKey.tsx';
import { WorkSign } from '../../src/talk/dock/WorkSign.tsx';
import { startTips } from '../../src/console/tip/tips.ts';
import { Dock } from '../../src/talk/dock/Dock.tsx';
import { Gauge } from '../../src/talk/dock/Gauge.tsx';
import { PairGrid } from '../../src/talk/dock/PairGrid.tsx';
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
const LONG = 'The wall is right now. Let the gulls come later, when the water is down, and let me hear the rope first.';
const Writing = ({ words }: { words?: string }) => (
  <div className="dt-well"><textarea aria-label="Write" placeholder="Write to the director" defaultValue={words} /><Key kind="main" className="dt-send" sign="send" signSize={21} title="Send" aria-label="Send" disabled={!words} />
    <div className="dt-put"><Act sign="shotOn" signSize={18} title="Point at a shot or a film" /><Act sign="picture" signSize={18} title="Put in a picture" /></div></div>
);
const Whole = ({ full, open }: { full?: boolean; open?: boolean }) => (
  <Dock pair={<Act className="dt-pair-key has-words" aria-expanded={open}><PairWords model="Tern" effort="High" /></Act>} gauges={gauges(true)}
    work={<Act className="dt-work-key" title="At work" aria-label="At work"><WorkSign count={full ? 4 : 0} works={!!full} /></Act>}
    away={!!full} onNewest={none} stops={!!full} stopping={false} onStop={none} writing={<Writing words={full ? LONG : undefined} />} />
);
const Grid = () => <div className="slab d-open dt-pairs"><PairGrid of={models} onChoose={none} /></div>;
/** the bar it follows, with its own rules (styles/director.css) */
const Before = ({ words }: { words?: string }) => (
  <div className="director-page d-before"><div className="writing"><div className="writing-line"><button className="point-open" aria-label="Point"><Icon name="shotOn" size={24} /></button>
    <div className="d-before-line"><textarea rows={1} aria-label="Write" placeholder="Write to the director" defaultValue={words} /><Icon name="picture" size={24} /></div><button className="yes" disabled={!words}>Send</button></div></div></div>
);
const Phone = ({ of }: { of: 'before' | 'rest' | 'use' }) => <iframe title={`A phone: ${of}`} src={`./design.html?phone=${of}`} width={390} height={{ before: 76, rest: 190, use: 452 }[of]} />;
const PLACES: [IconName, string][] = [['home', 'Home'], ['words', 'Director'], ['heart', 'Judge'], ['film', 'Film'], ['crew', 'Crew']];

function Design() {
  return (
    <div className="d-page">
      <nav className="d-rail place-links">{PLACES.map(([sign, name], i) => <PlaceLink key={name} to="/" sign={sign} name={name} at={i === 1} waits={i === 2 && <Badge count={3} />} />)}</nav>
      <h2>Before</h2><h2>Before, 390 wide</h2>
      <div className="d-old"><Before /></div><Phone of="before" />
      <h2>Now, at rest</h2><h2>At rest</h2>
      <Whole /><Phone of="rest" />
      <h2>In use, the choice of the model open</h2><h2>In use, the choice open</h2>
      <div className="d-use"><Grid /><Whole full open /></div><Phone of="use" />
      <div className="d-foot">
        <section><h2>Send, three times its size: ready, pressed, nothing to send</h2><div className="d-keys"><Key kind="main" sign="send" signSize={21} /><Key kind="main" sign="send" signSize={21} on dark /><Key kind="main" sign="send" signSize={21} disabled /></div></section>
        <section><h2>A bubble and the tip</h2><p className="dt-bubble">The rope is in. The gulls follow tonight.</p><div className="tip d-open"><p>The week</p><p>Used<b>43 %</b></p><p>Even pace<b>61 %</b></p><p>Resets<b>Friday 1:20 PM, in 2 d 17 h</b></p></div></section>
        <section><h2>At work</h2><div className="slab d-open d-work"><WorkPanel doing="Reads the notes on wet stone" works since={NOW - 17 * MIN} at={at} names={names} now={NOW} onStop={none} /></div></section>
      </div>
    </div>
  );
}
const phone = new URLSearchParams(location.search).get('phone');
startTips();
createRoot(document.getElementById('root')!).render(phone === 'before' ? <Before /> : phone ? <div className="d-phone">{phone === 'use' && <Grid />}<Whole full={phone === 'use'} open={phone === 'use'} /></div> : <Design />);
