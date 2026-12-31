"""The card's line for renderers in Python that take their turns themselves (card/README.md): one file, only the standard library, Python 3.10 or newer.

    HAND = hand(settle)            # settle(): waits until the card has done all we gave it. Called from another thread, too
    HAND.room(bytes)               # before each table on the card
    with HAND: launch(...)         # the card is ours, and nobody lets go of it while we stand in here
    HAND.touch()                   # after everything else that uses the card, like fetching a table
    HAND.trouble('launch: 700')    # an error of the driver: nobody starts warm any more until somebody has looked
    HAND.waited, HAND.mine()       # seconds in the line so far; seconds of this turn, 0 while the card isn't ours

    with line().turn('boat', 'frame 1 to 40') as turn:
        for frame in frames:
            draw(frame)
            turn.step_aside()      # lets others in if it is time, and comes back. turn.wanted() only asks

    share = Share()                # leaves queue.share of the card to the person at the screen
    with share.work(): draw()      # then the card rests for its part; or share.rest(settle) after each small launch"""
import asyncio, atexit, concurrent.futures, contextlib, ctypes, itertools, json, math, os, re, subprocess, sys, threading, time, uuid
from pathlib import Path

QUICK, PATIENCE = 30., 600.                # as in core/rules/line.ts
LOOK, SOON, A_SLEEPER = .5, .02, 20.       # as in card/line.ts, in seconds
GIVE_AFTER, LONGEST_TURN = 120., 121.      # seconds a turn, and that of a warm program, may last while others of its class wait
IDLE = 2.                                  # seconds without a launch, then a warm program is off the card if somebody waits
ROOM_PATIENCE = 180.                       # so long we wait for room; then we ask the driver itself, which says no without harm
NT = os.name == 'nt'
_count = itertools.count()

def to_stderr(words):
    print(words, file=sys.stderr, flush=True)

# ---- who comes next: the twin of core/rules/line.ts. A ticket: (class, came, key)
def class_of(said, behind=False):
    try:
        return 'behind' if behind else 'quick' if re.fullmatch('[0-9.eE+ -]+', str(said)) and 0 < float(said) <= QUICK else 'ordinary'
    except ValueError:
        return 'ordinary'

def rank(kind, waited):
    return 2 if kind == 'behind' else 0 if kind == 'quick' or abs(waited) >= PATIENCE else 1

def in_order(tickets, now):
    return sorted(tickets, key=lambda t: (rank(t[0], now - t[1]), t[1], t[2]))

def must_give(held, kind, waited, waiting, now, after=GIVE_AFTER):
    """A higher class waits, or our own does and our time is up. `waited`: how long we had when our turn began, for whoever waited long stood higher"""
    first = min((rank(kind, now - came) for kind, came, _ in waiting), default=3)
    return first < rank(kind, waited) or first <= rank(kind, 0) and held >= after

# ---- which programs run, as card/system.ts knows it
if NT:
    _k = ctypes.WinDLL('kernel32', use_last_error=True)
    _k.CreateFileW.restype = _k.OpenProcess.restype = ctypes.c_void_p

def _began(number):
    """When the system started this program; None: it has ended for good. Windows takes its exit code first and its memory last, and only then speaks its handle"""
    if not NT:
        return next((began for _, _, began in _rows(number)), None)
    h, t = ctypes.c_void_p(_k.OpenProcess(0x101000, False, number)), (ctypes.c_uint64 * 4)()       # SYNCHRONIZE, PROCESS_QUERY_LIMITED_INFORMATION
    runs = h and _k.WaitForSingleObject(h, 0) == 258 and _k.GetProcessTimes(h, *(ctypes.byref(t, 8 * i) for i in range(4)))      # WAIT_TIMEOUT
    if h:
        _k.CloseHandle(h)
    return str(t[0]) if runs else None

def _rows(only=None):
    """Elsewhere than on Windows: number, group and beginning of each"""
    if not sys.platform.startswith('linux'):
        said = subprocess.run(['ps', *(['-p', str(only)] if only else ['-ax']), '-o', 'pid=,pgid=,stat=,lstart='], capture_output=True, text=True, env={**os.environ, 'LC_ALL': 'C'}).stdout
        return [(int(n), int(group), ''.join(began).replace(':', '')) for n, group, state, *began in map(str.split, said.splitlines()) if state[0] != 'Z']
    out = []
    for n in [only] if only else [int(n) for n in os.listdir('/proc') if n.isdigit()]:
        with contextlib.suppress(OSError):
            rest = Path(f'/proc/{n}/stat').read_text(errors='replace').rpartition(')')[2].split()
            out += [] if rest[0] in 'ZXx' else [(n, int(rest[2]), rest[19])]
    return out

