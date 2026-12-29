"""The time as all pages write it: 2027-03-02 14:05, local time."""
import re
from datetime import datetime, timedelta

STAMP = '%Y-%m-%d %H:%M'
DAY = '%Y-%m-%d'


def stamp(moment):
    return moment.strftime(STAMP)


def when(text, now):
    """Reads a time; one without a year is the newest such day; a job may be planned up to a day ahead. None: this is no time."""
    text = text.strip()
    try:
        if re.fullmatch(r'\d\d-\d\d \d\d:\d\d', text):
            moment = datetime.strptime(f'{now.year}-{text}', STAMP)
            return moment if moment <= now + timedelta(days=1) else moment.replace(year=now.year - 1)
        return datetime.strptime(text, STAMP)
    except ValueError:
        return None


def minutes_between(earlier, later):
    return int((later - earlier).total_seconds() // 60)
