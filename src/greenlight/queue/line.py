"""One at a time at something there is only one of: the graphics card, an editor, a build.

A program in Python can take its own turns and hold the card only while it draws:

    from greenlight.queue.line import line
    with line().turn('boat-motion', 'frame 1 to 40') as turn:
        for frame in frames:
            draw(frame)
            turn.step_aside()     # if somebody has waited long enough: lets them in, and comes back when it is our turn again

`turn.wanted()` only asks, for a program that saves and ends instead. To start another program that draws, call
`turn.run([...])`: it keeps the turn for as long as it lives, whatever becomes of us."""
import json
import os
import sys
import threading
import time

from greenlight.core import order
from greenlight.disk import append_line, read
from greenlight.queue import job
from greenlight.queue.lock import FileLock, is_held
from greenlight.queue.old_lock import NoOldLock, OldLock
from greenlight.queue.priority import Lift
from greenlight.queue.tickets import drop, living, new_ticket

HOLDS = 'GREENLIGHT_HOLDS'      # LINE|TURN, set for what runs inside a turn, so that it does not wait for itself
LOOK_EVERY = .25
LOG_KEPT = 2500
SAY_AGAIN = 60
LOOKS, A_MOMENT = 5, .01


def line(name='card', production=None):
    """The line of the production we stand in"""
    from greenlight.production import find
    production = production or find()
    old = production.settings['queue']['old_lock'] if name == 'card' else ''
    return Line(production.own_cache / 'queue' / name, old_lock=OldLock(production.top / old) if old else None)


class Line:
    def __init__(self, folder, clock=time.time, sleep=time.sleep, old_lock=None):
        self.folder, self.clock, self.sleep, self.old_lock = folder, clock, sleep, old_lock or NoOldLock()
        self.tickets, self.holder, self.within, self.log = folder / 'tickets', folder / 'holder', folder / 'within', folder / 'log.txt'

    # ---- what stands on the disk
    def turns(self):
        """[(who, what, seconds)] of the turns that ended well, newest last. A crash teaches nothing about the length."""
        return [(t['who'], t['what'], t['held']) for t in self.logged() if t.get('end', 'done') == 'done']

    def logged(self):
        return [json.loads(row) for row in read(self.log).split('\n')[-LOG_KEPT:] if row]

    def waiting(self):
        """Tickets of living programs, in the order of their turns. A ticket whose program is gone is cleared away."""
        return order.line(living(self.tickets), self.clock())

    def holding(self):
        """{who, what, since} of the program at work, or None"""
        for _ in range(LOOKS):
            if not is_held(self.holder):
                return None
            if written := self.written():
                return written
            time.sleep(A_MOMENT)        # held and empty: most likely somebody only looks at it, as we do
        return dict(who='somebody', what='', since=self.clock())

    def written(self):
        """What the holder has written about itself; also what is left of one that died"""
        try:
            return json.loads(read(self.holder)) or {}
        except (ValueError, OSError):
            return {}

    def helpers(self):
        """Programs that began inside a turn and still run"""
        return living(self.within)

    def is_going_on(self, turn):
        written = self.written()
        return is_held(self.holder) and written.get('ticket') == turn and not (written.get('left') or written.get('over'))

    # ---- after a turn
    def tidy(self):
        """Clears away what a turn has left, once nothing of it runs any more"""
        holder = FileLock(self.holder)
        while self.written():
            if holder.take():
                try:
                    self.clear(holder)
                finally:
                    holder.close()
                return
            if is_held(self.holder):        # if not, somebody only looked at it for a moment
                return

    def clear(self, holder):
        """With the holder's lock in our hands. False: a program that began inside the last turn still runs.
        First we write that the turn is over, then we look for such programs. One that begins now locks its file first and then
        reads this. So either we see it, or it sees that it needs a turn of its own."""
        left = self.written()
        if left:
            holder.write(json.dumps({**left, 'over': True}))
        if self.helpers():
            return False
        if left:
            if not left.get('left'):
                self.note(left, 'died')         # nobody knows when, so it held for 0 seconds
            self.old_lock.take_away(left['ticket'], left.get('old_lock'))
            holder.write('{}')
        return True

    def note(self, turn, end, held=0., for_word=0.):
        """One line in the log. for_word: the seconds that count against the maker's own word"""
        row = dict(who=turn['who'], what=turn['what'], began=round(turn['since']), waited=round(turn['since'] - turn['came'], 1), held=round(held, 1), end=end)
        if turn.get('said'):
            row.update(said=turn['said'], broken=order.broken(turn['said'], for_word))
        append_line(self.log, json.dumps(row) + '\n')

    # ---- a turn
    def turn(self, who, what, behind=False, say=lambda words: None, said=None, came=None, patience=None, over=lambda: False):
        """behind: gives way to everybody. said: the seconds its maker says it will take. came: since when it counts as waiting.
        patience: gives up after so many seconds, with a TimeoutError. over(): nobody wants this any more, so the program ends"""
        return Turn(self, dict(who=who, what=what, behind=bool(behind)), say, said, came, patience, over)


