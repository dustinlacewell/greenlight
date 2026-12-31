/** What the tests of trouble share: programs in Python that say and wait by files, and one that has a file in hand. */
import { join } from 'node:path';
import { afterEach, expect } from 'vitest';
import { BEATS, type Going, TestLine, until } from './line.ts';

export const LONG = 90_000, WINDOWS = process.platform === 'win32';
export const HOLDER = 'cache/greenlight/queue/card/holder', LOG = 'cache/greenlight/queue/card/log.txt';
const lines: TestLine[] = [];
export const begin = (queue: object = {}): TestLine => { const line = new TestLine(queue); lines.push(line); return line; };
afterEach(async () => { await Promise.all(lines.splice(0).map((line) => line.end())); }, LONG);

/** `SAY(name)` writes a file, `WAIT(name)` waits for one. All that goes on goes on until `go` lies there. */
export const PY = `${BEATS}import json,ctypes,threading,_thread
from greenlight_card import *
from greenlight_card import _Ticket
def SAY(name,text="yes"):
    open(name+"~","w").write(str(text)); os.replace(name+"~",name)
def WAIT(name):
    while not os.path.exists(name): time.sleep(.01)
`;
export const says = (line: TestLine, name: string) => until(() => line.read(name), name);
const next = (line: TestLine) => line.python(`${PY}with line().turn("next","x"): SAY("next")`);
export const comes = async (line: TestLine) => { next(line); await says(line, 'next'); };
export const lives = (one: Going) => expect([one.program.exitCode, one.said().err.includes('Traceback')]).toEqual([null, false]);
/** Has a file in hand, as a scanner has it, until `free` lies there. `share`: what it lets others do: 1 read, 2 write, 4 delete. */
export async function hold(line: TestLine, path: string, share: number): Promise<void> {
  line.python(`${PY}
make=ctypes.windll.kernel32.CreateFileW; make.restype=ctypes.c_void_p
h=ctypes.c_void_p(-1).value
while h==ctypes.c_void_p(-1).value: h=make(${JSON.stringify(join(line.top, path))},0x80000000,${share},None,3,0,None)
SAY("held"); WAIT("free"); ctypes.windll.kernel32.CloseHandle(ctypes.c_void_p(h))`);
  await says(line, 'held');
}
/** Is on the card once, and then stands ready beside it. */
export const WARM = `${PY}HAND=hand(lambda: None)\nwith HAND: SAY("warm")\nWAIT("go")`;
