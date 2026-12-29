"""One search over all that a production knows."""
import unittest
from concurrent.futures import ThreadPoolExecutor

import studio
from greenlight import production
from greenlight.commands import _index, _searched
from greenlight.core import finds, passages, search, wordlist

LIST = '''# Words
## Things
| thing | also called | see also | open first |
|---|---|---|---|
| boat | hull, a ship on its side | mud | masters/boat.md, stock/matter/boat |
| tone curve | film look | | stock/finish/curve |

## Signs
| what you see | likely cause | open first |
|---|---|---|
| the mud looks like plastic, too smooth | one gloss everywhere | departments/matter/handbook/wet.md |
'''


def page(what, body, title='A page'):
    return f'---\nwhat: {what}\nstate: raw\nbasis: seen\nfrom: a test\n---\n# {title}\n\n{body}\n'


class Core(unittest.TestCase):
    def test_a_word_and_its_endings(self):
        self.assertEqual(len({search.stem(w) for w in ('move', 'moves', 'moved', 'moving')}), 1)
        self.assertEqual(search.bare('What makes the bodies glow?'), search.bare('body glowing'))

    def test_a_rare_word_counts_more(self):
        texts = [search.bare(t) for t in ('a rope on the quay', 'fog on the quay', 'a lamp on the quay')]
        found = search.scores({search.stem('rope'): 1, 'quay': 1}, *search.places_of(texts))
        self.assertEqual(max(found, key=found.get), 0)
        self.assertEqual(search.scores({'whale': 1}, *search.places_of(texts)), {})

    def test_a_page_is_cut_where_one_reads(self):
        cut = passages.page('handbook/wet.md', page('how mud gets wet', '''First one paragraph
that runs over two lines.

- an item of its own here
- and another item of its own

## Faults
| what you see | cause |
|---|---|
| the mud looks like plastic | one gloss |

```
code = 1

more code stays with it
```'''))
        self.assertEqual([(p.line, p.text) for p in cut.passages], [
            (1, 'how mud gets wet'), (9, 'First one paragraph that runs over two lines.'), (12, '- an item of its own here'),
            (13, '- and another item of its own'), (18, 'the mud looks like plastic | one gloss'), (20, '``` code = 1 more code stays with it ```')])
        self.assertEqual([p.fault for p in cut.passages], [False, False, False, False, True, True])

    def test_a_program_is_found_by_what_it_says(self):
        cut = passages.page('tilt.py', '"""Lays a hull down in mud."""\nx = "never read this text here"\n')
        self.assertEqual([p.text for p in cut.passages], ['Lays a hull down in mud.'])
        self.assertEqual(passages.page('broken.py', 'def (').passages, [])

    def test_names_out_of_the_word_list(self):
        things, signs = wordlist.parse(LIST)
        self.assertEqual([t.name for t in wordlist.named('the hulls at night', things)], ['boat'])
        self.assertEqual([t.name for t in wordlist.named('what a film look', things)], ['tone curve'])
        self.assertEqual(wordlist.named('a long film for us', things), [])
        self.assertEqual(len(wordlist.signs_of('why is the mud like plastic', signs)), 1)
        self.assertEqual(wordlist.signs_of('mud', signs), [])

    def test_one_find_for_each_page_and_none_twice(self):
        spots = {1: finds.Spot(1, 5, '', False), 2: finds.Spot(1, 9, '', True), 3: finds.Spot(2, 4, '', False)}
        ranked = finds.rank(spots, {1: 'craft', 2: 'facts'}, {1: 2, 2: 3, 3: 3}, {}, {}, {})
        self.assertEqual([(f.page, f.line, f.group) for f in finds.best(ranked, 5)], [(1, 9, 'faults'), (2, 4, 'facts')])
        first, groups = finds.answer(ranked)
        self.assertEqual((len(first), any(groups.values())), (2, False))

    def test_a_glimpse_shows_what_was_asked_for(self):
        words = ['w'] * 60 + ['mud'] + ['w'] * 20
        self.assertIn('mud', finds.glimpse(words, [w == 'mud' for w in words]))
        self.assertEqual(finds.glimpse(['all', 'of', 'it'], [False] * 3), 'all of it')


