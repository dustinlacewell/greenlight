"""greenlight take-in: a kit that somebody hands to this production"""
import json
import os
import subprocess
import sys
import unittest

import studio
from greenlight.core import kits
from greenlight.core.pages import top
from greenlight.disk import write


def page(what, text):
    return top(what, 'raw', 'computed', 'an invented kit', what.capitalize()) + text + '\n'


KIT = {'name': 'weather', 'what': 'rain and the way a camera walks through it', 'version': '1',
       'stock': ['sound', 'make.py'], 'departments': {'camera': ['guides/walking.md'], 'sound': ['guides/drizzle.md']}, 'not': ['sound/sketches', '*.wav']}
FILES = {
    'sound/drops.py': '"""Single drops on a tin roof"""\nfrom sound.tools import ringing\n',
    'sound/tools/ringing.py': 'def ring(): return 440\n',
    'sound/tin-roof/card.md': page('drizzle on a tin roof, drop by drop', 'Call `sound/drops.py`.'),
    'sound/sketches/old.py': 'print("not for you")\n',
    'sound/take.wav': 'large',
    'sound/__pycache__/drops.pyc': 'a cache',
    'sound/.hidden': 'hidden',
    'make.py': 'raise SystemExit("a kit is never run")\n',
    'guides/walking.md': page('how a camera walks beside somebody in the drizzle', 'Slower than the feet.'),
    'guides/drizzle.md': page('how drizzle sounds under an umbrella', 'Near drops one by one.'),
    'README.md': 'Everything else stays behind.\n',
}
CAME = ['studio/stock/sound/drops.py', 'studio/stock/sound/tools/ringing.py', 'studio/stock/sound/tin-roof/card.md', 'studio/stock/make.py',
        'studio/departments/camera/handbook/walking.md', 'studio/departments/sound/handbook/drizzle.md']
DROPS, LIST = 'studio/stock/sound/drops.py', 'studio/stock/kits/weather.json'


