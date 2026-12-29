"""Starts one job and is gone, so that the job is nobody's child (job_on_windows.py). Reads what to start as one line of JSON,
answers with its number, and stays until it is told that the number has been used."""
import json
import msvcrt
import os
import subprocess
import sys


def stream(handle):
    return subprocess.DEVNULL if handle is None else msvcrt.open_osfhandle(handle, 0)


wanted = json.loads(sys.stdin.readline())
for lock in wanted['locks']:
    os.set_handle_inheritable(lock, True)
try:
    job = subprocess.Popen(wanted['command'], cwd=wanted['folder'], creationflags=wanted['flags'],
                           startupinfo=subprocess.STARTUPINFO(lpAttributeList={'handle_list': wanted['locks']}),
                           **{name: stream(h) for name, h in zip(('stdin', 'stdout', 'stderr'), wanted['streams'])})
    answer = {'process': job.pid}
except OSError as no:
    answer = {'error': str(no), 'number': no.winerror or 0}
print(json.dumps(answer), flush=True)
sys.stdin.readline()
os._exit(0)
