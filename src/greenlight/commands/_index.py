"""The index behind `greenlight find`, in the cache: made once, then only changed pages are cut anew. It can always be deleted."""
import contextlib
import sqlite3
from collections import Counter

from greenlight.core import passages, search
from greenlight.core.finds import Spot
from greenlight.disk import mark, read

TABLES = '''
create table made (by_rules text);
create table page (id integer primary key, path text unique, changed int, size int, words int, head_words int);
create table passage (id integer primary key, page int, line int, heading text, fault int, words int);
create table word (id integer primary key, word text unique);
create table in_passage (word int, text int, often int, primary key (word, text)) without rowid;
create table in_page (word int, text int, often int, primary key (word, text)) without rowid;
create table in_head (word int, text int, often int, primary key (word, text)) without rowid;
create index passages_of on passage (page);
'''
PATIENCE = 120      # seconds to wait while somebody else brings the index up to date


@contextlib.contextmanager
def up_to_date(production, files):
    """The index of `files` {name: path}, as an Index"""
    home = production.own_cache / 'find.sqlite'
    home.parent.mkdir(parents=True, exist_ok=True)
    book = sqlite3.connect(home, timeout=PATIENCE, isolation_level=None)
    try:
        refresh(book, dict(with_stat(files)))
        book.execute('begin')           # what we read now belongs together, whatever others write
        yield Index(book)
    finally:
        book.close()


def with_stat(files):
    for name, path in files.items():
        with contextlib.suppress(FileNotFoundError):        # somebody has just taken it away
            yield name, (path, path.stat())


def refresh(book, files):
    if not any(changes(book, files)):
        return
    book.execute('begin immediate')     # from here on alone; somebody may have done the work while we waited
    try:
        if rules_of(book) != RULES:
            for name, kind in book.execute("select name, type from sqlite_master where type = 'table'").fetchall():
                book.execute(f'drop table {name}')
            for statement in filter(str.strip, TABLES.split(';')):
                book.execute(statement)
            book.execute('insert into made values (?)', (RULES,))
        gone, new = changes(book, files)
        numbers = dict(book.execute('select word, id from word'))
        forget(book, gone)
        rows = {table: [] for table in ('in_passage', 'in_page', 'in_head')}
        for name in new:
            add(book, name, *files[name], numbers, rows)
        for table, its_rows in rows.items():        # in the order in which they lie: many times faster
            book.executemany(f'insert into {table} values (?, ?, ?)', sorted(its_rows))
        book.execute('commit')
    except BaseException:
        book.execute('rollback')
        raise


RULES = mark(passages.__file__) + mark(search.__file__)     # when the way of cutting changes, everything is cut anew


def rules_of(book):
    there = book.execute("select 1 from sqlite_master where name = 'made'").fetchone()
    return there and book.execute('select by_rules from made').fetchone()[0]


def changes(book, files):
    """(ids of pages that are gone or changed, names of pages that are new or changed)"""
    if rules_of(book) != RULES:
        return [], list(files)
    known = {name: (id_, changed, size) for id_, name, changed, size in book.execute('select id, path, changed, size from page')}
    same = {name for name, (_, stat) in files.items() if known.get(name, ())[1:] == (stat.st_mtime_ns, stat.st_size)}
    return [known[n][0] for n in known if n not in same], [n for n in files if n not in same]


def forget(book, pages):
    if not pages:
        return
    book.execute('create temp table gone (id integer primary key)')
    book.executemany('insert into gone values (?)', ((p,) for p in pages))
    book.execute('delete from in_passage where text in (select id from passage where page in (select id from gone))')
    for table, column in (('in_page', 'text'), ('in_head', 'text'), ('passage', 'page'), ('page', 'id')):
        book.execute(f'delete from {table} where {column} in (select id from gone)')
    book.execute('drop table gone')


def add(book, name, path, stat, numbers, rows):
    """Puts the page and its passages into the book, and what stands in them into `rows`"""
    page = passages.page(name, read(path))
    texts = [Counter(search.bare(f'{p.heading} {p.text}')) for p in page.passages]
    whole = sum(texts, Counter())
    folder_and_name = name.removesuffix('.md').removesuffix('/card').split('/')[-2:]
    head = Counter(search.bare(' '.join([*folder_and_name, page.title, page.what])))
    id_ = book.execute('insert into page (path, changed, size, words, head_words) values (?, ?, ?, ?, ?)',
                       (name, stat.st_mtime_ns, stat.st_size, whole.total(), head.total())).lastrowid
    new = [w for w in {**whole, **head} if w not in numbers]
    for word in new:
        numbers[word] = book.execute('insert into word (word) values (?)', (word,)).lastrowid
    for passage, count in zip(page.passages, texts):
        text = book.execute('insert into passage (page, line, heading, fault, words) values (?, ?, ?, ?, ?)',
                            (id_, passage.line, passage.heading, passage.fault, count.total())).lastrowid
        rows['in_passage'] += [(numbers[w], text, n) for w, n in count.items()]
    for table, count in (('in_page', whole), ('in_head', head)):
        rows[table] += [(numbers[w], id_, n) for w, n in count.items()]


class Index:
    def __init__(self, book):
        self.book = book

    def pages(self):
        """{number: name}"""
        return dict(self.book.execute('select id, path from page'))

    def spots(self):
        return {id_: Spot(page, line, heading, bool(fault)) for id_, page, line, heading, fault in self.book.execute('select id, page, line, heading, fault from passage order by id')}

    def in_passages(self, asked):
        return self._scores('in_passage', asked, 'select id, words from passage')

    def in_pages(self, asked):
        return self._scores('in_page', asked, 'select id, words from page')

    def in_heads(self, asked):
        """Heads are all short: their length says little"""
        return self._scores('in_head', asked, 'select id, head_words from page', b=.3)

    def standing(self, word, pages):
        """Does this word stand on one of these pages?"""
        return any(text in pages for text, _ in self._places('in_page', word))

    def _scores(self, table, asked, sizes, **more):
        sizes = dict(self.book.execute(sizes))
        mean = sum(sizes.values()) / max(1, len(sizes)) or 1
        return search.scores(asked, {w: self._places(table, w) for w in asked}, sizes, mean, **more)

    def _places(self, table, word):
        return self.book.execute(f'select text, often from {table} where word = (select id from word where word = ?)', (word,)).fetchall()