class TakeIn(studio.Studio):
    def setUp(self):
        super().setUp()
        self.kit = self.top.parent / 'handed over'
        for name, text in FILES.items():
            write(self.kit / name, text)
        self.describe()

    def describe(self, **new):
        write(self.kit / 'kit.json', json.dumps({**KIT, **new}))

    def everything(self):
        return {p.relative_to(self.top).as_posix(): p.read_bytes() for p in self.top.rglob('*') if p.is_file() and 'cache' not in p.parts}

    def new_since(self, before):
        return sorted(set(self.everything()) - set(before))

    def refused(self, words, **new):
        before = self.everything()
        self.describe(**new)
        self.assertIn(words, self.no('take-in', self.kit))
        self.assertEqual(self.everything(), before)

    # ---- the first time
    def test_a_fresh_production(self):
        before = self.everything()
        said = self.yes('take-in', self.kit)
        self.assertEqual(self.new_since(before), sorted([*CAME, LIST]))
        self.assertEqual(self.page(DROPS), FILES['sound/drops.py'])
        self.assertIn('studio/stock/ got 4 files: make.py, sound', said)
        self.assertIn('studio/departments/ got 2 pages for camera, sound', said)
        self.assertIn('Next: greenlight find', said)
        self.assertNotIn('Traceback', self.call('place', '--heads')[1])
        self.assertNotIn('stock/sound', self.call('place', '--heads')[1])

    def test_the_kit_names_its_own_next_step(self):
        self.describe(next='listen to\nthe \x1b[31mroof')
        self.assertIn('Next: listen to the ?[31mroof\n', self.yes('take-in', self.kit))

    def test_look_writes_nothing(self):
        before = self.everything()
        said = self.yes('take-in', self.kit, '--look')
        self.assertIn('would get 4 files', said)
        self.assertIn('Nothing is written yet', said)
        self.assertEqual(self.everything(), before)
        self.assertFalse((self.top / 'studio/stock/kits').exists())

    def test_find_and_begin_know_it_at_once(self):
        self.yes('take-in', self.kit)
        self.assertIn('studio/stock/sound/tin-roof/card.md', self.yes('find', 'drizzle on a tin roof'))
        self.assertIn('studio/departments/sound/handbook/drizzle.md', self.yes('find', 'umbrella'))
        self.yes('new', 'piece', 'opening/umbrella', 'Somebody waits under an umbrella.')
        said = self.yes('begin', 'walk', 'opening/umbrella', 'camera')
        self.assertIn('- walking.md: how a camera walks beside somebody in the drizzle', said)
        self.assertNotIn('drizzle.md', said)

    def test_folders_that_lie_elsewhere(self):
        self.settle(paths={**self.settings_now().get('paths', {}), 'stock': 'parts', 'departments': 'crew'})
        self.assertIn('look for it from parts/', self.yes('take-in', self.kit))
        self.assertTrue((self.top / 'parts/sound/drops.py').is_file())
        self.assertTrue((self.top / 'crew/camera/handbook/walking.md').is_file())

    # ---- names that are taken
    def test_a_taken_name_is_left_alone(self):
        self.write(DROPS, 'mine\n')
        said = self.no('take-in', self.kit, '--look')
        self.assertIn(f'{DROPS}: something of yours has this name', said)
        self.assertEqual(self.no('take-in', self.kit).count(DROPS), 1)
        self.assertEqual(self.page(DROPS), 'mine\n')
        self.assertTrue((self.top / CAME[1]).is_file(), 'the others came')
        self.assertNotIn('stock/sound/drops.py', json.loads(self.page(LIST))['files'])
        self.assertIn(DROPS, self.no('take-in', self.kit), 'it is named each time')

    def test_a_file_where_the_kit_needs_a_folder(self):
        self.write('studio/stock/sound', 'mine')
        self.assertIn('LEFT ALONE: 3 files', self.no('take-in', self.kit))
        self.assertEqual(self.page('studio/stock/sound'), 'mine')

    def test_a_folder_where_the_kit_has_a_file(self):
        (self.top / DROPS).mkdir(parents=True)
        self.assertIn(f'{DROPS}: something of yours', self.no('take-in', self.kit))

    def test_a_page_never_hides_one_of_the_shared_craft(self):
        write(self.kit / 'house-rules.md', page('other rules', 'Do as you like.'))
        self.describe(departments={'production': ['house-rules.md']})
        craft = self.top.parent / 'craft'
        write(craft / 'production/department.md', page('production', ''))
        write(craft / 'production/handbook/house-rules.md', page('the rules', 'Be kind.'))
        self.set('GREENLIGHT_CRAFT', str(craft))
        self.assertIn('the shared craft has a page of this name', self.no('take-in', self.kit))
        self.assertFalse((self.top / 'studio/departments/production/handbook/house-rules.md').exists())

    def test_a_department_that_is_not_here(self):
        self.describe(departments={'umbrellas': ['guides/walking.md']})
        self.assertIn('greenlight new department umbrellas', self.no('take-in', self.kit))
        self.yes('new', 'department', 'umbrellas', 'Who stays dry?')
        self.assertIn('got 1 page for umbrellas', self.yes('take-in', self.kit))

    def test_a_page_without_a_head(self):
        write(self.kit / 'guides/walking.md', '# Walking\n')
        for look in (['--look'], []):
            self.assertIn('studio/departments/camera/handbook/walking.md has no head', self.no('take-in', self.kit, *look))

    # ---- again, and later versions
    def test_twice_the_same(self):
        self.yes('take-in', self.kit)
        before = self.everything()
        self.assertIn('Everything of it is there already', self.yes('take-in', self.kit))
        before.pop(LIST), (after := self.everything()).pop(LIST)
        self.assertEqual(after, before)

    def test_a_newer_version(self):
        self.yes('take-in', self.kit)
        self.write(DROPS, 'my own drops\n')
        self.write('studio/departments/camera/handbook/walking.md', page('walking, as we do it', ''))       # the kit has nothing newer of it
        write(self.kit / 'sound/drops.py', 'better drops\n')
        write(self.kit / 'sound/tools/ringing.py', 'better ringing\n')
        write(self.kit / 'sound/gutter.py', 'water runs\n')
        (self.kit / 'make.py').unlink()
        self.describe(version='2', stock=['sound'])
        before = self.everything()
        self.no('take-in', self.kit, '--look')
        self.assertEqual(self.everything(), before)
        said = self.no('take-in', self.kit)
        self.assertIn('version 2 (you had 1)', said)
        self.assertIn('1 file of these replaced an older one', said)
        self.assertIn(f'LEFT ALONE: 1 file\n  {DROPS}: you have changed it', said)
        self.assertIn('NO LONGER IN THE KIT, and still here: 1 file. Delete what nobody needs.\n  studio/stock/make.py', said)
        self.assertEqual(self.page(DROPS), 'my own drops\n')
        self.assertEqual(self.page('studio/stock/sound/tools/ringing.py'), 'better ringing\n')
        self.assertEqual(self.page('studio/stock/sound/gutter.py'), 'water runs\n')
        self.assertTrue((self.top / 'studio/stock/make.py').is_file())
        self.assertIn(DROPS, self.no('take-in', self.kit), 'still left alone, never replaced the second time')
        self.assertEqual(self.page(DROPS), 'my own drops\n')

    def test_line_ends_are_no_change(self):
        self.yes('take-in', self.kit)
        (self.top / DROPS).write_bytes(FILES['sound/drops.py'].replace('\n', '\r\n').encode())
        write(self.kit / 'sound/drops.py', 'better drops\n')
        self.assertIn('replaced an older one', self.yes('take-in', self.kit))
        self.assertEqual(self.page(DROPS), 'better drops\n')

    def test_a_run_that_broke_off_is_taken_up(self):
        self.yes('take-in', self.kit)
        (self.top / LIST).unlink()
        self.yes('take-in', self.kit)
        write(self.kit / 'sound/drops.py', 'better drops\n')
        self.yes('take-in', self.kit)
        self.assertEqual(self.page(DROPS), 'better drops\n')

    def test_a_list_that_cannot_be_read(self):
        for broken in ('{"files"', '{"files": {"stock": "1"}}', '[]', '{"files": {"../x": "1"}}', '{"files": 3}'):
            self.write(LIST, broken)
            self.assertIn('cannot be read', self.no('take-in', self.kit))

    # ---- what is refused, whole
    def test_a_path_that_leads_out(self):
        write(self.top.parent / 'secret.md', 'not yours')
        for path in ('../secret.md', 'sound/../../secret.md', str(self.top.parent / 'secret.md').replace('\\', '/'), '/etc/hosts', 'C:secret.md'):
            self.refused('leads out of the kit', stock=[path])
            self.refused('leads out of the kit', stock=['sound'], departments={'sound': [path]})
        self.refused('is no name of a department', departments={'../camera': ['guides/walking.md']})
        self.refused('not every system allows', stock=['..\\secret.md'])

    def test_links(self):
        outside = self.top.parent / 'outside'
        write(outside / 'secret.py', 'not yours')
        self.link(self.kit / 'sound/borrowed', outside)
        self.refused('sound/borrowed is a link')

    def test_a_link_in_the_production(self):
        outside = self.top.parent / 'outside'
        outside.mkdir()
        (self.top / 'studio/stock').mkdir(parents=True, exist_ok=True)
        self.link(self.top / 'studio/stock/sound', outside)
        self.assertIn('through a link', self.no('take-in', self.kit))
        self.assertEqual(list(outside.iterdir()), [])
        self.assertFalse((self.top / 'studio/stock/make.py').exists())

    def link(self, path, folder):
        if sys.platform == 'win32':     # a link needs a right there that a junction does not
            subprocess.run(['cmd', '/c', 'mklink', '/J', str(path), str(folder)], check=True, capture_output=True)
        else:
            os.symlink(folder, path, target_is_directory=True)

    def test_two_files_for_one_place(self):
        write(self.kit / 'other/walking.md', page('another', ''))
        self.refused('sends two files to', departments={'camera': ['guides/walking.md', 'other/walking.md']})
        self.describe(stock=['sound', 'sound/drops.py'])
        self.yes('take-in', self.kit)       # the same file named twice is one file

    def test_what_is_no_kit(self):
        self.refused('it is not in the kit', stock=['thunder'])
        self.refused('names nothing', stock=[], departments={})
        self.refused('needs a `name`', name='../weather')
        self.refused('must be a list', stock='sound')
        self.refused('end with .md', departments={'sound': ['sound/drops.py']})
        self.refused('keeps its lists', stock=['kits'])
        write(self.kit / 'kit.json', '{')
        self.assertIn('not valid JSON', self.no('take-in', self.kit))
        (self.kit / 'kit.json').unlink()
        self.assertIn('it is no kit', self.no('take-in', self.kit))
        self.assertIn('no such folder', self.no('take-in', self.kit / 'kit.zip'))


