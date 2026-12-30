"""The card's line for renderers in Python: one file, only the standard library, Python 3.10 or newer. It decides nothing. It asks the
broker (card/broker.ts), one line of JSON at a time, and starts one if there is none.

    HAND = hand(settle)            # settle(): waits until the card has done all we gave it. Called from another thread, too
    HAND.room(bytes)               # before each table on the card; HAND.room(-bytes) after it is freed
    with HAND: launch(...)         # the card is ours, and nobody lets go of it while we stand in here
    HAND.touch()                   # after everything else that uses the card, like fetching a table
    HAND.trouble('launch: 700')    # an error of the driver: nobody starts warm any more until somebody has looked
    HAND.waited, HAND.mine()       # seconds in the line so far; seconds of this turn, 0 while the card isn't ours

    with line().turn('boat', 'frame 1 to 40') as turn:
        for frame in frames:
            draw(frame)
            turn.step_aside()      # lets others in if it is time, and comes back. turn.wanted() only asks

    share = Share()                # leaves queue.share of the card to the person at the screen
    with share.work(): draw()      # then the card rests for its part; or share.rest(settle) after each small launch

The broker is asked at most every half second, and never within a launch. If it goes away while the card is ours, the launch in hand goes
on, and the next one waits until a new broker has said that the turn is still ours."""
import atexit
import contextlib
import itertools
import json
import os
import socket
import subprocess
import sys
import threading
import time
from pathlib import Path

LONGEST_TURN, GIVE_AFTER = 121., 120.      # seconds a warm program, and any other, may stay while somebody waits
ROOM_PATIENCE = 180.                       # so long we wait for room; then we ask the driver itself, which says no without harm
LOOK, SHARE_LOOK, START_AGAIN, NO_BROKER = .5, 1., 5., 120.
IDLE = 2.                                  # seconds without a launch, then a warm program is off the card if somebody waits
AT_MOST_AHEAD = 4                          # launches at full speed before we wait for the card, so that the rest can be back at once
OPEN = Path(__file__).resolve().parent.parent / 'open.ts'
HIDDEN = dict(creationflags=subprocess.CREATE_NO_WINDOW) if os.name == 'nt' else {}
_count = itertools.count()


def to_stderr(words):
    print(words, file=sys.stderr, flush=True)


class _Link:
    """One talk with the broker. After a lost connection the same is said again to the next one."""

    def __init__(self, place):
        self.place, self.pipe, self.owner = place, None, None

    def say(self, word, take, after_a_loss=None):
        """`word`: what to say; `take`: gives something else than None for the answer we wait for. `after_a_loss`: said to a new broker first"""
        answer = None
        while True:
            try:
                if self.pipe is None or self.owner != os.getpid():
                    self._open()
                    if after_a_loss:
                        after_a_loss()
                    answer = None
                if answer is None:
                    self._write(word)
                answer = self._read()
            except OSError:
                self.close()
                continue
            if (found := take(answer)) is not None:
                return found

    def close(self):
        pipe, self.pipe = self.pipe, None
        with contextlib.suppress(OSError):
            if pipe:
                pipe.close()

    def _open(self):
        self.close()
        began, started = time.monotonic(), -START_AGAIN
        while True:
            try:
                self.pipe, self.owner = self._reach(), os.getpid()
                self._write(dict(hello=os.getpid(), sender=json.loads(os.environ.get('GREENLIGHT_SENDER') or 'null')))
                return self._read()
            except OSError:
                self.close()
            now = time.monotonic()
            if now - began > NO_BROKER:
                raise RuntimeError(f'The broker of this line does not answer. What went wrong stands in {self.place["folder"]}, broker.txt.')
            if now - started > START_AGAIN:
                started = now
                _node(self.place, self.place['name'], json.dumps(self.place))
            time.sleep(.05)

    def _reach(self):
        if os.name == 'nt':
            return open(self.place['address'], 'r+b', buffering=0)
        s = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
        try:
            s.connect(self.place['address'])
            return s.makefile('rwb', buffering=0)
        finally:
            s.close()           # the file keeps the connection

    def _write(self, words):
        left = json.dumps(words).encode() + b'\n'
        while left:
            left = left[self.pipe.write(left):]

    def _read(self):
        row = self.pipe.readline()
        if not row.endswith(b'\n'):
            raise ConnectionError('the broker is gone')
        answer = json.loads(row)
        if 'refused' in answer:
            raise ValueError(answer['refused'])
        return answer


def _node(place, *words):
    node = place.get('node') or 'node'
    return subprocess.run([node, place.get('open') or str(OPEN), *words], stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, check=True, **HIDDEN).stdout