def _running(page):
    """What still runs of the one who had the address before us"""
    group, programs = page.get('group'), page.get('programs') or [dict(process=page['process'])] if 'process' in page else []
    here = [p['process'] for p in programs if (began := _began(p['process'])) and p.get('began', began) == began]
    return here + [n for n, g, _ in (_rows() if group and (group in here or not _began(group)) else []) if g == group and n not in here]

# ---- the address: what listens and what connects lives in one thread of ours, so that it answers while we draw
_loop = asyncio.ProactorEventLoop() if NT else asyncio.new_event_loop()
_thread = threading.Thread(target=_loop.run_forever, daemon=True)

def _do(work):
    if not _thread.is_alive():
        _thread.start()
    done = asyncio.run_coroutine_threadsafe(work, _loop)
    try:
        while not done.done():
            concurrent.futures.wait([done], LOOK)      # in pieces, so that Ctrl-C is heard
        return done.result()
    except BaseException:
        done.cancel()
        raise

class _Door(asyncio.Protocol):
    def __init__(self, answer, there):
        self.answer, self.there = answer, there
        there.add(self)      # already here: until connection_made() the pipe is open, and would keep the address if we let go now
        self.talk, self.is_shut = None, False
    def connection_made(self, talk):
        self.talk = talk
        talk.abort() if self.is_shut else talk.write(self.answer())
    def connection_lost(self, _):
        self.there.discard(self)
    def shut(self):
        self.is_shut = True
        if self.talk:
            self.talk.abort()

async def _listen(name, answer=bytes):
    """None: somebody else has it. Else what gives it back. Windows lets nobody have a pipe that somebody has already (FILE_FLAG_FIRST_PIPE_INSTANCE, set by asyncio)"""
    there, lock = set(), None
    try:
        if not NT and not name.startswith('\0'):       # a file that stays behind: the system's lock on another one goes before it
            lock = os.open(name + '.lock', os.O_RDWR | os.O_CREAT | os.O_NONBLOCK | os.O_EXLOCK)
        server = (await _loop.start_serving_pipe(lambda: _Door(answer, there), name))[0] if NT else await _loop.create_unix_server(lambda: _Door(answer, there), name)
    except OSError:
        return None

    async def leave():
        server.close()
        for door in list(there):
            door.shut()
        if lock:
            os.close(lock)
    return leave

class _Holder(asyncio.Protocol):
    """Who has the address now: tells who it is, and at once when it lets go or dies"""
    def __init__(self, name):
        self.name, self.talk, self.text, self.page, self.news = name, None, b'', None, asyncio.Event()
    def connection_made(self, talk):
        self.talk, self.text = talk, b''
    def data_received(self, part):
        self.text += part
        if self.text.endswith(b'\n'):
            self.page = json.loads(self.text)
            self.news.set()
    def connection_lost(self, _):
        self.talk = None
        self.news.set()
    async def rest(self):
        """Until something has changed, but not for long. False: nobody is there, so somebody will soon be"""
        self.news.clear()
        if not self.talk:
            try:
                await asyncio.wait_for((_loop.create_pipe_connection if NT else _loop.create_unix_connection)(lambda: self, self.name), LOOK)
            except asyncio.TimeoutError:      # somebody has it, but is busy
                return True
            except OSError:
                await asyncio.sleep(SOON)
                return False
        with contextlib.suppress(asyncio.TimeoutError):
            await asyncio.wait_for(self.news.wait(), LOOK)
        return bool(self.talk)
    async def ask(self):
        while await self.rest() and not self.page:
            pass
        self.close()
        return self.page or {}
    def close(self):
        if self.talk:
            self.talk.abort()

