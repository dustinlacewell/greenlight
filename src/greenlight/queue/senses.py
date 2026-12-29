"""What Presence asks: WHEN mouse or keyboard were last touched, HOW LOUD the loudspeaker is, how hot the card is. Never what was
touched or what is played. On other systems than Windows the first two can't be known, and that raises an error: somebody is there."""
import ctypes
import os


def untouched():
    """Seconds since the last touch in this session (learn.microsoft.com/windows/win32/api/winuser/nf-winuser-getlastinputinfo)"""
    if os.name != 'nt':
        raise OSError('nobody can tell')

    class Info(ctypes.Structure):
        _fields_ = [('size', ctypes.c_uint), ('tick', ctypes.c_uint)]
    info = Info(ctypes.sizeof(Info), 0)
    if not ctypes.windll.user32.GetLastInputInfo(ctypes.byref(info)):
        raise OSError('Windows does not say')
    since = (ctypes.windll.kernel32.GetTickCount() - info.tick) & 0xffffffff
    return 0. if since > 0xf0000000 else since / 1000      # the tick of a touch may lie a little after now


class Loudspeaker:
    """The level of what is played now: IMMDeviceEnumerator, the default device, IAudioMeterInformation.GetPeakValue
    (learn.microsoft.com/windows/win32/api/endpointvolume/nn-endpointvolume-iaudiometerinformation)"""
    ENUMERATOR, ENUMERATORS = 'BCDE0395-E52F-467C-8E3D-C4579291692E', 'A95664D2-9614-4F35-A746-DE8DB63617E6'
    METER = 'C02216F6-8C67-4B5B-9D00-D008E73E0064'
    ALL_CONTEXTS, WHAT_IS_PLAYED, FOR_FILMS = 23, 0, 1
    GET_DEFAULT, ACTIVATE, PEAK = 4, 3, 3       # the places of the three functions in their tables

    def __init__(self):
        self.meter = None

    def __call__(self):
        self.meter = self.meter or self._find()
        level = ctypes.c_float()
        self._call(self.meter, self.PEAK, [ctypes.POINTER(ctypes.c_float)], ctypes.byref(level))
        return level.value

    def _find(self):
        ctypes.WinDLL('ole32').CoInitializeEx(None, 0)
        pointer = ctypes.POINTER(ctypes.c_void_p)
        finder, device, meter = ctypes.c_void_p(), ctypes.c_void_p(), ctypes.c_void_p()
        ctypes.OleDLL('ole32').CoCreateInstance(_guid(self.ENUMERATOR), None, self.ALL_CONTEXTS, _guid(self.ENUMERATORS), ctypes.byref(finder))
        self._call(finder, self.GET_DEFAULT, [ctypes.c_int, ctypes.c_int, pointer], self.WHAT_IS_PLAYED, self.FOR_FILMS, ctypes.byref(device))
        self._call(device, self.ACTIVATE, [ctypes.c_void_p, ctypes.c_int, ctypes.c_void_p, pointer], _guid(self.METER), self.ALL_CONTEXTS, None, ctypes.byref(meter))
        return meter

    @staticmethod
    def _call(thing, place, kinds, *given):
        table = ctypes.cast(ctypes.cast(thing, ctypes.POINTER(ctypes.c_void_p))[0], ctypes.POINTER(ctypes.c_void_p))
        ctypes.WINFUNCTYPE(ctypes.HRESULT, ctypes.c_void_p, *kinds)(table[place])(thing, *given)


def _guid(text):
    import uuid
    return (ctypes.c_ubyte * 16).from_buffer_copy(uuid.UUID(text).bytes_le)


class Heat:
    """Degrees of the first card, from NVIDIA's driver library (docs.nvidia.com/deploy/nvml-api/api/group__nvmlDeviceQueries.html, nvmlDeviceGetTemperature)"""
    CORE = 0

    def __init__(self):
        self.driver = self.card = None

    def __call__(self):
        if self.driver is None:
            driver, card = ctypes.CDLL('nvml.dll' if os.name == 'nt' else 'libnvidia-ml.so.1'), ctypes.c_void_p()
            _well(driver.nvmlInit_v2())
            _well(driver.nvmlDeviceGetHandleByIndex_v2(0, ctypes.byref(card)))
            self.driver, self.card = driver, card
        degrees = ctypes.c_uint()
        _well(self.driver.nvmlDeviceGetTemperature(self.card, self.CORE, ctypes.byref(degrees)))
        return degrees.value


def _well(answer):
    if answer:
        raise OSError(f'the driver says {answer}')
