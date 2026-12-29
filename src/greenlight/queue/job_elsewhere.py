"""Starts a job in a session of its own, on Linux and macOS: signals to our group, and the end of our terminal, do not reach it.
A job that is typed to stays in the terminal."""
import os
import subprocess


class start_apart:
    handle = None

    def __init__(self, command, environment, folder, files):
        self._job = subprocess.Popen(command, env=environment, cwd=folder, pass_fds=files, start_new_session=not os.isatty(0))
        self.process = self._job.pid

    def wait(self, seconds):
        """The exit code, or None"""
        try:
            return self._job.wait(seconds)
        except subprocess.TimeoutExpired:
            return None