def line(name='card'):
    """The line of the production we stand in"""
    given = json.loads(os.environ.get('GREENLIGHT_LINE') or '{}')
    return Line(given if given.get('name') == name else {**json.loads(_node({}, name)), 'open': str(OPEN)})


class Line:
    def __init__(self, place):
        self.place, self.folder = place, place['folder']

    def ask(self, **word):
        """One question, one answer"""
        link = _Link(self.place)
        try:
            return link.say(word, lambda answer: answer)
        finally:
            link.close()

    def turn(self, who, what, behind=False, say=to_stderr, said=None, came=None, patience=None):
        """behind: gives way to everybody. said: the seconds its maker says it takes. came: since when it counts as waiting. patience: a TimeoutError after so many seconds"""
        return Turn(self, dict(who=who, what=what, behind=bool(behind), said=said), say, came, patience)

    @contextlib.contextmanager
    def seat(self, who, what='', say=to_stderr, said=None):
        """At most so many programs are loaded at once (queue.seats). Who sits already, or is inside a turn, needs none"""
        if os.environ.get('GREENLIGHT_SEAT') == self.folder or os.environ.get('GREENLIGHT_HOLDS'):
            yield
            return
        link, word = _Link(self.place), dict(ask='seat', ticket=_ticket(), who=who, what=what, said=said, came=time.time())
        link.say(word, lambda a: say(a['say']) if a.get('say') else a.get('seat'))
        os.environ['GREENLIGHT_SEAT'] = self.folder
        try:
            yield
        finally:
            del os.environ['GREENLIGHT_SEAT']
            link.say(dict(ask='done', ticket=word['ticket']), lambda a: a.get('done'))
            link.close()


def _ticket():
    return f'{time.time_ns():020d}-{os.getpid()}-{next(_count)}.json'


class Turn:
    def __init__(self, line_, words, say, came, patience):
        self.line, self.words, self.tell, self.came, self.patience = line_, words, say, came, patience
        self.link, self.alone = _Link(line_.place), threading.RLock()
        self.ticket, self.inside, self.since, self.looked = None, False, 0., 0.
        self.end, self.last = 'done', None        # last: when we truly worked for the last time, if that is not now

    def __enter__(self):
        with self.alone:
            self._begin(self.came, [])
        return self

    def __exit__(self, kind=None, error=None, trace=None):
        with self.alone:
            if kind and not (kind is SystemExit and not error.code):
                self.end = 'failed'
            if self.ticket:
                self._finish()
            self.link.close()

    def wanted(self, after=GIVE_AFTER):
        """Is it time to save and let somebody else in?"""
        with self.alone:
            return bool(self._look(after))

    def step_aside(self, after=GIVE_AFTER):
        """Between two pictures: lets others in if it is time, and comes back. True: we were away"""
        with self.alone:
            others = self._look(after)
            if others:
                self._finish()
                self._begin(None, others)
            return bool(others)

    def ask(self, after=GIVE_AFTER):
        """What the broker says of our turn: ours, give (for these it is time), waits (does anybody), over (nobody wants us any more)"""
        self.looked = time.monotonic()
        return self.link.say(dict(ask='wonder', ticket=self.ticket, after=after), lambda a: a if 'ours' in a else None, self._still_mine)

    def _look(self, after):
        if time.monotonic() - self.looked < LOOK:
            return []
        answer = self.ask(after)
        if not answer['ours'] and not self.inside:      # it was lost with a broker: nothing more is drawn before we have another
            self._finish()
            self._begin(None, [])
        return answer['give'] if answer['ours'] and not self.inside else []

    def _still_mine(self):
        self.link._write(dict(ask='mine', ticket=self.ticket))
        while self.link._read().get('turn') not in ('yours', 'no'):
            pass

    def _begin(self, came, gave):
        folder, _, inside = os.environ.get('GREENLIGHT_HOLDS', '').rpartition('|')
        began, ticket = time.monotonic(), _ticket()
        word = dict(self.words, ask='turn', ticket=ticket, came=came or time.time(), gave=gave, inside=inside if folder == self.line.folder else None)

        def heard(answer):
            if answer.get('say'):
                self.tell(answer['say'])
            if answer.get('turn') == 'over':
                raise SystemExit('Nobody wants this any more, so it ends here, in the line.')
            if answer.get('turn') == 'yours':
                return answer
            if self.patience is not None and time.monotonic() - began > self.patience:
                raise TimeoutError(f'It was not our turn within {self.patience:g} seconds.')
        try:
            answer = self.link.say(word, heard)
        except BaseException:
            self.link.close()       # who is gone from the line is forgotten there
            raise
        self.ticket, self.inside, self.since, self.looked = ticket, answer['inside'], time.time(), time.monotonic()
        if not self.inside:
            os.environ['GREENLIGHT_HOLDS'] = f'{self.line.folder}|{ticket}'

    def _finish(self):
        if os.environ.get('GREENLIGHT_HOLDS') == f'{self.line.folder}|{self.ticket}':
            del os.environ['GREENLIGHT_HOLDS']
        self.link.say(dict(ask='done', ticket=self.ticket, end=self.end, last=self.last), lambda a: a.get('done'))
        self.ticket = None


