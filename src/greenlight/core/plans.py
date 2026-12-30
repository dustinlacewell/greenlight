"""The planned events as plain data (docs/formats/planned.md). When one is due is reckoned by the site alone."""
import re
from datetime import datetime

DAYS = ('monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday')
WORKDAYS = [1, 2, 3, 4, 5]
MOST_TITLE, MOST_WORDS, MOST = 120, 4000, 100     # the site keeps to the same (core/formats/planned.ts)


class NoTime(ValueError):
    """What was typed is no time an event can have"""


def clock(text):
    if not re.fullmatch(r'([01]\d|2[0-3]):[0-5]\d', text, re.ASCII):
        raise NoTime(f'`{text}` is no time of the day: 09:00')
    return text


def once(text, now):
    try:
        then = datetime.strptime(text, '%Y-%m-%d %H:%M')
    except ValueError:
        raise NoTime(f'`{text}` is no day and time: 2027-03-02 14:00') from None
    if then <= now:
        raise NoTime(f'{text} is over.')
    return {'every': 'once', 'on': then.strftime('%Y-%m-%d'), 'at': then.strftime('%H:%M')}


def hourly(minute):
    if not 0 <= minute < 60:
        raise NoTime('A minute is 0 to 59.')
    return {'every': 'hour', 'minute': minute}


def daily(text):
    return {'every': 'day', 'at': clock(text)}


def weekly(days, text):
    """days: `mon,thu`, whole names, or `workdays`"""
    given = [d.strip().lower() for d in days.split(',') if d.strip()]
    if given == ['workdays']:
        return {'every': 'week', 'days': WORKDAYS, 'at': clock(text)}
    found = {next((i for i, name in enumerate(DAYS, 1) if len(d) >= 3 and name.startswith(d)), None) for d in given}
    if not found or None in found:
        raise NoTime(f'`{days}` are no days of the week: mon,thu or workdays')
    return {'every': 'week', 'days': sorted(found), 'at': clock(text)}


def words(when):
    """As the site says it"""
    every = when['every']
    if every == 'once':
        return f'once, on {when["on"]} at {when["at"]}'
    if every == 'hour':
        minute = when['minute']
        return f'every hour, {minute} {"minute" if minute == 1 else "minutes"} past' if minute else 'every hour, on the hour'
    if every == 'day' or len(when['days']) == 7:
        return f'every day at {when["at"]}'
    if when['days'] == WORKDAYS:
        return f'Monday to Friday at {when["at"]}'
    names = [DAYS[d - 1].capitalize() for d in when['days']]
    return f'every {" and ".join(filter(None, [", ".join(names[:-1]), names[-1]]))} at {when["at"]}'


def line(event):
    """One event for `list`. None: it is no event we know how to read"""
    try:
        said = f'{event["id"]}  {event["title"]}: {words(event["when"])}'
        last = event.get('last')
        if event.get('paused'):
            said += '; paused'
        elif event['when']['every'] == 'once' and last and 'again' not in event:
            said += '; over'
        if last:
            why = last.get('why', 'no reason known')
            at = f' {datetime.fromtimestamp(event["again"] / 1000):%Y-%m-%d %H:%M}' if 'again' in event else ''
            how = {'done': 'done', 'handed': 'handed over', 'failed': f'broke off: {why}', 'again': f'broke off, comes again{at}: {why}'}[last['how']]
            said += f'; last {datetime.fromtimestamp(last["at"] / 1000):%Y-%m-%d %H:%M}, {how}{", late" if last.get("late") else ""}'
        return said + '\n' + '\n'.join('    ' + row for row in event['words'].split('\n'))
    except (KeyError, TypeError, IndexError, AttributeError, ValueError, OSError):
        return None
