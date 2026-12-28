"""The page of strangers beside a film: what is still missing before it may be shown."""
from greenlight.core import sight
from greenlight.disk import mark, read
from greenlight.production import FILMS


def page_of(path):
    return path.with_suffix('.seen.md')


def shut(production, path, name):
    """One sentence that says why this may not go to the patron; '' when it may. Only films need strangers."""
    if path.suffix.lower() not in FILMS:
        return ''
    text = read(page_of(path))
    reason = sight.shut(text, mark(path) if path.is_file() else '')
    return f'{reason} Next: greenlight first-sight {name}' if reason else ''