def hand(settle, environment=os.environ):
    """The hand of this program, as `greenlight card run --own-turns` started it. In somebody's ordinary turn it simply works in that turn"""
    card, get = line(), lambda name: environment.get(f'GREENLIGHT_{name}')
    came = [float(get('CAME') or 0) or None]      # only the first turn counts from the start of the program
    return Hand(lambda: card.turn(get('WHO') or 'somebody', get('WHAT') or os.path.basename(os.getcwd()), get('BEHIND') == '1', said=get('QUICK'), came=came.pop() if came else None),
                settle, card, bool(get('WHO')))


class Hand:
    def __init__(self, new_turn, settle, card, counts_room=True):
        self.new_turn, self.settle, self.card = new_turn, settle, card
        self.account = _Link(card.place) if counts_room else None
        self.turn, self.alone = None, threading.RLock()
        self.used = self.looked = self.began = self.waited = 0.
        self.bytes, self.closed = 0, False
        atexit.register(self.close)
        threading.Thread(target=self._let_go_when_idle, daemon=True).start()

    # ---- around a launch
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
            if self.turn is None:
                self._take()
            elif time.time() - self.looked >= LOOK:
                self.looked = time.time()
                answer = self.turn.ask(LONGEST_TURN)
                if answer['over']:
                    self.close()
                    raise SystemExit('The command that sent this job was stopped, so it ends here, between two launches.')
                if not answer['ours'] or answer['give']:
                    self._drop()
                    self._take(answer['give'])
            self.used = time.time()

    def touch(self):
        self.used = time.time()

    def room(self, more):
        """No room: we let go of the card and wait, so that we hold nobody up"""
        self.bytes += more
        end = time.time() + ROOM_PATIENCE
        while self.account and not self.account.say(dict(ask='room', bytes=self.bytes), lambda a: a.get('room')) and time.time() < end:
            with self.alone:
                self._drop()
            time.sleep(.3)

    def trouble(self, words):
        self.card.ask(ask='trouble', words=words)

    def mine(self):
        return time.time() - self.began if self.turn else 0.

    def close(self):
        self.closed = True
        with self.alone:
            self._drop()

    # ---- taking it and letting go
    def _take(self, gave=()):
        turn, start = self.new_turn(), time.time()
        turn._begin(turn.came, list(gave))
        self.turn, self.began = turn, time.time()
        self.looked, self.waited = self.began, self.waited + self.began - start

    def _drop(self):
        """If settle() fails, the card stays ours until the program ends: we can't know what still runs on it"""
        if self.turn is None:
            return
        self.settle()
        turn, self.turn = self.turn, None
        turn.last = self.used       # a program that nobody waited for sits on after its last launch, and that breaks no word
        turn.__exit__()

    def _let_go_when_idle(self):
        while not self.closed:
            time.sleep(LOOK)
            if self.turn is None or time.time() - self.used < IDLE or not self.alone.acquire(blocking=False):
                continue
            try:
                if self.turn and not self.turn.inside and time.time() - self.used >= IDLE and self.turn.ask()['waits']:
                    self._drop()
            finally:
                self.alone.release()


class Share:
    def __init__(self, card=None):
        self.card, self.link = card, None
        self.looked, self.answer, self.worked, self.ahead = -SHARE_LOOK, dict(free=0), 0., 0

    def free(self):
        """Per cent of the card that is the screen's at this moment"""
        if time.monotonic() - self.looked >= SHARE_LOOK:
            self.link = self.link or _Link((self.card or line()).place)
            self.answer, self.looked = self.link.say(dict(ask='share'), lambda a: a if 'free' in a else None), time.monotonic()
        return self.answer['free']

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
        if self.ahead % AT_MOST_AHEAD == 0:
            settle()

    def _rest_for(self, worked):
        self.worked = self.worked + worked if self.free() else 0.
        if self.worked > self.answer['worth']:
            time.sleep(min(self.answer['longest'], self.worked * self.answer['rest']))
            self.worked = 0.
