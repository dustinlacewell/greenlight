"""Which paths in a program lead to living code, that others may change while the program waits or runs, and which of them can be
led into a frozen copy. Pure: text in, text out; what lies on the disk is asked of `disk`.

    disk.kind(way)          'file', 'folder' or None. A way starts at the top of the production and has forward strokes
    disk.has_code(way)      does code lie in this folder?   disk.code_below(way): in it or below it?
    disk.bring(way, tree)   copies the code of a folder (tree: and all below). False: that is too much

Kept free of all other modules, because the watch in the running job loads this file by itself (frozen/usercustomize.py)."""
import ast
import io
import re
import tokenize

CODE = ('.py', '.cu', '.cuh', '.h', '.hh', '.hpp', '.c', '.cc', '.cpp', '.cl', '.glsl', '.vert', '.frag', '.comp', '.hlsl', '.wgsl', '.metal', '.osl',
        '.js', '.mjs', '.ts', '.lua', '.sh', '.json', '.csv', '.toml', '.yaml', '.yml', '.ini', '.txt')
SCANNED = ('.py', '.cu', '.cuh', '.h', '.hh', '.hpp', '.c', '.cc', '.cpp', '.cl')
HOLE = re.compile(r'[%{*?$<]')
WAY = r'''[^'"`\s,;)\]]*'''
LEAVE, LEAD, REFUSE = 'leave', 'lead', 'refuse'


class Living:
    """living: folders with code that others change; empty: all but `free`. free: folders and files anybody may read in full,
    like results, caches, and releases that nobody changes. code: endings that count as code besides CODE"""

    def __init__(self, living, free, code=()):
        self.living, self.free, self.code = _folders(living), _folders(free), CODE + tuple(code)

    def is_living(self, way):
        way = way.lower().strip('/') + '/'
        return not way.startswith(self.free) and (not self.living or way.startswith(self.living) or any(f.startswith(way) for f in self.living))

    def is_code(self, way):
        return way.lower().endswith(self.code)

    def judge(self, way, disk):
        """(LEAVE | LEAD | REFUSE, why). LEAD: the folder it needs has been brought"""
        way = re.sub(r'[\\/]+', '/', way)
        if not way.strip('/') or not self.is_living(way):
            return LEAVE, ''
        if '..' in way.split('/'):
            return REFUSE, 'nobody can tell where `..` ends'
        hole = HOLE.search(way)
        return self._with_a_hole(way[:hole.start()], way[hole.start():], disk) if hole else self._whole(way.rstrip('.:').rstrip('/'), disk)

    def _whole(self, way, disk):
        kind = disk.kind(way)
        if kind == 'folder':
            return self._folder(way, disk)
        if not self.is_code(way):
            return (LEAVE, '') if kind or '.' in way.rsplit('/', 1)[-1] and disk.kind(_above(way)) else (REFUSE, 'there is no such folder')
        if not kind:
            return REFUSE, 'there is no such file'
        return (LEAD, '') if disk.bring(_above(way), False) else (REFUSE, 'there is too much beside it to be copied')

    def _with_a_hole(self, sure, rest, disk):
        folder, ending = _above(sure), re.search(r'\.\w+$', rest)
        if ending and not self.is_code(rest):
            return LEAVE, ''
        if disk.kind(folder) != 'folder':
            return REFUSE, 'there is no such folder'
        if ending and not disk.code_below(folder):
            return REFUSE, 'no such file lies there'
        return self._folder(folder, disk)

    @staticmethod
    def _folder(way, disk):
        if not disk.code_below(way):
            return LEAVE, ''        # only pictures, sound and tables: results
        if disk.bring(way, True) or disk.has_code(way) and disk.bring(way, False):
            return LEAD, ''
        return REFUSE, 'it holds too much code to be copied'


def _folders(names):
    return tuple(n.lower().replace('\\', '/').strip('/') + '/' for n in names if n.strip('/'))


def _above(way):
    return way.rpartition('/')[0]


def top_pattern(top):
    """The top of the production in all the ways one writes it: C:/film, c:\\film, C:\\\\film, /c/film, /mnt/c/film; with the strokes behind it"""
    top = str(top).replace('\\', '/').rstrip('/')
    drive, colon, rest = top.partition(':')
    stroke = r'(?:/|\\{1,2})'
    if not colon:
        return re.escape(top) + r'(?![\w.-])/*'
    return rf'(?:(?<![\w]){drive}:|(?<![\w.])/(?:mnt/)?{drive})' + ''.join(stroke + re.escape(part) for part in rest.strip('/').split('/')) + rf'(?![\w.-]){stroke}*'