class Turn:
    """`with line.turn(...) as turn`"""

    def __init__(self, line_, words, say, said, came, patience, over):
        self.line, self.words, self.say, self.said, self.came, self.patience, self.over = line_, words, say, said, came, patience, over
        self.mine, self.lock, self.inside, self.lift = None, None, None, Lift()
        self.end, self.last = 'done', None        # last: when we truly worked for the last time, if that is not now
        self.alone = threading.RLock()            # one thread of a program enters, leaves or steps aside at a time

    def __enter__(self):
        with self.alone:
            self.inside = self._began_inside_another()
            if not self.inside:
                self._begin(self.came, ())
            self.lift.up()
        return self

    def __exit__(self, kind=None, error=None, trace=None):
        with self.alone:
            if kind and not (kind is SystemExit and not error.code):
                self.end = 'failed'
            if self.inside:
                self._leave_the_other()
            elif self.lock:
                self._finish()
            self.lift.back()

    @property
    def ticket(self):
        return self.mine['ticket'] if self.mine else None

    # ---- while it is ours
    def wanted(self, after=order.GIVE_AFTER):
        """Is it time to save and let somebody else in?"""
        return bool(self._who_wants_it(after))

    def step_aside(self, after=order.GIVE_AFTER):
        """Between two pictures: lets others in if it is time, and comes back. True: we were away"""
        with self.alone:
            others = self._who_wants_it(after)
            if not others:
                return False
            self._finish()
            self._begin(None, [t['ticket'] for t in others])
            self.lift.up()
            return True

    def run(self, command, environment=None, folder=None):
        """Another program inside this turn. It keeps the turn for as long as it lives."""
        return job.run(command, {**os.environ, **(environment or {})}, [self.lock, self.inside], folder, self.say)

    def still_ours(self):
        """For who began inside the turn of another program: does that turn still go on?"""
        return self.line.is_going_on(self.mine['ticket'])

    def _who_wants_it(self, after):
        if not self.lock:
            return []
        self.lift.up()          # many programs step back by themselves once they are loaded
        waiting = self.line.waiting()
        return waiting if order.should_give(self.line.clock() - self.mine['since'], self.mine['behind'], waiting, self.mine.get('said'), after) else []

    # ---- inside the turn of the program that started us
    def _began_inside_another(self):
        """Our own lock first, then the look: so whoever comes next either sees us, or we see that the turn is over"""
        folder, _, turn = os.environ.get(HOLDS, '').rpartition('|')
        if folder != str(self.line.folder):
            return None
        lock = new_ticket(self.line.within)
        lock.write(json.dumps(self.words))
        if self.line.is_going_on(turn):
            self.mine = dict(self.line.written())
            return lock
        drop(lock)
        return None

    def _leave_the_other(self):
        drop(self.inside)
        self.inside = None
        self.line.tidy()

    # ---- our own
    def _begin(self, came, gave):
        self.mine = dict(self.words, came=came or self.line.clock(), gave=list(gave), **self._length())
        ticket = new_ticket(self.line.tickets)
        self.mine['ticket'] = ticket.path.name
        try:
            ticket.write(json.dumps(self.mine))
            self.lock = self._wait()
        finally:
            drop(ticket)
        os.environ[HOLDS] = f'{self.line.folder}|{self.ticket}'

    def _length(self):
        """How long this turn will take: as its maker says, if their word counts, else as the last ones took"""
        log = self.line.logged()
        said = order.word(self.said)
        if said and order.trusted(log, self.words['who']):
            return dict(guess=max(said, order.WORD_AT_LEAST), said=said)
        if said:
            self.say(f'{said:g} seconds does not count now: {self.words["who"]} held far longer than they said, within their last {order.TURNS_WITHOUT_TRUST} turns')
        return dict(guess=order.guess(self.line.turns(), self.words['who'], self.words['what']))

    def _wait(self):
        """Until the line is ours: the lock of the holder"""
        began, said, said_at = self.line.clock(), None, 0
        while True:
            why = self._what_is_in_the_way()
            if why is None:
                return self.lock
            if self.over():
                raise SystemExit('Nobody wants this any more, so it ends here, in the line.')
            now = self.line.clock()
            if self.patience is not None and now - began > self.patience:
                raise TimeoutError(f'It was not our turn within {self.patience:g} seconds.')
            if why != said or now - said_at > SAY_AGAIN:
                self.say(why)
                said, said_at = why, now
            self.line.sleep(LOOK_EVERY)

    def _what_is_in_the_way(self):
        """None: nothing, and the lock is taken"""
        ahead = [t['ticket'] for t in self.line.waiting()]
        place = ahead.index(self.ticket) if self.ticket in ahead else 0
        if place:
            return f'waiting, {place} before us in the line'
        self.lock = FileLock(self.line.holder)
        if not self.lock.take():
            self.lock = None
            return self._at_work()
        why = 'taking it failed'
        try:
            why = self._take()
        finally:
            if why:
                self.lock.close()
                self.lock = None
        return why

    def _take(self):
        """With the holder's lock in our hands: is anybody left who works without it?"""
        if not self.line.clear(self.lock):
            who = ', '.join(h['who'] for h in self.line.helpers()[:1])       # it may have ended since we looked
            return f'waiting: the last turn is over, but a program that it started still runs ({who})' if who else 'waiting'
        self.mine['since'] = self.line.clock()

        ours = None

        def write_down(number):
            nonlocal ours
            ours = number
            self.lock.write(json.dumps({**self.mine, 'old_lock': number, 'left': True}))      # until it lies there, there is no turn that could die
        if not self.line.old_lock.put(self.ticket, write_down):
            self.lock.write('{}')
            return f'waiting: a program outside this line has made {self.line.old_lock.path}. We never take that away'
        self.lock.write(json.dumps({**self.mine, 'old_lock': ours, 'process': os.getpid()}))
        return None

    def _at_work(self):
        at_work = self.line.written()
        if at_work.get('left'):
            return f'waiting: the turn of {at_work["who"]} is over, but a program that it started still runs'
        return f'waiting for {at_work["who"]}: {at_work["what"]}' if at_work else 'waiting'

    def _finish(self):
        """The turn is written down as over; what it leaves is cleared away by whoever finds nothing of it running, first by us"""
        if os.environ.get(HOLDS) == f'{self.line.folder}|{self.ticket}':
            del os.environ[HOLDS]
        since, now = self.mine['since'], self.line.clock()
        self.line.note(self.mine, self.end, now - since, (self.last or now) - since)
        self.lock.write(json.dumps({**self.line.written(), 'left': True}))
        self.lock.close()
        self.lock = None
        self.line.tidy()


def to_stderr(words):
    print(words, file=sys.stderr, flush=True)
