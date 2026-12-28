"""The room: how a turn is written and who was called (docs/formats/room-talk.md)."""
import re

TURN = re.compile(r'^\*\*(\d\d:\d\d) ([\w-]+):\*\* (.*)$')
CALL = re.compile(r'(?:^|[.!?] )((?:[a-z][\w-]*)(?:, [a-z][\w-]*)*): ')
SHOWN = re.compile(r'[\w./-]+\.(?:png|jpg|jpeg|webp|gif|mp4|webm|mov|mkv|wav|flac|mp3|ogg)\b')
MOST_WORDS = 120


def turn(clock, who, words):
    return f'**{clock} {who}:** {words}\n\n'


def turns(text):
    return [(m[1], m[2], m[3]) for m in map(TURN.match, text.split('\n')) if m]


def trade(name):
    """`light-2` is a second maker of `light`"""
    return re.sub(r'-\d+$', '', name)


def called(words):
    return {name for m in CALL.finditer(words) for name in m[1].split(', ')}


def speaks_to(me, speaker, words):
    """Does this turn ask something of me? The director's words are for everybody."""
    if speaker == me:
        return False
    names = called(words)
    return speaker == 'director' or 'all' in names or bool(names & {me, trade(me)})


def shown(text):
    """The newest thing each voice has shown, in the order they first spoke."""
    out = {}
    for _, who, words in turns(text):
        if files := SHOWN.findall(words):
            out[who] = files[-1]
    return out