def silent(text):
    """[(start, end)] of the comments and the free standing texts of a Python program: nothing in there is ever opened"""
    starts, at = [0], 0
    for row in text.split('\n'):
        at += len(row) + 1
        starts.append(at)
    out = []
    try:
        for t in tokenize.generate_tokens(io.StringIO(text).readline):
            if t.type == tokenize.COMMENT:
                out.append((starts[t.start[0] - 1] + t.start[1], starts[t.end[0] - 1] + t.end[1]))
        for node in ast.walk(ast.parse(text)):
            if isinstance(node, ast.Expr) and isinstance(node.value, ast.Constant) and isinstance(node.value.value, str):
                out.append((starts[node.lineno - 1], starts[node.end_lineno - 1] + node.end_col_offset))
    except (SyntaxError, ValueError, tokenize.TokenError):
        return []
    return out


class Leader:
    """Leads the paths of one program after the other into a copy"""

    def __init__(self, top, copy, living, disk):
        self.living, self.disk, self.copy = living, disk, copy.replace('\\', '/').rstrip('/') + '/'
        top = top_pattern(top)
        self.full = re.compile(rf'{top}({WAY})', re.I)
        self.names = re.compile(rf'''^[ \t]*(\w+)\s*=[^\n#]*?(['"]){top}\2''', re.I | re.M)
        self.known = set()       # names that mean the top, from all files so far

    def learn(self, text):
        self.known |= {m[1] for m in self.names.finditer(text)}

    def lead(self, text, python):
        """(the new text, [(line, what it says, why)] of what still leads to living code)"""
        quiet = silent(text) if python else []
        refused, own = [], {m[1] for m in self.names.finditer(text)} if python else set()
        names = own | {n for m in re.finditer(r'^[ \t]*from\s+[\w.]+\s+import\s+([^\n#]+)', text, re.M) for n in re.findall(r'\w+', m[1]) if n in self.known} if python else ()
        changes = {}

        def look(m, start, end, new, way, given=None):
            """The part from start to end becomes `new` when the way can be led"""
            if any(a <= m.start() < b for a, b in quiet) or start in changes:
                return
            what, why = self.living.judge(way, self.disk)
            if what == LEAD:
                changes[start] = end, new
            elif what == REFUSE:
                refused.append((text.count('\n', 0, m.start()) + 1, given or m[0], why))
        for m in self.full.finditer(text):
            look(m, m.start(), m.start(1), self.copy, m[1])
        for name in names:
            for m in re.finditer(rf'''\b({name})\s*\+\s*[rRfFbBuU]*['"]({WAY})''', text):
                look(m, *m.span(1), repr(self.copy), m[2])
            for m in re.finditer(rf'''(\{{{name}\}})({WAY})''', text):
                look(m, *m.span(1), self.copy, m[2])
            for m in re.finditer(rf'''\bjoin\(\s*({name})\s*((?:,\s*['"][^'"]*['"]\s*)+)''', text):
                look(m, *m.span(1), repr(self.copy), '/'.join(re.findall(r'''['"]([^'"]*)['"]''', m[2])))
            for m in re.finditer(rf'''(?<![\w)\]])({name})\s*((?:/\s*['"][^'"]*['"]\s*)+)''', text):
                look(m, *m.span(1), f'__import__("pathlib").Path({self.copy!r})', '/'.join(re.findall(r'''['"]([^'"]*)['"]''', m[2])))
        if python:
            for m in re.finditer(r'''(?:\bopen\(|\bPath\(|\bsys\.path\.append\(|\bsys\.path\.insert\(\s*\d+\s*,)\s*[rRfFuU]*['"]()([\w][^'"`\s,;)\]]*)''', text):
                way = m[2].replace('\\', '/')
                if not re.match(r'\w:', way) and self.disk.kind(HOLE.split(way)[0].rstrip('/').partition('/')[0]) == 'folder':
                    look(m, *m.span(1), self.copy, m[2])
        for start in sorted(changes, reverse=True):
            end, new = changes[start]
            text = text[:start] + new + text[end:]
        return text, sorted(refused)