class Find(studio.Studio):
    def setUp(self):
        super().setUp()
        self.write('studio/words.md', LIST)
        self.write('studio/masters/boat.md', page('the boat that lies down', 'Its hull presses the mud flat.', 'The boat'))
        self.write('studio/stock/matter/boat/card.md', page('a hull one can tilt', 'It tilts about its keel in the mud.'))
        self.write('studio/departments/matter/handbook/wet.md', page('how mud gets wet', '| what you see | cause |\n|---|---|\n| the mud looks like plastic | one gloss everywhere |'))
        self.write('studio/knowledge/tides.md', page('how far the sea goes out', 'Mud lies bare for six hours, and mud dries from the top.'))
        self.write('studio/departments/matter/open/old.md', page('an old try', 'We tried mud, mud and mud again.'))

    def test_what_stands_comes_first(self):
        said = self.yes('find', 'a', 'hull', 'in', 'the', 'mud')
        self.assertIn('BOAT: open masters/boat.md. then stock/matter/boat. see also mud', said)
        self.assertLess(said.index('studio/masters/boat.md:'), said.index('studio/knowledge/tides.md:'))
        self.assertLess(said.index('studio/masters/boat.md:'), said.index('open/old.md:'))

    def test_a_sign_leads_to_its_cause_and_line(self):
        said = self.yes('find', 'the mud looks like plastic')
        self.assertIn('cause: one gloss everywhere', said)
        self.assertIn('studio/departments/matter/handbook/wet.md:11\n    the mud looks like plastic | one gloss everywhere', said)

    def test_more_of_one_kind(self):
        said = self.yes('find', 'mud', '--more', 'facts')
        self.assertIn('tides.md', said)
        self.assertNotIn('boat.md', said)
        self.no('find', 'whale', '--more', 'facts')

    def test_nothing_is_not_said_to_be_nothing(self):
        said = self.no('find', 'zeppelin')
        self.assertIn('has the word: zeppelin', said)
        self.assertIn('ask again in other words', said)

    def test_a_changed_and_a_deleted_page(self):
        self.yes('find', 'mud')
        self.write('studio/masters/boat.md', page('a zeppelin over the harbour', 'It hangs there without a sound.', 'The zeppelin'))
        self.assertIn('studio/masters/boat.md:', self.yes('find', 'zeppelin'))
        self.assertNotIn('hull presses', self.yes('find', 'hull mud'))
        (self.top / 'studio/masters/boat.md').unlink()
        self.no('find', 'zeppelin')

    def test_two_ask_at_once_before_there_is_an_index(self):
        for n in range(300):
            self.write(f'studio/knowledge/{n}.md', page('a page of many', 'Fog lies on the water here.'))
        here = production.find()
        files = _searched.files(here)

        def ask(_):
            with _index.up_to_date(here, files) as index:
                return len(index.pages())
        with ThreadPoolExecutor(4) as many:
            self.assertEqual(set(many.map(ask, range(4))), {len(files)})

    def test_the_film_says_what_else_is_read_and_what_is_not(self):
        self.write('tools/tilt.py', '"""Tilts a zeppelin slowly."""\n')
        self.no('find', 'zeppelin')
        self.write('greenlight.json', '{"name": "Low Tide", "find": {"also": ["tools/*.py"], "not": ["studio/knowledge"]}}')
        self.assertIn('tools/tilt.py:', self.yes('find', 'zeppelin'))
        self.no('find', 'mud', '--more', 'facts')

    def test_place_checks_the_word_list(self):
        said = self.no('place')
        self.assertIn('sends people to stock/finish/curve', said)
        self.assertIn('boat points to `mud`', said)
        self.assertNotIn('masters/boat.md', said)


if __name__ == '__main__':
    unittest.main()
