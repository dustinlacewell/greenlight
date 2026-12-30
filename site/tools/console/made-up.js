/**
 * Runs before the page's own scripts (look.ts --with, still.ts): nothing is ever sent, and the talk with the director is
 * an invented one. `window.made` says how things stand; `window.tell()` tells the page after a change of it.
 */
(() => {
  const [MIN, H, NOW] = [60_000, 3_600_000, Date.now()];
  const made = window.made = Object.assign({ makers: 2, working: true, long: false, ...JSON.parse(sessionStorage.getItem('made') ?? '{}') });
  // What is saved meanwhile does not load this page anew.
  const Socket = window.WebSocket;
  window.WebSocket = class extends EventTarget { constructor(to, kind) { if (!String(kind).includes('vite')) return new Socket(to, kind); super(); this.readyState = 0; } send() {} close() {} };
  navigator.sendBeacon = () => true;

  const LONG = 'The wall of the old harbour at low tide with every gull that ever sat on it, seen from the boat, in one long take without a cut'.slice(0, 120);
  const JOBS = [['The harbour wall at low tide', ['picture'], 'Draws picture 14 of 24'], ['Gulls over the mole', ['sound', 'editing'], 'Listens to the third take'], ['Ropes that hold the boat', ['light'], 'Reads the notes on wet stone'], ['A lamp in the fog', [], 'Compares two pictures'], ['The tide comes in', ['editing'], 'Cuts tilt-2'], ['Names on the boats', ['story'], 'Writes the list']];
  const makers = () => JOBS.slice(0, made.makers).map(([what, departments, doing], i) => ({ id: `m${i}`, what: made.long ? LONG : what, job: `job-${i}`, departments: made.long ? [LONG.replaceAll(' ', '-'), 'sound'] : departments, since: NOW - (7 + i * 31) * MIN, doing }));
  const atWork = () => ({
    makers: makers(),
    running: made.makers ? [{ id: 'r0', kind: 'command', what: made.long ? LONG : 'Draws the wall, 24 pictures', state: 'works', since: NOW - 4 * MIN, whose: 'm0', whoseWords: JOBS[0][0], output: true, stops: true }, { id: 'r1', kind: 'card', what: made.long ? LONG.replaceAll(' ', '_') : 'tilt-2, first six seconds', state: 'waits', since: NOW, whose: 'gull', whoseWords: 'gull', output: false, stops: false }] : [],
    planned: made.makers ? [{ id: 'p0', title: made.long ? LONG : 'Look at the tide tables', words: 'Read the tables of tomorrow and say when the wall is dry.', when: { every: 'day', at: '09:00' }, whenWords: 'every day at 09:00', next: NOW + 9 * H, paused: false, last: { at: NOW - 15 * H, how: 'done' } }] : [],
  });
  const all = ['low', 'medium', 'high', 'top'];
  const models = () => ({
    models: [{ id: 'large', name: 'Large 3', efforts: all, is: 'large-3' }, { id: 'middle', name: 'Middle 3', efforts: all.slice(0, 3), is: 'middle-3' }, { id: 'small', name: 'Small 2', efforts: [], is: 'small-2' }],
    efforts: [['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['top', 'Top']].map(([id, name]) => ({ id, name })), now: { model: 'large', effort: 'medium' }, takes: 'now', tooSmall: [],
  });
  const at = (ago) => { const d = new Date(NOW - ago * MIN); const two = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`; };
  const TALK = [
    ['patron', 'The wall looks too clean. Can it carry more of the sea?', 64], ['director', 'Yes. The stone gets a dark band up to the line of the last tide, with weed in the joints. The gulls stay as they are.', 62],
    ['patron', 'Good. And the light a little later in the day.', 41], ['director', 'Then the sun stands lower, and the wall throws its shadow over the boats. I show you both, side by side.', 40],
    ['patron', 'The second one. It feels like the end of a long day.', 19], ['director', 'The second it is. Two makers draw it now: one the wall, one the gulls.', 17],
  ].map(([who, words, ago], i) => ({ id: `s${i}`, at: at(ago), who, words }));
  const WORDS = [['read', 'Reading notes/wet-stone.md'], ['command', 'Running: Draw the wall at low tide, 24 pictures'], ['look', 'Searching: tide'], ['write', 'Editing light/wall.json'], ['maker', 'Starting agent: Gulls over the mole'], ['message', 'Sending message: The gulls fly lower']];
  const LINES = Array.from({ length: 140 }, (_, i) => `picture ${i + 1} of 140, ${(0.7 + (i % 5) / 10).toFixed(1)} s`).join('\n');
  const PARTS = {
    write: { asked: 'Take out:\n"sun": 41,\n"haze": 0.2\n\nPut in:\n"sun": 18,\n"haze": 0.35,\n"weed": true', said: 'done' },
    command: { asked: 'cd harbour && draw wall --tide low --pictures 140 --light evening | tee wall-3.log', said: LINES },
    maker: { asked: 'Begin with `greenlight begin gulls harbour sound editing`. The gulls come in from the left.', said: 'Async agent launched.\nagentId: m1' },
    message: { asked: JSON.stringify({ to: 'm1', summary: 'The gulls fly lower', message: 'They cross the lamp, not the sky.' }, null, 1), said: 'queued' },
  };
  const wholeOf = (step) => ({ ...step, ...(step.wrong ? { asked: 'draw wall --tide none', said: 'Exit code 2\nno such tide: none' } : PARTS[step.kind] ?? { asked: step.words, said: 'weed, salt line, wet joints' }) });
  const steps = [['s1', 9], ['s3', 5], ['s5', 7]].flatMap(([after, n]) => Array.from({ length: n }, (_, i) => ({ id: `${after}-${i}`, after, at: at(16), began: NOW - (n - i) * 21_000, took: 900 + (i * 7919) % 48_000, kind: WORDS[i % 6][0], words: WORDS[i % 6][1], ...(i === 7 ? { wrong: true } : {}) })));
  const standing = () => ({
    state: made.working ? 'working' : 'resting', since: NOW - 17 * MIN, ...(made.working ? { doing: 'Reading notes/wet-stone.md' } : {}), asked: [],
    atWork: makers().map(({ id, what }) => ({ id, what, maker: true })), size: { used: 76_000, window: 117_000, chosen: 150_000, most: 1_000_000, model: 'large-3', effort: 'medium' },
  });

  const answer = (body) => Promise.resolve(new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } }));
  const DOORS = [
    ['/api/director/models', models], ['/api/director/at-work/output', () => ({ text: 'picture 12 of 24, 0.8 s\npicture 13 of 24, 0.9 s\n', cut: true })], ['/api/director/at-work', atWork],
    ['/api/director/steps/', (to) => ({ step: wholeOf(steps.find((s) => to.endsWith(`/${s.id}`)) ?? steps[1]) })],
    ['/api/allowance', () => ({ allowance: { used: 43, resets: NOW + 2.7 * 24 * H, five: { used: 71, resets: NOW + 2.4 * H } } })],
  ];
  const ask = window.fetch;
  window.fetch = (to, how) => {
    if (how?.method && how.method !== 'GET') return answer({});
    const door = DOORS.find(([path]) => String(to?.url ?? to).includes(path));
    return door ? answer(door[1](String(to?.url ?? to))) : ask(to, how);
  };
  const Line = window.EventSource;
  const heard = new Set();
  window.EventSource = Object.assign(function (to) {
    if (!String(to).includes('/api/director/')) return new Line(to);
    const own = { readyState: 1, close: () => heard.delete(own) };
    heard.add(own);
    setTimeout(() => { own.onopen?.(); own.onmessage?.({ data: JSON.stringify({ token: 'made-up', standing: standing(), said: TALK, whole: true, earlier: false, steps }) }); }, 30);
    return own;
  }, { CLOSED: 2, OPEN: 1, CONNECTING: 0 });
  window.tell = (change = {}) => { Object.assign(made, change); for (const one of heard) one.onmessage?.({ data: JSON.stringify({ standing: standing() }) }); };
})();
