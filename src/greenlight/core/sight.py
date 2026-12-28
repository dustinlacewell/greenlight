"""First sight: do strangers who were told nothing say what we meant? (docs/formats/first-sight.md)"""
import re

LONGEST = 40


def line(page, key):
    m = re.search(rf'^- {re.escape(key)}: (.*)$', page.split('\n## ')[0], re.M)
    return m[1].strip() if m else ''


def put(page, key, value):
    """The page with this line set, among the lines above the first stranger."""
    top, cut, rest = page.partition('\n## ')
    new = f'- {key}: {value}'
    if line(page, key):
        top = re.sub(rf'^- {re.escape(key)}: .*$', lambda _: new, top, flags=re.M)
    else:
        top = top.rstrip('\n') + '\n' + new + '\n'
    return top + cut + rest


def begun_anew(page):
    """What we meant stays; the strangers of another film go."""
    page = page.split('\n## ')[0]
    return re.sub(r'^- (film|verdict|nobody saw|goes all the same): .*\n?', '', page, flags=re.M).rstrip('\n') + '\n'


def strangers(page):
    blocks = re.split(r'^## ', page, flags=re.M)[1:]
    return [b.split('\n', 1)[1].strip() for b in blocks if b.startswith('Stranger ')]


def with_answer(page, title, words):
    words = re.sub(r'^#+ *', '', words.strip(), flags=re.M)
    return page.rstrip('\n') + f'\n\n## {title}\n{words}\n'


def film_mark(page):
    return (line(page, 'film').split() or [''])[-1]


def reader_says(text):
    """(same | partly | no, what nobody saw) from the last lines of the reader who compared, or None"""
    word = re.search(r'^\W*WORD\W+(same|partly|no)\b', text, re.M | re.I)
    lost = re.search(r'^\W*NOBODY SAW\W+(.*)$', text, re.M | re.I)
    return (word[1].lower(), lost[1].strip()) if word and lost else None


def shut(page, mark):
    """Why this film may not be shown yet; '' when it may."""
    verdict, lost = line(page, 'verdict'), line(page, 'nobody saw')
    if not page or not verdict:
        return 'No stranger has said what happens in this film.'
    if film_mark(page) != mark:
        return 'The film is another one than the strangers saw.'
    if verdict == 'no':
        return f'Strangers do not see what we meant (nobody saw: {lost}). Change the film.'
    if verdict == 'partly' and not line(page, 'goes all the same'):
        return f'Strangers saw only a part (nobody saw: {lost}). Change the film, or say why it goes all the same.'
    return ''
