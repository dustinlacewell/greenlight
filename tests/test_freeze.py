"""A frozen copy that would read a living file is found: in the text of the program, or while it runs."""
import os
import sys
import tempfile
import time
import unittest
from pathlib import Path
from unittest import mock

import studio
from greenlight.core.living import LEAD, LEAVE, REFUSE, Living, silent, top_pattern
from greenlight.disk import Refusal, read, write
from greenlight.queue import time_limit
from greenlight.queue.freeze import MARK, Freezer


class InAProduction(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.addCleanup(folder.cleanup)
        self.top = Path(folder.name).resolve() / 'low-tide'
        self.t = self.top.as_posix()
        for name in ('stock/fog/fog.py', 'stock/fog/fog.json', 'stock/fog/deep/more.cuh', 'stock/lamp.py', 'areas/quay/draw.py', 'areas/quay/near.cu',
                     'engine/cu.py', 'cache/scratch.py'):
            write(self.top / name, '# living\n')
        for name in ('stock/fog/table.npy', 'areas/quay/raw/a_12.png', 'areas/quay/still.png', 'output/film.mp4'):
            write(self.top / name, 'x')
        self.freezer = Freezer(self.top, self.top / 'cache/frozen', Living(['stock', 'areas', 'engine'], ['cache', 'output', 'engine/cu.py']))

    def freeze(self, text, *folders):
        write(self.top / 'areas/quay/draw.py', text)
        self.copy = self.freezer.freeze('light', 'areas/quay/draw.py', folders)
        self.c = self.copy.folder.as_posix()
        return read(self.copy.program)


class Copying(InAProduction):
    def test_the_program_and_the_named_folders_come_along_and_keep_their_places(self):
        self.freeze('import near\n', 'stock/fog')
        there = sorted(p.relative_to(self.copy.folder).as_posix() for p in self.copy.folder.rglob('*') if p.is_file() and p.name != MARK)
        self.assertEqual(there, ['areas/quay/draw.py', 'areas/quay/near.cu', 'stock/fog/deep/more.cuh', 'stock/fog/fog.json', 'stock/fog/fog.py'])

    def test_a_later_change_does_not_reach_it(self):
        self.freeze('first\n')
        write(self.top / 'areas/quay/draw.py', 'second\n')
        self.assertEqual(read(self.copy.program), 'first\n')

    def test_what_stays_behind_or_is_only_linked_is_said(self):
        (self.top / 'areas/quay/large.json').write_bytes(b' ' * 2_000_001)
        self.freeze(f'A = "{self.t}/stock/fog/fog.py"\n')
        self.assertIn('large.json', ' '.join(self.copy.told))
        self.assertIn('table.npy', ' '.join(self.copy.told))

    def test_a_program_that_is_not_there(self):
        for name in ('areas/quay/no.py', '../elsewhere.py', 'areas/quay'):
            with self.assertRaises(Refusal):
                self.freezer.freeze('light', name)
        with self.assertRaises(Refusal):
            self.freezer.freeze('light', 'areas/quay/near.cu', ['stock/smoke'])

    def test_old_copies_go_and_new_ones_stay(self):
        self.freeze('new\n')
        old = self.top / 'cache/frozen/old'
        of_another = self.top / 'cache/frozen/of-another-tool'
        for folder, name in ((old, MARK), (of_another, 'page.py')):
            folder.mkdir()
            (folder / name).touch()
            for each in (folder / name, folder):
                os.utime(each, (0, time.time() - 15 * 86400))
        self.freezer.clear_old()
        self.assertEqual((old.exists(), self.copy.folder.exists(), of_another.exists()), (False, True, True))


class Leading(InAProduction):
    def led(self, before, after, *brought):
        """`before` stands in the program, {t} for the top; `after` in the copy, {c} for the copy"""
        text = self.freeze(before.replace('{t}', self.t) + '\n')
        self.assertEqual(self.copy.refused, [], before)
        self.assertEqual(text, after.replace('{c}', self.c).replace('{t}', self.t) + '\n')
        for name in brought:
            self.assertTrue((self.copy.folder / name).is_file(), name)

    def stays(self, words):
        self.led(words, words)

    def refused(self, words, why):
        text = words.replace('{t}', self.t) + '\n'
        self.freeze(text)
        self.assertEqual(len(self.copy.refused), 1, words)
        self.assertIn(why, self.copy.refused[0][3])

    def test_full_paths(self):
        self.led("A = '{t}/stock/fog/fog.py'", "A = '{c}/stock/fog/fog.py'", 'stock/fog/fog.py', 'stock/fog/fog.json', 'stock/fog/table.npy')
        self.led("A = '{t}/stock/fog'", "A = '{c}/stock/fog'", 'stock/fog/deep/more.cuh')
        self.led("A = '{t}/stock/'", "A = '{c}/stock/'", 'stock/lamp.py', 'stock/fog/deep/more.cuh')
        self.led("open('{t}/stock/fog/%s.json' % x)", "open('{c}/stock/fog/%s.json' % x)", 'stock/fog/fog.json')
        self.led("open(f'{t}/stock/{x}/fog.json')", "open(f'{c}/stock/{x}/fog.json')", 'stock/fog/fog.json')

    def test_a_page_that_came_along_is_led_too(self):
        write(self.top / 'stock/fog/fog.py', f"B = '{self.t}/stock/lamp.py'\n")
        self.led("A = '{t}/stock/fog/fog.py'", "A = '{c}/stock/fog/fog.py'", 'stock/lamp.py')
        self.assertEqual(read(self.copy.folder / 'stock/fog/fog.py'), f"B = '{self.c}/stock/lamp.py'\n")
        write(self.top / 'areas/quay/near.cu', f'#include "{self.t}/stock/fog/deep/more.cuh"\n')
        self.freeze("build('near.cu')\n")
        self.assertEqual(read(self.copy.folder / 'areas/quay/near.cu'), f'#include "{self.c}/stock/fog/deep/more.cuh"\n')

    def test_a_page_that_nobody_uses_turns_nobody_away(self):
        write(self.top / 'areas/quay/sketch.py', f"open('{self.t}/stock/gone.py')\n")
        self.stays('import near')
        self.freeze('import sketch\n')
        self.assertEqual(self.copy.refused[0][0], 'areas/quay/sketch.py')
        self.stays("open('no-%d.py' % process)")
        self.freeze("exec(open(here + '/%s.py' % name).read())\n")
        self.assertEqual(self.copy.refused[0][0], 'areas/quay/sketch.py')

    def test_paths_put_together_from_the_top(self):
        root = "R = '{t}/'\n"
        self.led(root + "A = R + 'stock/lamp.py'", root + "A = '{c}/' + 'stock/lamp.py'", 'stock/lamp.py')
        self.led(root + "A = f'{R}stock/lamp.py'", root + "A = f'{c}/stock/lamp.py'")
        self.led(root + "A = os.path.join(R, 'stock', 'lamp.py')", root + "A = os.path.join('{c}/', 'stock', 'lamp.py')")
        self.led("R = Path('{t}')\nA = R / 'stock' / 'lamp.py'", "R = Path('{t}')\nA = __import__(\"pathlib\").Path('{c}/') / 'stock' / 'lamp.py'")
        self.led(root + "A = R + 'cache/x.json'", root + "A = R + 'cache/x.json'")

    def test_a_name_for_the_top_from_another_page(self):
        write(self.top / 'areas/quay/places.py', f"R = '{self.t}/'\n")
        self.led("from places import R, X\nA = R + 'stock/lamp.py'", "from places import R, X\nA = '{c}/' + 'stock/lamp.py'", 'stock/lamp.py')
        self.stays("R = 'https://'\nA = R + 'stock/lamp.py'")

    def test_paths_from_the_folder_the_job_starts_in(self):
        self.led("open('stock/lamp.py')", "open('{c}/stock/lamp.py')", 'stock/lamp.py')
        self.led("sys.path.insert(0, 'stock/fog')", "sys.path.insert(0, '{c}/stock/fog')", 'stock/fog/fog.py')
        self.stays("open('notes.json')")
        self.stays("open('cache/notes.json')")

    def test_results_and_what_nobody_changes_may_be_named_in_full(self):
        for way in ('areas/quay/raw/%s_clip/', 'areas/quay/raw/', 'areas/quay/raw', 'areas/quay/still.png', 'areas/quay/new-%04d.png', 'areas/quay/new.png',
                    'stock/fog/table.npy', 'engine/cu.py', 'cache/anything.json', 'output/film.mp4', ''):
            self.stays("O = '{t}/" + way + "'")

    def test_what_cannot_be_led_is_refused(self):
        self.refused("open('{t}/stock/fog/../../areas/%s' % n)", '..')
        self.refused("open('{t}/areas/quay/no.txt')", 'no such file')
        self.refused("O = '{t}/engine/not-there/%s/'", 'no such folder')
        self.refused("O = '{t}/areas/quay/raw/%s.py'", 'no such file')
        self.refused("O = '{t}/areas/quay/raw/x/'; B = '{t}/areas/quay/raw/'", 'no such folder')
        with mock.patch('greenlight.queue.freeze.TREE', (1, 99)):
            self.refused("O = '{t}/stock/'", 'too much') if not self.freezer.has_code('stock') else None

    def test_one_harmless_path_does_not_hide_another_on_its_line(self):
        self.refused("O = '{t}/areas/quay/still.png'; t = open('{t}/areas/quay/%s/../rule.json')", '..')

    def test_words_that_nobody_opens(self):
        self.stays('"""Look at {t}/stock/gone.py"""\nx = 1   # see {t}/stock/gone/too.py')
        self.assertEqual(silent('x = ('), [])

    @unittest.skipUnless(os.name == 'nt', 'strokes of Windows')
    def test_the_top_in_other_writings(self):
        drive, rest = self.t[0], self.t[3:]
        for top in (f'{drive.lower()}:/{rest}', self.t.replace('/', '\\\\'), self.t.replace('/', '\\'), f'/{drive.lower()}/{rest}', self.t.upper()):
            text = self.freeze(f"A = r'{top}/stock/lamp.py'\n")
            self.assertEqual(text, f"A = r'{self.c}/stock/lamp.py'\n")

    def test_a_folder_whose_name_begins_like_the_top(self):
        self.stays("A = '{t}-old/stock/lamp.py'")
        self.assertIsNone(__import__('re').search(top_pattern('/film'), '/film.old/x'))


class Judging(unittest.TestCase):
    class Disk:
        def kind(self, way): return 'folder' if '.' not in way else 'file'
        def has_code(self, way): return True
        def code_below(self, way): return True
        def bring(self, way, tree): return False

    def test_everything_is_living_unless_it_is_named(self):
        rule = Living([], ['cache', 'greenlight.json'])
        self.assertEqual([rule.is_living(w) for w in ('x/y.py', 'cache/x.py', 'cached/x.py', 'greenlight.json', 'Cache')], [True, False, True, False, False])
        self.assertTrue(Living(['studio/stock'], []).is_living('studio'))

    def test_too_much_to_bring(self):
        rule = Living([], [])
        self.assertEqual(rule.judge('a/b', self.Disk())[0], REFUSE)
        self.assertEqual(rule.judge('a/b.py', self.Disk())[0], REFUSE)
        self.assertEqual(rule.judge('a/b.png', self.Disk())[0], LEAVE)
        self.assertNotEqual(LEAD, LEAVE)

    def test_a_production_may_name_more_endings(self):
        self.assertTrue(Living([], [], ['.show']).is_code('x.show'))


class Send(studio.Studio):
    def setUp(self):
        super().setUp()
        self.set('PYTHONPATH', None)
        patch = mock.patch.object(time_limit, 'stands_round_us', lambda: False)
        patch.start()
        self.addCleanup(patch.stop)
        self.write('studio/areas/quay/near.py', 'word = "frozen"\n')
        self.write('studio/areas/quay/notes.json', '{}')

    def program(self, text):
        self.write('studio/areas/quay/draw.py', text)
        return 'studio/areas/quay/draw.py'

    def test_it_runs_from_the_copy(self):
        name = self.program('import sys, near, pathlib\npathlib.Path(sys.argv[1]).write_text(f"{near.word} {__file__}")\n')
        said = self.yes('card', 'send', 'light', 'one still', name, '--through', f'"{Path(sys.executable).as_posix()}"', '--', self.top / 'out.txt')
        copy = said.split('copy: ')[1].split('\n')[0]
        self.assertEqual(self.page('out.txt'), f'frozen {self.top / copy / name}')
        self.assertNotIn('living file', said)

    def test_a_path_put_together_while_it_ran_is_noted(self):
        name = self.program('import os\nt = "/".join(["studio", "areas", "quay"])\nopen(t + "/notes.json").read()\nopen(t + "/out.json", "w")\nopen(__file__)\n')
        said = self.yes('card', 'send', 'light', 'one still', name, '--through', f'"{Path(sys.executable).as_posix()}"')
        self.assertIn('It read a living file while it ran: studio/areas/quay/notes.json', said)
        self.assertEqual(said.count('living file'), 1)

    def test_what_leads_back_is_refused_unless_the_maker_says_why(self):
        name = self.program(f'if 0: open("{self.top.as_posix()}/studio/areas/quay/../x.json")\n')
        self.assertIn('draw.py:1', self.no('card', 'send', 'light', 'x', name, '--only-look'))
        self.assertIn('copy: ', self.yes('card', 'send', 'light', 'x', name, '--only-look', '--living-ok', 'never runs'))
        self.assertIn('nobody', self.yes('card', 'status'))

    def test_living_code_in_pythonpath_is_refused(self):
        name = self.program('')
        self.set('PYTHONPATH', str(self.top / 'studio/areas'))
        self.assertIn('PYTHONPATH', self.no('card', 'send', 'light', 'x', name, '--only-look'))
        self.settle(queue={'may_read_living': ['studio/areas']})
        self.yes('card', 'send', 'light', 'x', name, '--only-look')


if __name__ == '__main__':
    unittest.main()
