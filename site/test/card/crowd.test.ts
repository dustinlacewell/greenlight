/**
 * Two programs in Node and two in Python take turn after turn, and again and again one of them is ended, in its turn or on the way there, while we read the folder
 * without a pause. Each tells us when it has its turn, and waits for our answer; and again before it lets go. So we know for certain whether two ever had it at once.
 */
import { type AddressInfo, createServer } from 'node:net';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterEach, expect, it } from 'vitest';
import { waiting } from '../../../card/line.ts';
import { type Going, pause, TestLine, until } from './line.ts';

/** It lasts at least so long, and until so many were ended in either way: on a busy computer that takes longer. */
const LASTS = 12_000, ENOUGH = 6, CARD = (name: string) => JSON.stringify(pathToFileURL(resolve(import.meta.dirname, '../../../card', name)).href);
const NODE = (line: TestLine, port: number) => `
import { connect } from 'node:net'; import { once } from 'node:events';
import { takeTurn, now } from ${CARD('line.ts')}; import { answers } from ${CARD('system.ts')};
const talk = connect(${port}, '127.0.0.1'), system = { us: [{ process: process.pid }], running: async (all) => all.map((p) => p.process).filter(answers), left: async () => [] };
const tell = async (word) => { talk.write(word + process.pid); await once(talk, 'data'); };
for (let i = 0; ; i++) {
  const turn = await takeTurn(${JSON.stringify(line.place)}, { who: 'node', what: 'x', class: ['quick', 'ordinary', 'behind'][i % 3], came: now() }, system, () => {});
  await tell('B'); await new Promise((d) => setTimeout(d, Math.random() * 8)); await tell('E');
  await turn.end('done');
}`;
const PY = (port: number) => `
import os,socket,random,time
from greenlight_card import line
talk=socket.create_connection(('127.0.0.1',${port}))
def tell(w): talk.sendall(f'{w}{os.getpid()}'.encode()); talk.recv(1)
card,i=line(),0
while True:
    with card.turn('python','x',behind=i%3==2,said=[5,None,None][i%3],say=lambda w: None):
        tell('B'); time.sleep(random.random()*.008); tell('E')
    i+=1
`;

let line: TestLine;
afterEach(() => line.end(), 90_000);

it('never two, and it goes on after each death', async () => {
  line = new TestLine();
  /** By their numbers: who has its turn; whom we have ended, so that nobody waits for their last word; and all turns. */
  let inside: number | undefined;
  const ended = new Set<number>(), turns: number[] = [], two: string[] = [];
  const judge = createServer((talk) => talk.on('error', () => {}).on('data', (words) => {
    const [what, who] = [String(words)[0], Number(String(words).slice(1))];
    if (what === 'B') {
      if (inside && !ended.has(inside)) two.push(`${who} beside ${inside}`);
      turns.push(inside = who);
    } else if (inside === who) inside = undefined;
    else if (!ended.has(who)) two.push(`${who} was not alone`);
    talk.write('.');
  }));
  await new Promise<void>((done) => judge.listen(0, '127.0.0.1', done));
  const { port } = judge.address() as AddressInfo;
  const kinds = [() => line.start(process.execPath, ['--input-type=module', '-e', NODE(line, port)]), () => line.python(PY(port))];
  const crowd: Going[] = [0, 1, 0, 1].map((kind) => kinds[kind]());
  const comesAgain = async (who?: number) => { const [before, at] = [turns.length, Date.now()]; await until(() => (who ? turns.slice(before).includes(who) : turns.length > before + 1), 'the next turn'); return Date.now() - at; };

  await until(() => crowd.every((one) => turns.includes(one.program.pid!)), 'all have had a turn');
  let [inTheirTurn, onTheWay, looks] = [0, 0, 0], isOver = false;
  const reads = (async () => { for (; !isOver; looks++) { waiting(line.place); await new Promise(setImmediate); } })();
  for (const end = Date.now() + LASTS; Date.now() < end || Math.min(inTheirTurn, onTheWay) < ENOUGH; await pause(Math.random() * 100)) {
    const at = inTheirTurn <= onTheWay ? crowd.findIndex((one) => one.program.pid === inside) : Math.floor(Math.random() * 4);
    if (at < 0 || !turns.includes(crowd[at].program.pid!)) continue; // it still loads
    const { program } = crowd[at];
    if (program.pid === inside) inTheirTurn++; else onTheWay++;
    ended.add(program.pid!);
    program.kill('SIGKILL');
    await comesAgain();
    crowd[at] = kinds[at % 2]();
  }
  for (const one of crowd) await comesAgain(one.program.pid); // nobody has been forgotten
  isOver = true;
  await reads;
  const odd = crowd.filter((one) => one.program.exitCode !== null).map((one) => one.said().err);
  for (const { program } of crowd) { ended.add(program.pid!); program.kill('SIGKILL'); }
  judge.close();
  if (process.env['TELL']) console.log({ turns: turns.length, inTheirTurn, onTheWay, looks });
  expect({ two, odd }).toEqual({ two: [], odd: [] });
  expect(Math.min(inTheirTurn, onTheWay)).toBeGreaterThanOrEqual(ENOUGH);
}, 180_000);

it('goes on when the turn changes hands as fast as it can: who connects in the moment of a leave does not keep the address', async () => {
  line = new TestLine();
  const fast = `from greenlight_card import line\nimport os,time\ncard=line()\nwhile not os.path.exists("go"):\n with card.turn("python","x",say=lambda w: None): time.sleep(.001)`;
  const crowd = [0, 1, 2, 3].map(() => line.python(fast));
  await until(() => line.rows.length > 500, 'five hundred turns');
  line.write('go', '');
  expect((await Promise.all(crowd.map((one) => one.ended))).map((e) => [e.code, e.err])).toEqual(crowd.map(() => [0, '']));
}, 180_000);
