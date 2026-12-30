"""Is it a maker who calls? The director's program writes down each step of the director itself, and none of its makers'
(docs/formats/directors-steps.md). So a call out of the director's session, while the director has no such step open, is a maker's."""
import json
import re
import time

from greenlight.disk import read

SESSION = 'CLAUDE_CODE_SESSION_ID'
CALL = re.compile(r'\bgreenlight\b.{0,40}?\bplan\b', re.S)
PATIENCE = 2     # seconds: the step is written at the moment the command starts


def is_a_maker(production, environment, patience=PATIENCE):
    """A maker's order may speak of the command, so only a command counts. Only where it can be told: the patron at a terminal and a director outside the site are never taken for one."""
    folder = production.own_cache / 'director'
    session = environment.get(SESSION)
    if not session or session != _session(folder):
        return False
    end = time.time() + patience
    while not _director_calls(read(folder / 'steps.jsonl')):
        if time.time() >= end:
            return True
        time.sleep(.1)
    return False


def _session(folder):
    try:
        return json.loads(read(folder / 'session.json')).get('session')
    except (ValueError, AttributeError):
        return None


def _director_calls(steps):
    newest = {}
    for line in steps.split('\n')[-400:]:
        try:
            step = json.loads(line)
            newest[step['id']] = step
        except (ValueError, KeyError, TypeError):
            continue
    return any(s.get('kind') == 'command' and 'took' not in s and CALL.search(str(s.get('asked', ''))) for s in newest.values())
