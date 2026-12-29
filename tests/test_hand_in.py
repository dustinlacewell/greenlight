"""A piece comes with what was learned, changed and won, or it is not taken."""
import json
import os
import shutil
import subprocess
import time
import unittest

import studio

PAGE = 'studio/departments/motion/handbook/a-fall.md'
BACK = 'studio/departments/production/open/look-backs/fall.md'
CARD = 'studio/stock/matter/mud/card.md'
FILM = 'studio/output/harbour/first-boat/tilt-1.png'
LEARNED = 'We learned that a heavy thing lands on one end, so from now on every fall has two moments.'


def look_back(changed=f'changed: `{PAGE}`', won='Won: mud that keeps the print of the hull -> kept: `stock/matter/mud`', last=LEARNED):
    return f'# fall\n\n1. **What happened:** It landed flat, like a door.\n2. **Changed:** {changed}\n\n{won}\n\n{last}\n'


class HandIn(studio.Studio):
    git = False

    def setUp(self):
        super().setUp()
        self.write(PAGE, '# A fall\n\nIt lands at once.\n')
        self.write(FILM, 'one')
        if self.git:
            self.run_git('init', '-q')
            self.commit()
        self.old(PAGE)
        self.yes('begin', 'fall', '-', 'motion')

    def old(self, name):
        os.utime(self.top / name, (1e9, 1e9))

    def run_git(self, *words, **more):
        subprocess.run(['git', '-C', str(self.top), '-c', 'user.name=x', '-c', 'user.email=x@example.org', *words], capture_output=True, check=True, env={**os.environ, **more})

    def commit(self):
        self.run_git('add', '-A')
        self.run_git('commit', '-qm', 'x', GIT_COMMITTER_DATE='2001-01-01T09:00:00', GIT_AUTHOR_DATE='2001-01-01T09:00:00')

    def learn(self):
        self.write(PAGE, '# A fall\n\nOne end lands first.\n')
        self.write(CARD, '---\nwhat: mud that keeps a print\n---\n# Mud\n')

    def refused(self, wanted):
        self.assertIn(wanted, self.no('hand-in', 'fall', FILM))

    def test_what_keeps_the_door_shut(self):
        self.refused('no look-back of this job')
        self.yes('look-back', 'fall')
        self.refused('still the empty form')
        self.write(BACK, look_back())
        self.refused('names no file that was really changed')
        self.refused('nothing new stands where it says')
        self.learn()
        self.write(BACK, look_back(last='We learned a lot.'))
        self.refused('lacks its last sentence')
        self.write(BACK, look_back(won=''))
        self.refused('what did you win?')
        self.write(BACK, look_back())
        said = self.yes('hand-in', 'fall', FILM)
        for wanted in (LEARNED, PAGE, 'mud that keeps the print', CARD):
            self.assertIn(wanted, said)

    def test_only_what_the_next_maker_is_handed_counts(self):
        self.learn()
        for name in ('departments/motion/journal.md', 'departments/production/open/a-page.md', 'output/harbour/fall.py'):
            self.write('studio/' + name, 'changed')
            self.write(BACK, look_back(changed=f'changed: `studio/{name}`'))
            self.refused('names no file that was really changed')

    def test_what_was_won_may_be_a_picture(self):
        self.learn()
        (self.top / 'studio/stock/matter/mud/proof.png').write_bytes(b'\x89PNG\xff\xfe')
        self.write(BACK, look_back(won='Won: mud that keeps the print of the hull -> kept: `studio/stock/matter/mud/proof.png`'))
        said = self.yes('hand-in', 'fall', FILM)
        self.assertIn('proof.png', said)
        self.assertNotIn('\ufffd', said)

    def test_an_honest_nothing(self):
        self.write(BACK, look_back('Nothing new', 'Nothing won: all fine'))
        self.refused('names no file')
        self.write(BACK, look_back('\nNothing new: the page on falls was right in every single point of it', 'Nothing won: it is the same fall as before, only slower at its end'))
        self.yes('hand-in', 'fall', FILM)

    def test_each_piece_needs_its_own(self):
        self.learn()
        self.write(BACK, look_back())
        self.yes('hand-in', 'fall', FILM)
        os.utime(self.top / BACK, (time.time() - 5,) * 2)  # two files of one moment have one time
        self.write('studio/output/b.png', 'two')
        self.assertIn('older than this piece', self.no('hand-in', 'fall', 'studio/output/b.png'))
        self.write(BACK, look_back() + '\n')
        self.refused('names no file that was really changed')
        self.write(PAGE, '# A fall\n\nOne end lands first, and the other a fifth of a second later.\n')
        self.yes('hand-in', 'fall', 'studio/output/b.png')

    def test_the_patron_gets_only_what_was_handed_in_and_hears_nothing_of_it(self):
        note = 'The boat falls, a first try; the mud is a stand-in'
        self.assertIn('not handed in', self.no('sent', FILM, note))
        self.learn()
        self.write(BACK, look_back())
        self.yes('hand-in', 'fall', FILM)
        self.assertIn('gate', self.no('sent', FILM, note))
        self.yes('gate', 'show', FILM, *['I looked at it whole and twice'] * 6)
        self.assertNotIn('We learned', self.yes('sent', FILM, note) + self.page('studio/verdicts/sent.md'))
        self.write(FILM, 'another')
        self.assertIn('another file now', self.no('sent', FILM, note))

    def test_the_director_hears_of_it_until_the_review(self):
        self.learn()
        self.write(BACK, look_back())
        self.assertIn('nothing of this job was handed in', self.no('gate', 'review', 'fall', *['I looked at it whole and twice'] * 6))
        self.yes('hand-in', 'fall', FILM)
        self.assertIn('YOU HAVE NOT REVIEWED', self.yes('clock'))
        self.assertIn(LEARNED, self.yes('hand-in'))
        self.assertIn(PAGE, self.yes('hand-in', 'fall'))
        self.yes('want', 'fall', 'I want one end to land first.')
        self.write('studio/departments/motion/journal.md', '# Journal\n\nWe can let a boat fall.\n')
        self.yes('gate', 'review', 'fall', *['I looked at it whole and twice'] * 6)
        self.assertNotIn('YOU HAVE NOT REVIEWED', self.yes('clock'))


@unittest.skipUnless(shutil.which('git'), 'git is not installed')
class HandInWithGit(HandIn):
    """The same rules where git knows every line."""
    git = True

    def test_the_difference_is_kept(self):
        self.learn()
        self.write(BACK, look_back())
        self.commit()       # long ago, for git: only the date of the commit counts
        self.refused('names no file')
        self.write(PAGE, '# A fall\n\nOne end lands first, then the other.\n')
        self.write(CARD, '---\nwhat: mud that keeps a print for long\n---\n# Mud\n')
        self.yes('hand-in', 'fall', FILM)
        [kept] = [json.loads(p.read_text(encoding='utf-8')) for p in (self.top / 'studio/departments/production/open/hand-ins').glob('*.json')]
        self.assertIn('-One end lands first.\n+One end lands first, then the other.', kept['changed'][0]['diff'])

    def test_a_page_that_was_only_touched_is_not_changed(self):
        self.learn()
        self.commit()
        self.write(BACK, look_back())
        os.utime(self.top / PAGE)
        self.refused('names no file')


if __name__ == '__main__':
    unittest.main()
