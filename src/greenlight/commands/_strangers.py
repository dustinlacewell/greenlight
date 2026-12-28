"""The words strangers and the reader are handed. They lie in a file, so that nobody can shade them on the way."""
import tempfile
from pathlib import Path

from greenlight.core import sight
from greenlight.disk import write
from greenlight.video.sheet import sheets_of

STRANGER = '''You see stills of a short film, twelve on each sheet, in order: left to right, then the next row. You were told nothing about it, and that is on purpose. Look at every file, and at nothing else on this computer.

{files}

Answer in plain words, from what you see:
1. What happens in this film? Tell it from beginning to end, as you would to a friend. Three to six sentences.
2. What is it about, or what is it for? One sentence. If you don't know, say so.
3. Where were you lost, and where did you want to look away? Give the seconds.
4. What did you see that did not seem to belong?
5. Which moment stays with you?'''

READER = '''Somebody made a film and meant one thing with it. People who were told nothing said what they saw. Compare by meaning, not by words. Be strict: what must be guessed was not seen.

MEANT: {meant}

{answers}

Say for each person what they saw of it and what they missed. Then end with exactly these two lines:
WORD: same, partly or no   (same: nearly everybody says what was meant; partly: an important part was missed; no: they tell another story)
NOBODY SAW: what no one saw, or "nothing" '''

ONE = '''You were told nothing about this picture, and that is on purpose. Look at {files} and at nothing else on this computer. Then answer in plain words: What is this? What is it made of, and how large is it? Where does your eye go first, and where next? What is wrong with it?'''


def hand(who, text, folder=None):
    page = Path(folder or tempfile.mkdtemp(prefix='look-')) / 'read-me.txt'
    write(page, text + '\n')
    return (f'Ask {who}, who has read nothing of this production, with these words and not one more:\n'
            f'    Read {page.as_posix()} and do exactly what it says. It is the whole of your task.')


def ask_strangers(film, how_many, name):
    folder = tempfile.mkdtemp(prefix='look-')
    files = '\n'.join(f'{path.as_posix()}  ({times})' for path, times in sheets_of(film, folder))
    return (hand(f'{how_many} strangers, each alone', STRANGER.format(files=files), folder) +
            f'\nThen each answer, whole: greenlight first-sight {name} said ANSWER.txt')


def ask_reader(page, call):
    answers = '\n\n'.join(f'PERSON {k}\n{a}' for k, a in enumerate(sight.strangers(page), 1))
    return (hand('one more stranger, the reader', READER.format(meant=sight.line(page, 'meant'), answers=answers)) +
            f'\nThen: {call} judged ANSWER.txt')


def ask_one(picture):
    return hand('one stranger', ONE.format(files=Path(picture).as_posix()), Path(picture).parent)
