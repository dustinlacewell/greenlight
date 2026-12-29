"""The words strangers and the reader are handed. They lie in a file, so that nobody can shade them on the way."""
import re
import sys
import tempfile
from pathlib import Path

from greenlight.core import sight
from greenlight.disk import Refusal, read, write
from greenlight.video.sheet import sheets_of, sound_of

STRANGER = '''You see stills of a short film, twelve on each sheet, in order: left to right, then the next row. The last file tells you what you would hear. You were told nothing about it, and that is on purpose. Look at every file, and at nothing else on this computer.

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


DEFAULT = {'Stranger': STRANGER, 'Reader': READER, 'First sheet': ONE,
           'How to ask': 'a fresh agent, or a person, who has read nothing of this production and is handed none of its memory'}


def words(production, kind):
    """The words of this production, when `production/checks/strangers.md` has a part `## Stranger` and so on; else ours."""
    own = read(production.craft_pages('production', 'checks').get('strangers.md', ''))
    found = re.search(rf'^## {kind}\n(.*?)(?=^## |\Z)', own, re.M | re.S)
    return found[1].strip() if found else DEFAULT[kind]


def filled(text, **parts):
    """Only the names we know are filled in: the words of a production may hold other brackets."""
    for name, part in parts.items():
        text = text.replace('{' + name + '}', part)
    return text


def hand(production, how_many, text, folder=None):
    page = Path(folder or tempfile.mkdtemp(prefix='look-')) / 'read-me.txt'
    write(page, text + '\n')
    return (f'Ask {how_many}: {words(production, "How to ask")}. With these words and not one more:\n'
            f'    Read {page.as_posix()} and do exactly what it says. It is the whole of your task.')


def ask_strangers(production, film, how_many, name):
    folder = Path(tempfile.mkdtemp(prefix='look-'))
    files = [f'{path.as_posix()}  (twelve moments, {times})' for path, times in sheets_of(film, folder)]
    write(folder / 'sound.txt', 'What one hears in the film:\n' + '\n'.join(sound_of(film)) + '\n')
    files.append(f'{(folder / "sound.txt").as_posix()}  (the sound, in words)')
    return (hand(production, f'{how_many} strangers, each alone', filled(words(production, 'Stranger'), files='\n'.join(files)), folder) +
            f'\nThen each answer, whole: greenlight first-sight {name} said ANSWER.txt')


def ask_reader(production, page, call):
    answers = '\n\n'.join(f'PERSON {k}\n{a}' for k, a in enumerate(sight.strangers(page), 1))
    return (hand(production, 'one more stranger, the reader', filled(words(production, 'Reader'), meant=sight.line(page, 'meant'), answers=answers)) +
            f'\nThen: {call} judged ANSWER.txt')


def ask_one(production, picture):
    return hand(production, 'one stranger', filled(words(production, 'First sheet'), files=Path(picture).as_posix()), Path(picture).parent)

def answer_from(source):
    text = sys.stdin.read() if source == '-' else read(source)
    if not text.strip():
        raise Refusal('There is no answer in it.')
    return text