# ---- the tickets, as in card/line.ts
class _Ticket:
    def __init__(self, folder, kind, words):
        self.key = f'{kind}-{round(words["came"] * 1e6):017d}000-{os.getpid()}-{0 if NT else _began(os.getpid())}-{next(_count)}.json'
        self.path = folder / self.key
        self.file = os.open(self.path, os.O_CREAT | os.O_EXCL | os.O_RDWR | getattr(os, 'O_TEMPORARY', 0))      # Windows deletes it when we end
        os.write(self.file, json.dumps({**{name: words[name] for name in ('who', 'what', 'came')}, 'class': kind, 'process': os.getpid()}).encode())
    def close(self):
        os.close(self.file)
        if not NT:
            self.path.unlink(missing_ok=True)

def _living(folder, inside=False):
    return [(m[1], int(m[2]) / 1e9, m[0]) for m in map(re.compile(r'(\w+)-(\d+)-(\d+)-(\w+)-\d+\.json').fullmatch, os.listdir(folder)) if m and (m[1] == 'inside') == inside and _lives(folder / m[0], int(m[3]), m[4])]

def _lives(path, number, began):
    if NT:
        h = ctypes.c_void_p(_k.CreateFileW(str(path), 0x80010000, 0, None, 3, 0x4000000, None))      # GENERIC_READ and DELETE, alone, FILE_FLAG_DELETE_ON_CLOSE: only if nobody has it open
        is_open = h.value == ctypes.c_void_p(-1).value
        return ctypes.get_last_error() != 2 if is_open else not _k.CloseHandle(h)
    return _began(number) == began or path.unlink(missing_ok=True)

async def _in_the_line(folder, kind, words, take, rest):
    """Until take() gives something. Only the first in the line tries, unless it sleeps. rest(): until something may have changed; False: nobody has it"""
    ticket, held_at = _Ticket(folder, kind, words), time.monotonic()
    try:
        while True:
            keys = [key for _, _, key in in_order(_living(folder), time.time())]
            before = keys.index(ticket.key) if ticket.key in keys else 0
            if (not before or time.monotonic() - held_at > A_SLEEPER) and (got := await take()):
                return ticket.key, got
            if await rest(before):
                held_at = time.monotonic()
    finally:
        ticket.close()

def _differs(say):
    last = []
    def tell(words):
        if last != [words]:
            last[:] = [words]
            say(words)
    return tell

# ---- the line
def line(name='card'):
    """The line of the production we stand in"""
    place = json.loads(os.environ.get('GREENLIGHT_LINE') or '{}')
    if place.get('name') != name:
        place = json.loads(subprocess.run(['node', str(Path(__file__).resolve().parent.parent / 'place.ts'), name], stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, check=True, creationflags=0x08000000 if NT else 0).stdout)
    return Line(place)

class Line:
    def __init__(self, place):
        self.place, self.address, self.folder, self.tickets = place, place['address'], Path(place['folder']), Path(place['folder'], 'tickets')

    def turn(self, who, what, behind=False, say=to_stderr, said=None, came=None, patience=None):
        """behind: gives way to everybody. said: the seconds its maker says it takes. came: since when it counts as waiting. patience: a TimeoutError after so many seconds"""
        return Turn(self, dict(who=who, what=what), class_of(said, behind), say, came, patience)

    @contextlib.contextmanager
    def seat(self, who, what='', say=to_stderr, said=None):
        """At most so many programs are loaded at once (queue.seats). Who sits already, or is inside a turn, needs none"""
        if os.environ.get('GREENLIGHT_SEAT') == str(self.folder) or os.environ.get('GREENLIGHT_HOLDS'):
            yield
            return
        kind, count, tell = class_of(said), self.place['seats'], _differs(say)
        async def take():
            for k in range(count if kind == 'quick' else max(1, count - 1)):      # the last one is kept for quick turns
                if leave := await _listen(f'{self.address}-seat-{k}'):
                    return leave
        async def rest(_):
            tell(f'waiting for one of {count} seats')
            await asyncio.sleep(LOOK)
            return True
        _, leave = _do(_in_the_line(self.folder / 'seats', kind, dict(who=who, what=what, came=time.time()), take, rest))
        os.environ['GREENLIGHT_SEAT'] = str(self.folder)
        try:
            yield
        finally:
            del os.environ['GREENLIGHT_SEAT']
            _do(leave())

    def write(self, page):
        """`holder`, for the next one and for the site: in one step, over what stands there"""
        file = os.open(self.folder / 'holder', os.O_RDWR | os.O_CREAT | getattr(os, 'O_BINARY', 0))
        os.write(file, json.dumps(page).encode().ljust(os.fstat(file).st_size))
        os.close(file)

    def note(self, page, end, held):
        row = dict(who=page['who'], what=page['what'], began=round(page['since']), waited=round(max(0, page['since'] - page['came']), 1), held=round(max(0, held), 1), end=end)
        with open(self.folder / 'log.txt', 'ab') as f:
            f.write(json.dumps(row, ensure_ascii=False).encode() + b'\n')

