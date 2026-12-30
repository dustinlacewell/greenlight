"""The lines the site writes for an answer on options, read again (docs/formats/notes.md; the site's twin is
core/formats/answers.ts)."""
import re

TOOK = 'Took back: '
_PICKED = r'Picked options? [1-9](?:,? (?:and )?[1-9])* of [1-9]\b'
_DECIDES = [re.compile(form, re.ASCII) for form in (_PICKED, r'None of the [1-9]\b', r'Judged [1-9] options: ', r'About the [1-9] options: ')]
# a single pick is told by the timeline, which names the picked file
_SETTLES = [re.compile(r'Picked options ', re.ASCII), *_DECIDES[1:]]
_IN_WORDS = re.compile(r'Answered (?:".*" )?(?:in words, picked nothing: |with a picture, picked nothing$)')
_BY_DRAWING = re.compile(r'Answered (?:".*" )?with a drawing, picked nothing(?:: |$)')


def decides(words):
    """The line closes a choice: nothing more is asked about these options."""
    return any(form.match(words) for form in _DECIDES)


def in_words(words):
    return bool(_IN_WORDS.match(words))


def by_drawing(words):
    return bool(_BY_DRAWING.match(words))


def standing(lines):
    """The last line that stands among the notes on one shot since its options were shown, oldest first."""
    stands = []
    for words in lines:
        if words.startswith(TOOK):
            stands = stands[:-1]
        elif decides(words):
            stands.append(words)
    return stands[-1] if stands else ''


def settles(line):
    """The standing line alone says that the choice is over."""
    return any(form.match(line) for form in _SETTLES)


def taken_back(lines):
    return {words[len(TOOK):] for words in lines if words.startswith(TOOK)}