class Rules(unittest.TestCase):
    def test_paths_that_no_system_should_get(self):
        for path in ('', 'a//b', './a', 'a/..', 'a/.git/config', 'a/b ', 'a/b.', 'NUL.md', 'a:b', 'a\\b', 'a\nb', 'what?'):
            self.assertTrue(kits.unfit(path), path)
        for path in ('a', 'camera/path.py', 'a b/c-1_2.wgsl', 'console/n.md'):
            self.assertEqual(kits.unfit(path), '')

    def test_what_stays_behind(self):
        for path in ('a/__pycache__/b.pyc', '.git', 'a/.DS_Store', 'out/film.mp4', 'a/b.png', 'a/sketches/c.py'):
            self.assertTrue(kits.stays_behind(path, ('out', '*.png', 'a/sketches/')), path)
        self.assertFalse(kits.stays_behind('about/out.py', ('out',)))

    def test_the_step(self):
        for marks, does in (((1, None, None), 'new'), ((1, 1, None), 'same'), ((2, 1, 1), 'changed'), ((1, 9, 1), 'kept'), ((2, 9, 1), 'left'), ((1, 9, None), 'left'), ((1, None, 1), 'new')):
            self.assertEqual(kits.step(*marks), does, marks)


if __name__ == '__main__':
    unittest.main()