class Turn:
    def __init__(self, line_, words, kind, say, came, patience):
        self.line, self.words, self.kind, self.tell, self.came, self.patience = line_, words, kind, _differs(say), came, patience
        self.leave = self.inside = None           # what gives the address back; the ticket of one who works in somebody else's turn
        self.end, self.last = 'done', None        # last: when we truly worked for the last time, if that is not now

    def __enter__(self):
        self.begin()
        return self
    def __exit__(self, kind=None, error=None, trace=None):
        if kind and not (kind is SystemExit and not error.code):
            self.end = 'failed'
        self.finish()

    def wanted(self, after=GIVE_AFTER):
        """Is it time to save and let somebody else in? Looks at most every half second"""
        if time.monotonic() - self.looked < LOOK:
            return False
        self.looked = time.monotonic()
        if self.inside and _do(_Holder(self.line.address).ask()).get('ticket') != self.outer:      # the turn of the program that started us is over
            self.finish()
            self.begin()
        return not self.inside and must_give(time.time() - self.page['since'], self.kind, self.page['since'] - self.page['came'], self.waiting(), time.time(), after)
    def step_aside(self, after=GIVE_AFTER):
        """Between two pictures: lets others in if it is time, and comes back. True: we were away"""
        if not self.wanted(after):
            return False
        self.finish()
        self.begin()
        return True
    def waiting(self):
        return _living(self.line.tickets)

    def begin(self):
        came, self.came = self.came or time.time(), None
        self.page = {**self.words, 'class': self.kind, 'came': came, 'ticket': '', 'since': time.time(), 'process': os.getpid(), 'programs': [dict(process=os.getpid(), began=_began(os.getpid()))]}
        folder, _, self.outer = os.environ.get('GREENLIGHT_HOLDS', '').rpartition('|')
        if folder == str(self.line.folder):
            self.inside = _Ticket(self.line.tickets, 'inside', self.page)      # before the question: who takes the address after the answer sees it
            if _do(_Holder(self.line.address).ask()).get('ticket') != self.outer:
                self.finish()
        if not self.inside:
            _do(self._take())
            os.environ['GREENLIGHT_HOLDS'] = f'{self.line.folder}|{self.page["ticket"]}'
        self.looked = time.monotonic()

    async def _take(self):
        page, other, end = self.page, _Holder(self.line.address), time.monotonic() + (math.inf if self.patience is None else self.patience)
        async def rest(before):
            if time.monotonic() > end:
                raise TimeoutError(f'It was not our turn within {self.patience:g} seconds.')
            if before or other.page:
                self.tell(f'waiting, {before} before us in the line' if before else f'waiting for {other.page["who"]}: {other.page["what"]}')
            return await other.rest()
        try:
            page['ticket'], self.leave = await _in_the_line(self.line.tickets, self.kind, page, lambda: _listen(self.line.address, lambda: json.dumps(page).encode() + b'\n'), rest)
        finally:
            other.close()
        await self._until_the_last_is_gone()
        page['since'] = time.time()
        self.line.write(page)

    async def _until_the_last_is_gone(self):
        """We have the address, but who had it before may have died, and what it had started may still draw. And so may who works inside a turn that has ended"""
        holder = self.line.folder / 'holder'
        last = json.loads(holder.exists() and holder.read_text('utf8').strip() or '{}')
        while left := _running(last):
            self.tell(f'waiting: the turn of {last["who"]} is over, but not all that it started has ended (process {", ".join(map(str, left))})')
            await asyncio.sleep(SOON)
        if last.get('since'):
            self.line.note(last, 'died', 0)
        while _living(self.line.tickets, inside=True):
            self.tell(f'waiting: a program still works inside the turn of {last.get("who", "the one before us")}')
            await asyncio.sleep(LOOK)

    def finish(self):
        inside, leave, self.inside, self.leave = self.inside, self.leave, None, None
        if inside:
            inside.close()
        elif leave:
            os.environ.pop('GREENLIGHT_HOLDS', None)
            self.line.write({})
            self.line.note(self.page, self.end, (self.last or time.time()) - self.page['since'])
            _do(leave())

