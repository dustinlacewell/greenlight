"""Runs a command that keeps our locks for as long as it lives.

The locks are handed on to it. If we are killed, or our shell is closed, the job goes on drawing, and the line stays shut
until it has ended by itself. We never end it, and it stands apart from us, so that whoever ends us with all we have started
does not reach it: a program that dies in the middle of a launch can take the driver with it."""
import os
import shutil

from greenlight.disk import Refusal
from greenlight.queue.priority import Lift

if os.name == 'nt':
    from greenlight.queue.job_on_windows import start_apart
else:
    from greenlight.queue.job_elsewhere import start_apart


def run(command, environment, locks=(), folder=None, say=lambda words: None):
    """Its exit code"""
    program = shutil.which(command[0]) or command[0]
    try:
        job = start_apart([program, *command[1:]], environment, folder, [lock.f.fileno() for lock in locks if lock and lock.f])
    except FileNotFoundError:
        raise Refusal(f'There is no program {command[0]}.') from None
    lift = Lift(job.handle)
    while True:
        lift.up()
        try:
            if (code := job.wait(1)) is not None:
                return code
        except KeyboardInterrupt:
            say(f'The job goes on until it ends by itself (process {job.process}); the line stays shut until then.')
