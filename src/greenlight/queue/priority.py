"""Who holds the line must not starve: a program that runs below normal priority is lifted to normal while its turn lasts.
Otherwise a full machine lets it sit on the card for minutes with nothing drawn.

    lift = Lift()          this program; Lift(handle) another one, by the handle of a Popen
    lift.up()              may be called again and again: many programs step back by themselves once they are loaded
    lift.back()            gives the old priority back, unless the program has chosen another one since

Whoever runs at normal or above stays there. Only on Windows: elsewhere a program may not raise itself."""
import os

BELOW_NORMAL, IDLE, NORMAL = 0x4000, 0x40, 0x20      # learn.microsoft.com/windows/win32/api/processthreadsapi/nf-processthreadsapi-setpriorityclass
THIS_PROGRAM = -1

if os.name == 'nt':
    import ctypes

    _system = ctypes.WinDLL('kernel32')
    _system.GetPriorityClass.argtypes = [ctypes.c_void_p]
    _system.SetPriorityClass.argtypes = [ctypes.c_void_p, ctypes.c_ulong]

    def now(handle):
        return _system.GetPriorityClass(handle)

    def put(handle, priority):
        return bool(_system.SetPriorityClass(handle, priority))
else:
    def now(handle):
        return NORMAL

    def put(handle, priority):
        return False


class Lift:
    def __init__(self, handle=THIS_PROGRAM):
        self.handle, self.before = handle, None

    def up(self):
        priority = now(self.handle)
        if priority in (BELOW_NORMAL, IDLE) and put(self.handle, NORMAL):
            self.before = priority

    def back(self):
        before, self.before = self.before, None
        if before and now(self.handle) == NORMAL:
            put(self.handle, before)