# ---- a program that loads beside the line, and takes the card only for its launches
def hand(settle, environment=os.environ):
    """The hand of this program, as `greenlight card run --own-turns` started it. In somebody's ordinary turn it simply works in that turn"""
    card, get = line(), lambda name: environment.get(f'GREENLIGHT_{name}')
    words, came = dict(who=get('WHO') or 'somebody', what=get('WHAT') or os.path.basename(os.getcwd())), [float(get('CAME') or 0) or None]      # only the first turn counts from the start of the program
    return Hand(lambda: Turn(card, words, get('CLASS') or 'ordinary', to_stderr, came.pop() if came else None, None), settle, card, card_has if get('WHO') else None)

class Hand:
    def __init__(self, new_turn, settle, card, free=None):
        """free(): bytes that the card has left; without it nobody asks"""
        self.new_turn, self.settle, self.card, self.free = new_turn, settle, card, free
        self.turn, self.alone, self.closed = None, threading.RLock(), False
        self.used = self.began = self.waited = 0.
        atexit.register(self.close)
        threading.Thread(target=self._let_go_when_idle, daemon=True).start()

    def __enter__(self):
        self.alone.acquire()
        try:
            self.before()
        except BaseException:
            self.alone.release()
            raise
        return self
    def __exit__(self, *_):
        self.used = time.time()
        self.alone.release()

    def before(self):
        """After this the card is ours"""
        with self.alone:
            if self.turn and self.turn.wanted(LONGEST_TURN):
                self._drop()
            if not self.turn:
                start, turn = time.time(), self.new_turn()
                turn.begin()
                self.turn, self.began = turn, time.time()
                self.waited += self.began - start
            self.used = time.time()
    def touch(self):
        self.used = time.time()
    def mine(self):
        return time.time() - self.began if self.turn else 0.

    def room(self, more):
        """The driver knows how much is free. Too little: we let go of the card and wait, so that we hold nobody up"""
        end = time.time() + ROOM_PATIENCE
        while self.free and self.free() < more and time.time() < end:
            with self.alone:
                self._drop()
            time.sleep(.3)
    def trouble(self, words):
        """The first one stays: what comes after it is often only its echo"""
        with contextlib.suppress(FileExistsError), open(self.card.folder / 'warm-start-stopped.txt', 'x', encoding='utf8') as f:
            f.write(words + '\n')

    def close(self):
        self.closed = True
        with self.alone:
            self._drop()
    def _drop(self):
        """If settle() fails, the card stays ours until the program ends: we can't know what still runs on it"""
        if self.turn:
            self.settle()
            turn, self.turn = self.turn, None
            turn.last = self.used
            turn.finish()
    def _let_go_when_idle(self):
        while not self.closed:
            time.sleep(LOOK)
            if self.turn and time.time() - self.used >= IDLE and self.alone.acquire(blocking=False):
                try:
                    if self.turn and not self.turn.inside and time.time() - self.used >= IDLE and self.turn.waiting():
                        self._drop()
                finally:
                    self.alone.release()

# ---- what the driver of an NVIDIA card knows (docs.nvidia.com/deploy/nvml-api)
_driver = []

def _ask_the_driver(name, *given):
    if not _driver:
        nvml, card = ctypes.CDLL('nvml.dll' if NT else 'libnvidia-ml.so.1'), ctypes.c_void_p()
        if nvml.nvmlInit_v2() or nvml.nvmlDeviceGetHandleByIndex_v2(0, ctypes.byref(card)):
            raise OSError('the driver does not answer')
        _driver[:] = nvml, card
    if getattr(_driver[0], name)(_driver[1], *given):
        raise OSError('the driver does not say')

def card_has():
    memory = (ctypes.c_ulonglong * 3)()      # in all, free, used
    try:
        _ask_the_driver('nvmlDeviceGetMemoryInfo', memory)
    except (OSError, AttributeError):
        return math.inf
    return memory[1]

def _heat():
    degrees = ctypes.c_uint()
    _ask_the_driver('nvmlDeviceGetTemperature', 0, ctypes.byref(degrees))
    return degrees.value

