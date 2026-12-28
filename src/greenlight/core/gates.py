"""The gates: questions a director answers in writing (docs/formats/gates.md)."""
import re

FEWEST_WORDS = 5


def questions(page):
    """{gate: [question, ...]} from the page of checklists"""
    sections = re.finditer(r'^## ([\w-]+)\n(.*?)(?=^## |\Z)', page, re.M | re.S)
    lists = {m[1]: re.findall(r'^\d+\. (.+)$', m[2], re.M) for m in sections}
    return {gate: asked for gate, asked in lists.items() if asked}


def faults(asked, answers):
    if len(answers) != len(asked):
        yield f'{len(asked)} questions, {len(answers)} answers'
    for k, words in enumerate(answers, 1):
        if len(words.split()) < FEWEST_WORDS:
            yield f'answer {k} says nothing: name what was seen, where, or how much'


def shut_at(answers):
    return [k for k, words in enumerate(answers, 1) if words.upper().startswith('NO:')]


def entry(at, gate, name, answers):
    state = 'shut' if shut_at(answers) else 'open'
    return f'## {at} | {gate} | {name} | {state}\n' + ''.join(f'{k}. {w}\n' for k, w in enumerate(answers, 1))


def newest(page, gate, name):
    """(time, 'open' | 'shut') of the newest entry for this gate and name, or None"""
    m = re.search(rf'^## (\S+ \S+) \| {re.escape(gate)} \| {re.escape(name)} \| (\w+)\s*$', page, re.M)
    return (m[1], m[2]) if m else None


def last(page, gate):
    """When this gate was answered last, for any name"""
    m = re.search(rf'^## (\S+ \S+) \| {re.escape(gate)} \| ', page, re.M)
    return m[1] if m else None


def is_open(page, gate, name):
    found = newest(page, gate, name)
    return bool(found and found[1] == 'open')
