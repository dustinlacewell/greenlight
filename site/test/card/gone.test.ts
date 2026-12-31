/** A program that has ended is not gone yet: it has lost its address and its exit code, but still has its memory, here and on the card. */
import { describe, expect, it } from 'vitest';
import { pause, type TestLine } from './line.ts';
import { begin, LONG, PY, says, WINDOWS } from './trouble.ts';

describe.runIf(WINDOWS)('the next one begins when it is gone', () => {
  /** 1 GB takes the system a tenth of a second to take back. */
  const LARGE = 'import time,os\nb=bytearray(1<<30)\nfor i in range(0,len(b),4096): b[i]=1\nopen("large~","w").write(str(os.getpid())); os.replace("large~","large")\ntime.sleep(600)';
  const STARTS = `import subprocess,sys,time,os\none=subprocess.Popen([sys.executable,"-c",${JSON.stringify(LARGE)}])\n`;
  const TURN = `from greenlight_card import line\nwith line().turn("first","x"): exec(${JSON.stringify(LARGE)})`;
  it.each([
    ['its own turn', (line: TestLine) => line.python(TURN), true],
    ['started by a job, whose keeper is ended', (line: TestLine) => line.job('first', `${STARTS}one.wait()`), true],
    ['ended by its job, which ends then, too', (line: TestLine) => line.job('first', `${STARTS}\nwhile not os.path.exists("go"): time.sleep(.01)\none.kill(); os._exit(0)`), false],
  ])('%s', async (_, start, isEnded) => {
    const line = begin();
    start(line);
    const large = await says(line, 'large');
    line.python(`${PY}h=ctypes.windll.kernel32.OpenProcess(0x100000,False,${large})
with line().turn("next","x",say=lambda w: SAY("waits")): SAY("gone",ctypes.windll.kernel32.WaitForSingleObject(h,0)==0)`);
    await says(line, 'waits');
    if (isEnded) process.kill(line.page.programs![0].process, 'SIGKILL');
    else { await pause(4000); line.write('go', ''); } // its keeper looks every second what the job has started
    expect(await says(line, 'gone')).toBe('True');
  }, LONG);
});
