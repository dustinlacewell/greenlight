"""What was won once is still there in the next piece, or it does not go out."""
import json
import re
import shutil
import tempfile
import unittest
from pathlib import Path

import studio
from greenlight.core import masters
from greenlight.disk import mark, read

PIECE, WHY = 'studio/output/harbour/quay/new.png', 'the fall is hidden behind the wall here'
BOAT = '''---
what: the boat
---
# The boat
places: harbour
program:
picture: studio/output/harbour/old.png

## Must be there
1. mud that shines
2. one end lands first

## Kept for later
3. a lamp
'''


class Rule(unittest.TestCase):
    boat = masters.parse('boat', BOAT)

    def left(self, seen=None, **without):
        return list(masters.missing({'shows': ['boat'], 'seen': seen or {}, 'without': without}, [self.boat]))

    def test_only_the_list_counts(self):
        self.assertEqual(self.boat.must, {'1': 'mud that shines', '2': 'one end lands first'})
        self.assertIsNone(masters.parse('page', '# Only a page\n\n1. a line\n'))

    def test_where_it_stands(self):
        self.assertTrue(self.boat.stands_in('harbour/first-boat/rope'))
        self.assertFalse(self.boat.stands_in('harbours'))
        self.assertTrue(masters.parse('fog', BOAT.replace('harbour\n', 'film\n', 1)).stands_in('sea'))

    def test_the_looker_is_read_however_it_dresses_its_lines(self):
        found = masters.answers('Here:\n- **Boat 1** no | black\nboat 2: Weak | both ends\nIt is lovely, yes.')
        self.assertEqual({k: v['word'] for k, v in found.items()}, {'boat 1': 'no', 'boat 2': 'weak'})
        self.assertEqual(self.left(found), ['boat 1 is lost: mud that shines', 'boat 2 is weak: one end lands first'])

    def test_what_nobody_looked_at_is_missing(self):
        self.assertEqual(self.left({'boat 1': {'word': 'yes'}}), ['boat 2 was not looked at: one end lands first'])

    def test_a_reason_opens_and_is_told(self):
        record = {'shows': ['boat'], 'seen': {'boat 1': {'word': 'yes'}}, 'without': {'boat 2': WHY}}
        self.assertEqual(list(masters.missing(record, [self.boat])), [])
        self.assertEqual(masters.left_out(record, [self.boat]), [f'one end lands first Left out on purpose: {WHY}'])


class Masters(studio.Studio):
    def setUp(self):
        super().setUp()
        self.write('studio/output/harbour/old.png', 'old')
        self.write(PIECE, 'one')
        self.write('studio/masters/boat.md', BOAT)

    def sent(self):
        kept = {'job': 'x', 'files': [{'path': PIECE, 'mark': mark(self.top / PIECE)}]}
        self.write('studio/departments/production/open/hand-ins/1.json', json.dumps(kept))
        return self.no('sent', PIECE, 'The boat from the quay, a first and still rough try')

    def answer(self, *words, says='no'):
        return getattr(self, says)('masters', 'seen', PIECE, self.top / self.write('cache/a.txt', '\n'.join(words)))

    def test_the_way_to_the_patron(self):
        self.assertIn('nobody looked', self.sent())
        self.no('masters', 'seen', PIECE, 'x.txt')
        self.assertIn('There are: boat', self.no('masters', 'shows', PIECE, 'boat,horse'))
        said = self.yes('masters', 'shows', PIECE, 'boat')
        handed = read(re.search(r'Read (\S+) and', said)[1])
        for wanted in ('boat 1: mud that shines', 'boat 2: one end', 'new.png', 'old.png'):
            self.assertIn(wanted, handed)
        self.assertNotIn('a lamp', handed)
        self.assertIn('was not looked at', self.sent())
        self.answer('It all looks lovely, yes.')
        self.assertIn('boat 2 is weak', self.answer('boat 1 yes | a wet rim', 'boat 2 weak | both ends'))
        self.assertIn('boat 2 is weak', self.sent())
        self.no('masters', 'without', PIECE, 'boat', 2, 'hidden')
        self.no('masters', 'without', PIECE, 'boat', 7, WHY)
        self.yes('masters', 'without', PIECE, 'boat', 2, WHY)
        self.assertNotIn('won', self.sent())
        self.write('studio/masters/boat.md', BOAT.replace('\n## Kept', '3. a torn sail\n\n## Kept'))
        self.assertIn('boat 3 was not looked at', self.sent())
        self.answer('boat 3 yes | a torn sail', says='yes')
        self.write(PIECE, 'two')
        self.assertIn('nobody looked', self.sent())

    def test_a_piece_that_shows_no_master(self):
        self.no('masters', 'shows', PIECE, 'none', 'nothing')
        self.yes('masters', 'shows', PIECE, 'none', 'it is an empty sheet with a word on it')
        self.assertNotIn('won', self.sent())

    def test_a_production_without_masters_is_asked_nothing(self):
        (self.top / 'studio/masters/boat.md').unlink()
        self.assertIn('no master here yet', self.yes('masters'))
        self.yes('new', 'master', 'fog', 'the fog on the quay')      # laid down, and nothing in it yet
        self.assertNotIn('nobody looked', self.sent())

    def test_every_maker_is_handed_them(self):
        self.yes('new', 'area', 'harbour', 'The sea goes out.')
        self.yes('new', 'area', 'sea', 'It is gone.')
        self.assertIn('mud that shines', self.yes('begin', 'boat-fall', 'harbour', 'motion'))
        self.assertNotIn('mud that shines', self.yes('begin', 'far-sea', 'sea', 'motion'))
        self.assertIn('mud that shines', self.yes('masters', 'harbour'))
        self.assertIn('2 things', self.yes('masters'))

    def test_a_picture_that_is_gone_is_named(self):
        self.yes('place')
        (self.top / 'studio/output/harbour/old.png').unlink()
        self.assertIn('old.png, and it is not there', self.no('place'))


@unittest.skipUnless(shutil.which('ffmpeg') and shutil.which('ffprobe'), 'ffmpeg is not installed')
class Moments(unittest.TestCase):
    def test_a_film_is_two_large_sheets_and_one_of_quick_steps(self):
        from greenlight.video.ffmpeg import facts, ffmpeg
        from greenlight.video.sheet import large_moments
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as folder:
            film = Path(folder) / 'film.mp4'
            ffmpeg('-f', 'lavfi', '-i', 'testsrc=s=320x180:r=24:d=5', film)
            made = large_moments(film, folder)
            self.assertEqual([p.name for p, _ in made], ['1.jpg', '2.jpg', 'steps.jpg'])
            self.assertGreater(facts(made[0][0])['width'], 1900)


if __name__ == '__main__':
    unittest.main()
