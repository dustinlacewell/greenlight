"""Starts a job that is nobody's child, on Windows. `taskkill /T`, and the `timeout` and `kill` of Git for Windows, end a program
with all its children and theirs, which they find by the number of the parent. So a go-between starts the job, tells us its
number and is gone.

Only the locks and the three usual streams go on to the job (docs.python.org/3/library/subprocess.html, handle_list). Unless it
is typed to, it gets a console of its own, or the end of ours would end it, too: "All processes attached to the console receive
the signal" (learn.microsoft.com/windows/console/ctrl-close-signal)."""
import contextlib
import ctypes
import json
import msvcrt
import os
import subprocess
import sys
from pathlib import Path

import _winapi

GO_BETWEEN = Path(__file__).with_name('go_between.py')
MAY = 0x100000 | 0x1000 | 0x200      # wait for its end, ask for its code and its priority, change its priority
STILL_RUNS = 0x102


class start_apart:
    def __init__(self, command, environment, folder, files):
        streams = [_handle_of(n) for n in (0, 1, 2)]
        locks = [msvcrt.get_osfhandle(f) for f in files]
        self.process, self.handle = None, None
        flags = 0 if any(h and _is_console(h) for h in streams) else subprocess.CREATE_NO_WINDOW
        wanted = dict(command=command, folder=folder and str(folder), locks=locks, streams=streams, flags=flags)
        with _inheritable({*locks, *filter(None, streams)}) as handles:
            between = subprocess.Popen([sys.executable, '-I', '-S', str(GO_BETWEEN)], env=environment, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                       startupinfo=subprocess.STARTUPINFO(lpAttributeList={'handle_list': handles}), creationflags=flags)
        with between:
            between.stdin.write(json.dumps(wanted).encode() + b'\n')
            between.stdin.flush()
            answer = json.loads(between.stdout.readline() or '{"error": "the go-between has died", "number": 0}')
            if 'process' not in answer:
                raise (FileNotFoundError if answer['number'] in (2, 3) else OSError)(answer['error'])
            self.process = answer['process']
            self.handle = _winapi.OpenProcess(MAY, False, self.process)      # before the go-between lets go of it, so the number is still this job's

    def wait(self, seconds):
        """The exit code, or None"""
        if _winapi.WaitForSingleObject(self.handle, int(seconds * 1000)) == STILL_RUNS:
            return None
        return _winapi.GetExitCodeProcess(self.handle)


def _handle_of(stream):
    try:
        return msvcrt.get_osfhandle(stream)
    except OSError:
        return None


def _is_console(handle):
    """isatty() says yes to NUL, too (learn.microsoft.com/windows/console/getconsolemode)"""
    return bool(ctypes.windll.kernel32.GetConsoleMode(ctypes.c_void_p(handle), ctypes.byref(ctypes.c_ulong())))


@contextlib.contextmanager
def _inheritable(handles):
    before = {h: os.get_handle_inheritable(h) for h in handles}
    for h in handles:
        os.set_handle_inheritable(h, True)
    try:
        yield list(handles)
    finally:
        for h, was in before.items():
            os.set_handle_inheritable(h, was)