# ---- the rest for the person at the screen
def _untouched():
    """Seconds since the last touch of mouse or keyboard. Never what was touched"""
    info = (ctypes.c_uint * 2)(8)
    if not ctypes.windll.user32.GetLastInputInfo(info):
        raise OSError('Windows does not say')
    since = (ctypes.windll.kernel32.GetTickCount() - info[1]) & 0xffffffff
    return 0. if since > 0xf0000000 else since / 1000      # the tick of a touch may lie a little after now

_meter = []

def _loudness():
    """Of the loudspeaker, 0 to 1. Never what is played. learn.microsoft.com: IMMDeviceEnumerator, IAudioMeterInformation.GetPeakValue"""
    def guid(text):
        return (ctypes.c_ubyte * 16).from_buffer_copy(uuid.UUID(text).bytes_le)
    def call(thing, place, *given):
        table = ctypes.cast(ctypes.cast(thing, ctypes.POINTER(ctypes.c_void_p))[0], ctypes.POINTER(ctypes.c_void_p))
        ctypes.WINFUNCTYPE(ctypes.HRESULT, ctypes.c_void_p, *map(type, given))(table[place])(thing, *given)
    if not _meter:
        finder, device, meter, everywhere = ctypes.c_void_p(), ctypes.c_void_p(), ctypes.c_void_p(), ctypes.c_int(23)
        ctypes.windll.ole32.CoInitializeEx(None, 0)
        ctypes.OleDLL('ole32').CoCreateInstance(guid('BCDE0395-E52F-467C-8E3D-C4579291692E'), None, everywhere, guid('A95664D2-9614-4F35-A746-DE8DB63617E6'), ctypes.byref(finder))
        call(finder, 4, ctypes.c_int(0), ctypes.c_int(1), ctypes.pointer(device))
        call(device, 3, ctypes.pointer(guid('C02216F6-8C67-4B5B-9D00-D008E73E0064')), everywhere, ctypes.c_void_p(), ctypes.pointer(meter))
        _meter.append(meter)
    peak = ctypes.c_float()
    call(_meter[0], 3, ctypes.pointer(peak))
    return peak.value

class Share:
    """The card runs at full speed only when we KNOW that nobody has touched anything for ten minutes, that nothing was played for one, and that the card is cool"""
    QUIET, STILL_A_FILM, LOUD, HOT, COOL_FOR = 600., 60., 1e-4, 80, 120.
    LOOK_EVERY, WORTH_A_REST, LONGEST = 1., .012, 1.      # shorter sleeps are not kept by the system
    AT_MOST_AHEAD = 4                                     # launches at full speed before we wait for the card, so that the rest can be back at once

    def __init__(self, card=None, senses=(_untouched, _loudness, _heat)):
        self.card, self.senses = card, senses
        self.looked, self.part, self.worked, self.ahead, self.heard, self.hot_until = -math.inf, 0, 0., 0, -math.inf, -math.inf

    def free(self):
        """Per cent of the card that is the screen's at this moment"""
        now = time.monotonic()
        if now - self.looked >= self.LOOK_EVERY:
            self.card, self.looked = self.card or line(), now
            part = self.card.place['share']
            with contextlib.suppress(OSError, ValueError):      # somebody is just writing that page
                part = json.loads(Path(self.card.place['config']).read_text('utf-8-sig')).get('queue', {}).get('share', part)
            self.part = part if part and self.somebody(now) else 0
        return self.part

    def somebody(self, now):
        untouched, loudness, heat = self.senses
        try:
            if untouched() < self.QUIET:
                return True
            if loudness() > self.LOUD:
                self.heard = now
            if heat() >= self.HOT:
                self.hot_until = now + self.COOL_FOR
            return now - self.heard < self.STILL_A_FILM or now < self.hot_until
        except Exception:
            return True

    @contextlib.contextmanager
    def work(self):
        start = time.perf_counter()
        yield
        self._rest_for(time.perf_counter() - start)
    def rest(self, settle):
        if self.free():
            start = time.perf_counter()
            settle()
            self._rest_for(time.perf_counter() - start)
            return
        self.worked, self.ahead = 0., self.ahead + 1
        if self.ahead % self.AT_MOST_AHEAD == 0:
            settle()
    def _rest_for(self, worked):
        part = min(80, self.free()) / 100
        self.worked = self.worked + worked if part else 0.
        if self.worked > self.WORTH_A_REST:
            time.sleep(min(self.LONGEST, self.worked * part / (1 - part)))
            self.worked = 0.
