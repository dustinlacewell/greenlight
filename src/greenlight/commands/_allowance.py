"""What the site last heard of the plan's tokens (docs/formats/allowance.md)."""
import json
import math
from collections import namedtuple
from datetime import datetime

from greenlight.core import pace
from greenlight.disk import read

Allowance = namedtuple('Allowance', 'at week five')     # five: None while none run
Used = namedtuple('Used', 'used resets')


def _time(ms):
    return datetime.fromtimestamp(ms / 1000)


def _used(given, now):
    """Nothing once it is reset: the number belongs to the old one."""
    used, resets = float(given['used']), _time(given['resets'])
    return Used(used, resets) if math.isfinite(used) and resets > now else None


def allowance(production):
    """Nothing where the site never wrote it, or 20 minutes ago or more."""
    now = production.clock()
    try:
        given = json.loads(read(production.own_cache / 'allowance.json'))
        at, week = _time(given['at']), _used(given['week'], now)
        five = _used(given['five'], now) if given.get('five') else None
    except (ValueError, KeyError, TypeError, AttributeError, OverflowError, OSError):
        return None
    return Allowance(at, week, five) if week and abs(now - at) <= pace.OLD else None
