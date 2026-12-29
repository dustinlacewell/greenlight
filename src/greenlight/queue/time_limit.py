"""Does a `timeout` stand round us? It would cut the job off on the card, in the middle of a launch. It knows nothing of a line:
its clock runs while we wait."""
import os
from pathlib import Path

DEEPEST = 40


def stands_round_us():
    return 'timeout' in _names_above()


def _names_above():
    """The programs that started us, one above the other. Empty where nobody can tell."""
    parents, names, seen = _everybody(), [], set()
    process = os.getpid()
    while process in parents and process not in seen and len(seen) < DEEPEST:
        seen.add(process)
        process, name = parents[process]
        names.append(name)
    return names[1:]


if os.name == 'nt':
    import ctypes
    from ctypes import wintypes

    ALL_PROGRAMS = 2

    class _Entry(ctypes.Structure):
        """learn.microsoft.com/windows/win32/api/tlhelp32/ns-tlhelp32-processentry32w"""
        _fields_ = [('size', wintypes.DWORD), ('usage', wintypes.DWORD), ('process', wintypes.DWORD), ('heap', ctypes.c_size_t),
                    ('module', wintypes.DWORD), ('threads', wintypes.DWORD), ('parent', wintypes.DWORD), ('priority', wintypes.LONG),
                    ('flags', wintypes.DWORD), ('name', wintypes.WCHAR * 260)]

    def _everybody():
        """{process: (its parent, its name)}"""
        system = ctypes.WinDLL('kernel32')
        system.CreateToolhelp32Snapshot.restype = wintypes.HANDLE
        for call in (system.Process32FirstW, system.Process32NextW, system.CloseHandle):
            call.argtypes = [wintypes.HANDLE, ctypes.POINTER(_Entry)][:1 if call is system.CloseHandle else 2]
        look, entry, out = system.CreateToolhelp32Snapshot(ALL_PROGRAMS, 0), _Entry(ctypes.sizeof(_Entry)), {}
        more = system.Process32FirstW(look, ctypes.byref(entry))
        while more:
            out[entry.process] = entry.parent, entry.name.lower().removesuffix('.exe')
            more = system.Process32NextW(look, ctypes.byref(entry))
        system.CloseHandle(look)
        return out
else:
    def _everybody():
        out = {}
        for stat in Path('/proc').glob('[0-9]*/stat'):
            try:
                before, _, after = stat.read_text().rpartition(')')
            except OSError:
                continue
            process, _, name = before.partition(' (')
            out[int(process)] = int(after.split()[1]), name
        return out
