"""Planned events: the site hands the director its own words at a time, once or again and again.

    greenlight plan add "Look at the night's renders" "Open what came in and tell the patron the best." --daily 09:00
    greenlight plan list
    greenlight plan change ID --weekly mon,thu 10:30
    greenlight plan pause ID          and to go on: greenlight plan pause ID --off
    greenlight plan drop ID

When: one of
    --once "2027-03-02 14:00"     --hourly 15 (minutes past the hour)
    --daily 09:00                 --weekly mon,thu 09:00   (or: workdays 09:00)

The times are those of this computer's clock. The site must run; what was missed while it was off is handed over once.
Write an event down when the patron asks for it in the talk, in words you will understand without the talk. Only the patron
and the director plan. The hour check stands in greenlight.json (director.hour)."""
import json
import os
import secrets

from greenlight.commands._who_plans import is_a_maker
from greenlight.core import plans
from greenlight.disk import Format, Refusal, change_page, read


def arguments(parser):
    parser.add_argument('does', choices=('add', 'list', 'change', 'pause', 'drop'))
    parser.add_argument('what', nargs='?', help='add: the title; else the ID')
    parser.add_argument('words', nargs='?', help='add: what the director should do')
    when = parser.add_mutually_exclusive_group()
    when.add_argument('--once', metavar='"DAY TIME"')
    when.add_argument('--hourly', metavar='MINUTE', type=int, nargs='?', const=0)
    when.add_argument('--daily', metavar='TIME')
    when.add_argument('--weekly', metavar=('DAYS', 'TIME'), nargs=2)
    parser.add_argument('--title', help='change: another title')
    parser.add_argument('--words', dest='new_words', help='change: other words')
    parser.add_argument('--off', action='store_true', help='pause: it goes on')


def run(production, args):
    page = production.own_cache / 'director/planned.json'
    if args.does == 'list':
        return show(production, events_in(read(page)))
    if is_a_maker(production, os.environ):
        raise Refusal('Only the patron or the director plans. Say in your report what should happen, and when.')
    if not args.what:
        raise Refusal('greenlight plan add "TITLE" "WHAT TO DO" --daily 09:00' if args.does == 'add' else f'greenlight plan {args.does} ID. The IDs: greenlight plan list')
    if args.off and args.does != 'pause':
        raise Refusal('--off belongs to `greenlight plan pause ID`.')
    now = production.clock()
    when = time_in(args, now)
    change = {'add': add, 'change': alter, 'pause': pause, 'drop': drop}[args.does]
    said = []

    def anew(events):
        changed, line = change(events, args, when, int(now.timestamp() * 1000))
        said.append(line)
        return changed
    change_page(page, PLANS, anew)
    print(said[0])


def events_in(text):
    """A page that cannot be read is never taken for an empty one."""
    if not text:
        return []
    try:
        events = json.loads(text)['events']
        if isinstance(events, list):
            return events
    except (ValueError, KeyError, TypeError):
        pass
    raise Refusal('cache/greenlight/director/planned.json cannot be read. Look at it: nothing was changed.')


PLANS = Format(events_in, lambda events: json.dumps({'events': events}, ensure_ascii=False, indent=1) + '\n')


def time_in(args, now):
    try:
        if args.once is not None:
            return plans.once(args.once, now)
        if args.hourly is not None:
            return plans.hourly(args.hourly)
        if args.daily is not None:
            return plans.daily(args.daily)
        return plans.weekly(*args.weekly) if args.weekly else None
    except plans.NoTime as no:
        raise Refusal(str(no)) from None


def checked(text, most, what):
    text = (text or '').strip()
    if not text:
        raise Refusal(f'{what} is missing: greenlight plan add "TITLE" "WHAT TO DO" --daily 09:00')
    if len(text) > most:
        raise Refusal(f'{what} is longer than {most} signs.')
    return text


def title(text):
    return checked(' '.join((text or '').split()), plans.MOST_TITLE, 'The title')


def words(text):
    return checked(text, plans.MOST_WORDS, 'What the director should do')


def add(events, args, when, now):
    if not when:
        raise Refusal('When? --once "2027-03-02 14:00", --hourly 15, --daily 09:00 or --weekly mon,thu 09:00')
    if len(events) >= plans.MOST:
        raise Refusal(f'More than {plans.MOST} events cannot be planned.')
    event = {'id': f'p-{secrets.token_hex(4)}', 'title': title(args.what), 'words': words(args.words), 'when': when, 'from': now}
    return [*events, event], f'Planned as {event["id"]}: {event["title"]}, {plans.words(when)}.'


def one(events, name):
    found = next((e for e in events if isinstance(e, dict) and e.get('id') == name), None)
    if not found:
        raise Refusal(f'No event `{name}` is planned. greenlight plan list')
    return found


def with_new(events, old, new):
    return [new if e is old else e for e in events]


def fresh(event):
    """Without the second try after a turn that broke off"""
    return {k: v for k, v in event.items() if k not in ('again', 'tried')}


def alter(events, args, when, now):
    old = one(events, args.what)
    if args.words is not None:
        raise Refusal('Say what changes: --title "...", --words "..." or a time.')
    new = dict(old)
    if args.title is not None:
        new['title'] = title(args.title)
    if args.new_words is not None:
        new['words'] = words(args.new_words)
    if when:
        new = fresh(new) | {'when': when, 'from': now}
    if new == old:
        raise Refusal('Say what changes: --title "...", --words "..." or a time.')
    return with_new(events, old, new), f'Changed: {plans.line(new) or new["id"]}'


def pause(events, args, when, now):
    old = one(events, args.what)
    if bool(old.get('paused')) != args.off:
        return events, 'It goes on already.' if args.off else 'It is paused already.'
    # What was missed meanwhile is not made up for.
    kept = fresh(old) if args.off and old.get('again', now) <= now else old
    new = {k: v for k, v in kept.items() if k != 'paused'} | ({'from': now} if args.off else {'paused': True})
    return with_new(events, old, new), f'{"Goes on" if args.off else "Paused"}: {new.get("title")}'


def drop(events, args, when, now):
    old = one(events, args.what)
    return [e for e in events if e is not old], f'Dropped: {old.get("title")}'


def show(production, events):
    if page := (production.settings.get('director') or {}).get('hour'):
        print(f'hour  The hour check: every hour, the page {page} (director.hour in greenlight.json)')
    lines = [line for line in map(plans.line, events) if line]
    print(*lines or ['Nothing else is planned.' if page else 'Nothing is planned.'], sep='\n')
