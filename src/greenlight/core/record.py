"""The talks between a director and the makers, out of a session's lines (docs/formats/record.md).

A session is what Claude Code keeps of a conversation: one JSON object a line. Another harness needs a reader of its own
that gives the same Talk objects."""
import re
from collections import Counter
from dataclasses import dataclass, field
from datetime import datetime

MASKS = [
    (re.compile(r'\b(?:sk|pk|ghp|gho|xox[abp]|key)[-_][\w-]{12,}'), '(a code)'),
    (re.compile(r'\b[0-9a-fA-F]{32,}\b'), '(a code)'),
    (re.compile(r'\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b'), '(a code)'),
    (re.compile(r'\b(?=[\w-]*\d)(?=[\w-]*[A-Z])(?=[\w-]*[a-z])[\w-]{40,}\b'), '(a code)'),
    (re.compile(r'[\w.+-]+@[\w-]+(?:\.[\w-]+)+'), '(an address)'),
    (re.compile(r'(?:[A-Za-z]:[\\/]|/[a-z]/)Users[\\/][^\\/\s`"\']+|/home/[^/\s`"\']+|/Users/[^/\s`"\']+'), '(home)'),
]
STARTED = re.compile(r'agentId: (\w+)')
REPORT = re.compile(r'<agent-message from="(\w+)">\s*(.*?)</agent-message>', re.S)
WRAPPING = re.compile(r'^\[Subagent hand-back\].*?The report follows:\s*', re.S)


@dataclass
class Talk:
    title: str
    model: str
    said: list = field(default_factory=list)      # [(moment, 'director' | 'maker', words)]


def masked(text):
    for pattern, word in MASKS:
        text = pattern.sub(word, text)
    return text


def _moment(line):
    return datetime.fromisoformat(line['timestamp'].replace('Z', '+00:00')).astimezone()


def _text(content):
    if isinstance(content, str):
        return content
    return '\n'.join(b.get('text', '') for b in content or [] if isinstance(b, dict) and b.get('type') == 'text')


def talks(lines):
    """Every talk of one session, in the order they began. lines: decoded JSON objects"""
    asked, found, seen = {}, {}, set()
    for line in lines:
        content = (line.get('message') or {}).get('content')
        if line.get('isSidechain') or not content or not line.get('timestamp'):
            continue
        at = _moment(line)
        for block in content if isinstance(content, list) else [{'type': 'text', 'text': content}]:
            kind, given = block.get('type'), block.get('input') or {}
            if kind == 'tool_use' and block.get('name') in ('Agent', 'Task'):
                asked[block['id']] = (at, given)
            elif kind == 'tool_result' and block.get('tool_use_id') in asked:
                if m := STARTED.search(_text(block.get('content'))):
                    began, brief = asked.pop(block['tool_use_id'])
                    found[m[1]] = Talk(brief.get('description', 'A job'), brief.get('model', ''), [(began, 'director', brief.get('prompt', ''))])
            elif kind == 'tool_use' and block.get('name') == 'SendMessage' and given.get('to') in found:
                found[given['to']].said.append((at, 'director', given.get('message', '')))
            elif kind == 'text' and line.get('type') == 'user':
                for who, words in REPORT.findall(block['text']):
                    words = _unwrapped(words)
                    if who in found and (who, words) not in seen:
                        seen.add((who, words))
                        found[who].said.append((at, 'maker', words))
    return list(found.values())


def _unwrapped(words):
    words = WRAPPING.sub('', words.strip())
    return '\n'.join(line[2:] if line.startswith('  ') else line for line in words.split('\n')).strip()


def page_name(talk):
    slug = re.sub(r'[^a-z0-9]+', '-', masked(talk.title).lower()).strip('-')[:60] or 'a-job'
    return f'{talk.said[0][0]:%Y-%m-%d}/{talk.said[0][0]:%H%M}-{slug}.md'


def page(talk):
    title = masked(talk.title)
    said = ''.join(f'\n## {at:%H:%M} {"The director" if who == "director" else "The maker"}\n\n{masked(words.strip())}\n' for at, who, words in talk.said)
    return (f'---\nwhat: the whole talk between the director and a maker: {title}\nstate: raw\nbasis: recorded\n'
            f'from: written by greenlight record, word for word\n---\n# {title}\n{said}')


def works(words, names):
    """The pieces and departments named most often"""
    counts = Counter({n: len(re.findall(rf'(?<![\w/-]){re.escape(n)}(?![\w-])', words)) for n in names})
    return [n for n, c in counts.most_common(6) if c]


def index_entry(talk, name, names):
    return dict(page=name, title=masked(talk.title), model=talk.model, start=f'{talk.said[0][0]:%Y-%m-%d %H:%M}',
                last=f'{talk.said[-1][0]:%Y-%m-%d %H:%M}', turns=len(talk.said), works=works(talk.said[0][2], names))
