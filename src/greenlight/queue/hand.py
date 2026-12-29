"""The warm start: a program loads and compiles BEFORE its turn, takes the card at its first launch, and is off it two seconds
after its last one if somebody waits, whatever it does meanwhile: load, compile, write a file, or wait for ever.

For the one place in a renderer that launches work on the card:

    from greenlight.queue.hand import hand
    HAND = hand(settle)            # settle(): waits until the card has done all we gave it. It is called from another thread, too
    HAND.room(bytes)               # before each table on the card; HAND.room(-bytes) after it is freed
    with HAND: launch(...)         # the card is ours, and nobody lets go of it while we stand in here
    HAND.touch()                   # after everything else that uses the card, like fetching a table
    HAND.trouble('launch: 700')    # an error of the driver: nobody starts warm any more until somebody has looked

    HAND.waited                    # seconds in the line so far: whoever times a launch takes them off
    HAND.mine()                    # seconds of this turn: what a film's own clock should ask; 0 while the card isn't ours

Start such a program with `greenlight card run WHO "what" --own-turns -- COMMAND`. Started in any other way inside a turn, it
simply works in that turn. A program that launches past its hand would draw without a turn: prove that it doesn't, by drawing
one picture both ways, before you start it so."""
import atexit
import os
import threading
import time

LONGEST_TURN = 121.     # a warm program holds nobody up by loading, so also short jobs wait two minutes for a set of stills
PATIENCE = 180.         # so long we wait for room; then we ask the driver itself, which says no without harm

WHO, WHAT, CAME, SAID, BEHIND = 'GREENLIGHT_WHO', 'GREENLIGHT_WHAT', 'GREENLIGHT_CAME', 'GREENLIGHT_QUICK', 'GREENLIGHT_BEHIND'


def hand(settle, environment=os.environ):
    """The hand of this program, as `greenlight card run --own-turns` started it"""
    from greenlight.production import find
    from greenlight.queue import sender, warm
    from greenlight.queue.line import line, to_stderr
    from greenlight.queue.memory import Account
    production = find()
    card, room = line(production=production), production.settings['queue']['memory']
    came = [float(environment.get(CAME) or 0) or None]      # only the first turn counts from the start of the program

    def over():
        return sender.is_gone(environment)

    def new_turn():
        return card.turn(environment.get(WHO) or 'somebody', environment.get(WHAT) or os.path.basename(os.getcwd()), said=environment.get(SAID),
                         came=came.pop() if came else None, behind=environment.get(BEHIND) == '1', say=to_stderr, over=over)
    account = Account(card.folder / 'memory', room['soft'], room['hard']) if environment.get(WHO) else None      # in somebody's ordinary turn nobody waits for room
    return Hand(new_turn, settle, account, trouble=lambda words: warm.stop(card.folder, words), over=over)


class Hand:
    def __init__(self, new_turn, settle, account=None, idle=2., look=.5, longest=LONGEST_TURN, clock=time.time, sleep=time.sleep, trouble=lambda words: None,
                 over=lambda: False):
        self.new_turn, self.settle, self.account, self.idle, self.look, self.longest = new_turn, settle, account, idle, look, longest
        self.clock, self.sleep, self.trouble, self.over = clock, sleep, trouble, over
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
        self.used = self.clock()
        self.alone.release()

    def before(self):
        """After this the card is ours"""
        with self.alone:
            now = self.clock()
            if self.turn is None:
                self._go_on()
                self._take()
            elif now - self.looked >= self.look:
                self.looked = now
                self._go_on()
                if self.turn.inside:
                    if not self.turn.still_ours():
                        self._drop()
                        self._take()
                elif self.turn.wanted(self.longest):
                    self.settle()
                    self._count_the_wait(lambda: self.turn.step_aside(self.longest))
            self.used = self.clock()

    def _go_on(self):
        if self.over():
            self.close()
            raise SystemExit('The command that sent this job was stopped, so it ends here, between two launches.')

    def touch(self):
        self.used = self.clock()

    def room(self, more):
        """No room: we let go of the card and wait, so that we hold nobody up"""
        self.bytes += more
        end = self.clock() + PATIENCE
        while self.account and not self.account.ask(self.bytes) and self.clock() < end:
            with self.alone:
                self._drop()
            self.sleep(.3)

    def mine(self):
        return self.clock() - self.began if self.turn else 0.

    def close(self):
        self.closed = True
        with self.alone:
            self._drop()

    # ---- taking it and letting go
    def _take(self):
        turn = self.new_turn()
        self._count_the_wait(turn.__enter__)
        self.turn, self.looked = turn, self.clock()

    def _count_the_wait(self, enter):
        start = self.clock()
        enter()
        self.began = self.clock()
        self.waited += self.began - start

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
            time.sleep(self.look)
            if self.turn is None or self.clock() - self.used < self.idle or not self.alone.acquire(blocking=False):
                continue
            try:
                if self.turn and not self.turn.inside and self.clock() - self.used >= self.idle and self.turn.line.waiting():
                    self._drop()
            finally:
                self.alone.release()
