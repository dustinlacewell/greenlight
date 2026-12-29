"""One account of the card's memory for all programs that stand loaded beside the line. Who finds no room waits OUTSIDE its
turn, so no turn ever waits inside itself.

    account = Account(folder)
    account.ask(bytes)       may we have so many, all in all? True: written down as ours. False: ask again later

Each sum stands in a file its program keeps locked: when the program ends, however it ends, the sum no longer counts."""
import json
import os
import time

from greenlight.core.memory import may_have, needs_the_reserve
from greenlight.queue.lock import FileLock
from greenlight.queue.tickets import living, new_ticket

GB = 1 << 30


class Account:
    def __init__(self, folder, soft=10, hard=14, sleep=time.sleep):
        self.folder, self.soft, self.hard, self.sleep = folder, soft * GB, hard * GB, sleep
        self.sums, self.door, self.reserve = folder / 'sums', FileLock(folder / 'door'), FileLock(folder / 'reserve')
        self.mine, self.had = None, 0

    def ask(self, wants):
        while not self.door.take():
            self.sleep(.02)
        try:
            self.mine = self.mine or new_ticket(self.sums)
            others = sum(s['bytes'] for s in living(self.sums) if s['ticket'] != self.mine.path.name)
            if not may_have(wants, self.had, others, self.soft, self.hard, self.reserve.take):
                return False
            self.had = wants
            self.mine.write(json.dumps(dict(bytes=wants, process=os.getpid())))
            if not needs_the_reserve(wants, others, self.soft):
                self.reserve.close()
            return True
        finally:
            self.door.close()
