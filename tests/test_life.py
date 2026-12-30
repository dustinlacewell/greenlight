"""A whole small life of one piece, called as an agent calls it."""
import json
import os
import re
import shutil
import sys
import unittest
from pathlib import Path

import studio
from greenlight.disk import mark, read, write

FILM = 'studio/output/harbour/first-boat/tilt-1.mp4'
SAW = 'A boat stands in the mud, a rope pulls tight, and then the boat lies down slowly on its side while nobody is there to see it.'
SHOWN = ['Whole, twice; second three is the worst', 'All three said that a boat falls over', 'A plain good fall, and a small one',
         'The mud is a stand-in, the message says so', 'Two lines, and it names the harbour', 'A heavy thing lands on one end first']
LOOKED = ['I watched tilt-1.mp4 whole, two times', 'The rope is the best we have here', 'It wanted a rope that sings, second one',
          'Like many boats; the rope is ours', 'Second three, worth one more round', 'Back with one fault, the still second three']


class Life(studio.Studio):
    def piece(self):
        self.yes('new', 'area', 'harbour', 'The sea goes out and does not come back.')
        self.yes('new', 'piece', 'harbour/first-boat', 'A rope goes tight, and a boat lies down on its side.')

    def film(self, words='a film'):
        write(self.top / FILM, words)

    def seen(self):
        """First sight, with the drawing of the stills left out: no real film is needed to try the rules."""
        from greenlight.commands import _strangers
        drawn, _strangers.sheets_of = _strangers.sheets_of, lambda film, folder: []
        self.addCleanup(setattr, _strangers, 'sheets_of', drawn)
        heard, _strangers.sound_of = _strangers.sound_of, lambda film: ['No sound.']
        self.addCleanup(setattr, _strangers, 'sound_of', heard)
        self.yes('first-sight', FILM, 'meant', 'A boat falls over in the mud.', 'fog on the quay', 'all the boats')
        self.yes('first-sight', FILM, 'show')
        answer = self.top / 'cache/answer.txt'
        write(answer, SAW)
        for _ in range(3):
            self.assertIn('of 3', self.yes('first-sight', FILM, 'said', answer))
        write(answer, 'All saw it.\nWORD: same\nNOBODY SAW: nothing')
        self.yes('first-sight', FILM, 'judged', answer)

    def moved(self, name):
        return name

    # ---- the steps
    def test_a_fresh_production_says_what_comes_next(self):
        self.assertIn('Everything is in its place', self.yes('place'))
        self.assertIn('greenlight new piece opening/', self.yes('clock'))

    def test_a_long_list_is_cut_and_says_so(self):
        rows = ''.join(f'- [ ] 2027-03-02 14:{k:02} | film | Wish {k}\n' for k in range(20))
        self.write('studio/vision/notes.md', '# Notes\n\n' + rows)
        short, whole = self.yes('clock'), self.yes('clock', '--all')
        self.assertEqual((short.count('Wish'), whole.count('Wish')), (12, 20))
        self.assertIn('and 8 more', short)

    def test_nobody_begins_before_the_film_is_known(self):
        self.change('studio/vision/the-work.md', 'The sea goes out and does not come back.', 'FILL THIS IN')
        self.piece()
        self.assertIn('Nobody has said yet', self.no('begin', 'boat-fall', 'harbour/first-boat', 'motion'))

    def test_the_whole_life(self):
        self.piece()
        self.yes('board', 'add', 'boat-fall', 'harbour/first-boat', 45, 'the fall in grey')
        handed = self.yes('begin', 'boat-fall', 'harbour/first-boat', 'motion')
        copy = (self.top / 'cache/greenlight/begin/boat-fall.txt').read_text(encoding='utf-8')
        self.assertIn(copy.strip(), handed, 'a window may cut a long text off: the whole lies in a file')
        for wanted in ('The sea goes out', 'A rope goes tight', 'What pushes', 'weight.md', 'greenlight look-back boat-fall'):
            self.assertIn(wanted, handed)

        said = self.yes('room', 'harbour/first-boat', 'say', 'motion', 'sound: the hull touches at second two')
        self.assertIn('said in ', said)
        self.assertIn('second two', self.yes('room', 'harbour/first-boat', 'hear', 'sound', '--called', '--wait', 0))
        self.no('room', 'harbour/first-boat', 'hear', 'sound', '--called', '--wait', 0)

        said = self.no('gate', 'review', 'boat-fall', *LOOKED)
        for wanted in ('wanted nothing', 'nothing of this job was handed in', 'no look-back', 'journal'):
            self.assertIn(wanted, said)
        self.yes('want', 'boat-fall', 'I want the rope to sing before anybody sees it.')
        self.film()
        self.look_back()
        self.assertIn('not handed in', self.no('sent', FILM, 'The boat falls, a first try, still rough'))
        self.yes('hand-in', 'boat-fall', FILM)
        self.yes('gate', 'review', 'boat-fall', *LOOKED)
        self.yes('board', 'boat-fall', 'back')

        note = 'The boat falls, a first try; the mud is a stand-in'
        self.assertIn('greenlight gate show', self.no('sent', FILM, note))
        self.assertIn('SHUT', self.no('gate', 'show', FILM, 'NO: I have not watched it yet', *SHOWN[1:]))
        self.yes('gate', 'show', FILM, *SHOWN)
        self.assertIn('first-sight', self.no('sent', FILM, note))
        self.seen()
        self.yes('sent', FILM, note)
        self.assertIn(FILM, self.yes('sent'))

        words = 'The fall is good. It could be slower at the end.'
        self.yes('verdict', FILM, 'liked', words, '--about', 'motion')
        self.assertIn(words, self.yes('begin', 'boat-fall-2', 'harbour/first-boat', 'motion'))
        [sign] = [line.split()[0] for line in self.yes('clock').split('\n') if words in line]
        self.yes('answer', sign, 'the last second is half as fast now')
        self.assertNotIn(words, self.yes('clock'))
        self.assertIn('half as fast', self.page('studio/verdicts/harbour.md'))

    def look_back(self):
        page = 'studio/departments/production/open/look-backs/boat-fall.md'
        self.yes('look-back', 'boat-fall')
        self.assertIn('empty form', self.no('look-back', 'boat-fall') + self.no('gate', 'review', 'boat-fall', *LOOKED))
        lesson = self.write('studio/departments/motion/handbook/one-end-first.md',
                            '---\nwhat: how a heavy thing lands\nstate: argued\nbasis: seen\nfrom: boat-fall, Low Tide\n---\n# One end first\n\nA heavy thing never lands all at once.\n')
        self.change(page, '**What happened:**', '**What happened:** The hull landed flat, like a door.')
        self.change(page, 'What is different for the next maker? Name the file: a page, a check or a tool.', f'changed: `{lesson.split("departments/")[-1]}`')
        self.change(page, 'one line each, `- [ ] DEPARTMENT: what and why`', '\n- [ ] sound: spread the blow over a fifth of a second')
        self.change(page, 'We learned ..., so from now on ...', 'We learned that a heavy thing lands on one end, so from now on every fall has two moments.')
        self.write('studio/stock/matter/hull/card.md', '# A hull that lands on one end\n')
        self.change(page, 'Won: ... -> kept: ...', 'Won: a hull that lands on one end first -> kept: `stock/matter/hull`')
        self.change('studio/departments/motion/journal.md', 'NOBODY HAS WRITTEN HERE YET', 'Written by the first maker')
        self.yes('look-back', 'boat-fall')
        self.assertIn('spread the blow', self.yes('begin', 'boat-blow', 'harbour/first-boat', 'sound'))

    def test_a_parked_job_is_not_late_and_not_forgotten(self):
        self.piece()
        self.yes('board', 'add', 'boat-fall', 'harbour/first-boat', 45, 'the fall in grey')
        board = 'studio/departments/production/open/board.md'
        began = re.search(r'\d{4}-\d\d-\d\d \d\d:\d\d', self.page(board))[0]
        self.change(board, began, '2020-01-01 10:00')
        self.assertIn('LATE', self.yes('clock'))
        self.yes('board', 'boat-fall', 'parked')
        said = self.yes('clock')
        self.assertNotIn('LATE', said)
        self.assertIn('TO GO ON: greenlight board JOB "at work"\n  boat-fall', said)
        self.assertIn('parked: the fall in grey', self.yes('board'))
        self.yes('board', 'boat-fall', 'at work')
        self.assertNotIn('LATE', self.yes('board'))

    def test_a_changed_film_needs_new_strangers(self):
        self.piece()
        self.film()
        self.seen()
        self.yes('gate', 'show', FILM, *SHOWN)
        self.film('another film')
        write(self.top / self.moved('studio/departments/production/open/hand-ins/1.json'), json.dumps({'job': 'x', 'files': [{'path': FILM, 'mark': mark(self.top / FILM)}]}))
        self.assertIn('another', self.no('sent', FILM, 'The boat falls, a second try, still rough'))

    def test_a_production_has_its_own_words_for_strangers(self):
        self.film()
        self.write('studio/departments/production/checks/strangers.md', '# Words\n\n## First sheet\nWhat is on {files}, neighbour? {really}\n\n## How to ask\nThe woman at the kiosk\n')
        said = self.yes('first-sight', FILM, 'look')
        self.assertIn('kiosk', said)
        self.assertIn('neighbour? {really}', read(re.search(r'Read (\S+) and', said)[1]))

    def test_a_maker_is_handed_the_rules_of_the_house(self):
        self.piece()
        self.write('studio/departments/production/handbook/house-rules.md', '# Rules\n\nTwo threads and no more.\n')
        self.write('studio/vision/the-bar.md', '# The bar\n\n' + 'It must be better. ' * 1200)
        self.assertNotIn('must be better. It', self.yes('begin', 'boat-fall', 'harbour/first-boat', 'motion'))
        self.settle(read_whole=['the-bar.md'])
        handed = self.yes('begin', 'boat-fall', 'harbour/first-boat', 'motion')
        for wanted in ('Two threads', 'must be better. It'):
            self.assertIn(wanted, handed)

    def test_a_maker_is_handed_a_list_of_what_the_department_has_for_the_task(self):
        self.piece()
        self.write('studio/departments/motion/finds.md', '---\nwhat: what we found in old films about slow falls\n---\n# Finds\n')
        self.write('studio/departments/motion/techniques/falls/slow.md', '# Slow falls\n\nA slow fall has two moments and a rest.\n')
        self.write('studio/departments/motion/techniques/kites.md', '# Kites\n\nPaper that pulls at a string all day.\n')
        handed = self.yes('begin', 'boat-tilt', 'harbour/first-boat', 'motion', '--for', 'a slow fall')
        home = self.moved('studio/departments/motion/')
        for wanted in ('MATERIALS OF motion', f'- {home}finds.md:1  what we found in old films about slow falls', f'- {home}techniques/falls/slow.md:3  Slow falls'):
            self.assertIn(wanted, handed)
        self.assertNotIn('kites.md', handed)
        self.assertNotIn('NOBODY HAS WRITTEN', handed, 'an empty journal is no material')

    def test_craft_and_this_film_stay_apart_and_both_are_handed_over(self):
        self.piece()
        self.write('studio/vision/departments/motion.md', '---\nwhat: motion here\nstate: argued\nbasis: argued\nfrom: x\n---\n# Motion\n\nNo boat that falls ever bounces here.\n')
        said = self.yes('begin', 'boat-fall', 'harbour/first-boat', 'motion')
        self.assertIn(f'- {self.moved("studio/vision/departments/motion.md")}:9  Motion: No boat that falls ever bounces here.', said)
        self.assertNotIn('ever bounces', self.yes('begin', 'two', 'harbour/first-boat', 'sound'))
        self.write('studio/vision/departments/tailors.md', 'x')
        self.assertIn('tailors.md speaks to a department that does not exist', self.no('place'))

    def test_programs_of_the_production_speak_in_the_clock_and_at_the_gate(self):
        self.film()
        python = Path(sys.executable).as_posix()
        self.write('say.py', 'import sys; print("the tide is late", *sys.argv[1:])')
        self.settle(also={'clock': {'THE TIDE': f'"{python}" say.py', 'BROKEN': 'no-such-program'}, 'show': [f'"{python}" say.py {{file}}']})
        said = self.yes('clock')
        self.assertIn('THE TIDE\n  the tide is late', said)
        self.assertIn('did not run', said)
        self.assertIn(f'the tide is late {FILM}', self.yes('gate', 'show', FILM))

    def test_the_journal_and_the_exam_are_looked_at(self):
        self.piece()
        journal = 'studio/departments/motion/journal.md'
        self.write(journal, '# Journal\n\nWe can let a boat fall.\n')
        os.utime(self.top / self.moved(journal), (1e9, 1e9))
        for k in range(3):
            self.yes('begin', f'fall-{k}', 'harbour/first-boat', 'motion')
        said = self.no('gate', 'review', 'fall-2', *LOOKED)
        self.assertIn('nobody touched the journal', said)
        self.assertIn('never sat its exam', said)
        self.write('studio/departments/motion/exam/exam.md', '# Exam\n\n| job | when | mark |\n|---|---|---|\n| fall-2 | 2099-03-02 | 3 |\n')
        self.assertNotIn('its exam', self.no('gate', 'review', 'fall-2', *LOOKED))

    def test_what_was_said_before_the_move_is_not_asked_for(self):
        self.piece()
        self.film()
        self.yes('verdict', FILM, 'mixed', 'The water is glass.')
        self.assertIn('The water is glass', self.yes('clock'))
        self.settle(since='2099-01-01 09:00')
        self.assertNotIn('The water is glass', self.yes('clock'))
        self.assertIn('The water is glass', self.yes('heard', 'harbour/first-boat'))

    def test_a_heart_keeps_the_very_file(self):
        self.film()
        self.yes('verdict', FILM, '--heart')
        with open(self.top / FILM, 'w') as film:     # in place, as ffmpeg does
            film.write('changed later')
        [heart] = json.loads(next(self.top.rglob('hearts.json')).read_text(encoding='utf-8'))
        self.assertEqual(heart['file'], FILM)
        self.assertEqual(read(self.top / heart['copy']), 'a film')

    def test_a_page_climbs_back(self):
        craft = self.top.parent / 'greenlight/craft'
        shutil.copytree(studio.TOP / 'craft/production', craft / 'production')
        write(craft.parent / 'pyproject.toml', '')
        page = self.write('studio/departments/sound/handbook/many-small-blows.md',
                          '---\nwhat: why a heavy blow is many small ones\nstate: argued\nbasis: seen\nfrom: boat-fall, Low Tide\n---\n# Many small blows\n\nIn Low Tide we heard a door.\n')
        self.assertIn('Low Tide', self.no('offer', page, '--to', craft))
        self.change(page, 'In Low Tide we heard a door.', 'Struck once, a hull sounds like a door.')
        self.change(page, 'boat-fall, Low Tide', 'a maker')
        self.yes('offer', page, '--to', craft)
        self.assertIn('from: offered by a production', read(craft / 'sound/handbook/many-small-blows.md'))
        self.no('offer', page, '--to', craft)

    def test_the_maker_is_shown_what_the_patron_drew(self):
        self.piece()
        self.write('studio/vision/notes.md', '# Notes\n\n- [ ] 2027-03-02 14:09 | harbour/first-boat | What is this? {marked studio/vision/marks/harbour-first-boat/a.png}'
                   '\n- [ ] 2027-03-02 14:10 | harbour/quay | Not for the boat\n')
        self.write('studio/verdicts/harbour.md', f'# Verdicts\n\n## Tilt\n- **the work:** `{FILM}`\n- **words:** "Like this." (2027-03-02 14:05; typed in the site)\n'
                   '- **pictures:** {picture studio/vision/marks/first-boat/b.jpg}\n- **verdict:** liked\n')
        handed = self.yes('begin', 'boat-fall', 'harbour/first-boat', 'motion')
        self.assertIn('harbour-first-boat/a.png', handed)
        self.assertIn('first-boat/b.jpg', handed)
        self.assertNotIn('Not for the boat', handed)

    def test_a_question_and_its_answer(self):
        self.yes('ask', 'Does the sea come back at the end?', 'Never', 'In the last picture', '--pick', 1)
        self.assertIn('Does the sea come back', self.yes('ask') + self.yes('clock'))

    def test_an_area_and_a_folder_below_a_piece_can_talk_and_be_worked_at(self):
        self.piece()
        (self.top / self.moved('studio/areas/harbour/first-boat/rope')).mkdir()
        for where in ('harbour', 'harbour/first-boat/rope'):
            self.yes('room', where, 'say', 'light', 'One lamp for all of it')
            self.assertIn('One lamp', self.yes('room', where, 'read'))
        self.assertIn('A rope goes tight', self.yes('begin', 'rope-sound', 'harbour/first-boat/rope', 'sound'))
        self.no('room', '-', 'read')
        self.assertIn('Everything is in its place', self.yes('place'))

    def test_what_the_patron_said_is_found_wherever_it_was_written_down(self):
        self.piece()
        self.film()
        self.write('studio/verdicts/water.md', f'# Verdicts\n\n## Tilt\n- **the work:** `{FILM}`\n- **words:** "More mud." (2027-03-02 14:05; on the phone)\n- **verdict:** mixed\n')
        self.yes('new', 'piece', 'harbour/quay', 'Fog and a lamp on the quay.')
        write(self.top / 'studio/output/harbour/quay/1.png', 'x')
        write(self.top / 'drawn.png', 'x')
        self.yes('verdict', 'studio/output/harbour/quay/1.png', 'loved', 'This lamp.', '--by', 'at the table', '--picture', 'drawn.png')
        self.yes('verdict', 'studio/output/harbour/quay/1.png', '--heart')
        here, there = self.yes('heard', 'harbour/first-boat'), self.yes('heard', 'harbour')
        self.assertIn('More mud', here)
        self.assertNotIn('This lamp', here)
        self.assertIn('This lamp', there)
        self.assertIn('drawn.png', there)
        self.assertIn('at the table', self.page('studio/verdicts/harbour.md'))
        handed = self.yes('begin', 'boat-fall', 'harbour/first-boat', 'motion')
        self.assertLess(handed.index('More mud'), handed.index('ELSEWHERE'))
        self.assertIn('unchanged', self.yes('heard'))
        write(self.top / 'studio/output/harbour/quay/1.png', 'y')
        self.assertIn('CHANGED', self.yes('heard'))

    def test_hearts_may_be_kept_beside_the_areas(self):
        self.film()
        self.settle(paths={**self.settings_now().get('paths', {}), 'shared_output': 'studio/kept'})
        self.yes('verdict', FILM, '--heart')
        self.assertTrue(list((self.top / 'studio/kept/hearts').iterdir()))

    def test_a_folder_that_is_no_piece_needs_no_row(self):
        self.piece()
        (self.top / self.moved('studio/areas/harbour/sketches')).mkdir()
        self.assertIn('harbour/sketches has no row', self.no('place'))
        self.settle(not_pieces=['sketches'])
        self.yes('place')

    def test_what_was_swept_and_what_was_not(self):
        old = self.top / 'cache/old.png'
        kept = self.top / 'cache/new.png'
        write(old, 'x')
        write(kept, 'x')
        os.utime(old, (1e9, 1e9))
        self.yes('sweep')
        self.assertTrue(old.exists())
        self.yes('sweep', '--do')
        self.assertEqual((old.exists(), kept.exists()), (False, True))

    def test_a_film_that_lies_in_the_owners_film_is_not_swept(self):
        for name in ('stands.mp4', 'other.mp4'):
            write(self.top / 'cache' / name, 'x')
            os.utime(self.top / 'cache' / name, (1e9, 1e9))
        self.write('studio/vision/cut.json', json.dumps({
            'version': 2, 'scenes': [{'id': 'one', 'name': 'One', 'clips': [{'id': 'a', 'shot': 'a'}]}],
            'stands': {'a': 'cache/stands.mp4'}}))
        self.yes('sweep', '--do')
        self.assertEqual(sorted(p.name for p in (self.top / 'cache').glob('*.mp4')), ['stands.mp4'])

    def test_the_patron_wakes_the_director(self):
        self.call('watch', '--wait', 0)
        self.film()
        self.yes('verdict', FILM, 'loved', 'This is the one.')
        self.assertIn('This is the one.', self.yes('watch', '--wait', 0))
        self.no('watch', '--wait', 0)

    def test_init_writes_over_nothing(self):
        self.assertIn('already', self.no('init', str(self.top)))


class Moved(Life):
    """The same life in a production whose folders lie elsewhere, with its settings outside."""

    def lay_down(self):
        super().lay_down()
        settings = json.loads(self.page('greenlight.json'))
        settings['paths'] = {'vision': 'film', 'areas': 'slate', 'verdicts': 'film/verdicts', 'departments': 'crew', 'in_this_film': 'crew-here'}
        for old, new in (('studio/vision/departments', 'crew-here'), ('studio/verdicts', 'film/verdicts'), ('studio/areas', 'slate'), ('studio/departments', 'crew')):
            (self.top / new).parent.mkdir(parents=True, exist_ok=True)
            shutil.move(self.top / old, self.top / new)
        for page in (self.top / 'studio/vision').iterdir():
            shutil.move(page, self.top / 'film' / page.name)
        (self.top / 'studio/vision').rmdir()
        (self.top / 'greenlight.json').unlink()
        outside = self.top.parent / 'settings.json'
        write(outside, json.dumps(settings))
        self.set('GREENLIGHT_CONFIG', str(outside))
        self.was = {'studio/vision/departments/': 'crew-here/', 'studio/vision/': 'film/', 'studio/verdicts/': 'film/verdicts/', 'studio/areas/': 'slate/', 'studio/departments/': 'crew/'}

    def moved(self, name):
        for old, new in getattr(self, 'was', {}).items():
            if name.startswith(old):
                return new + name[len(old):]
        return name

    def page(self, name):
        return super().page(self.moved(name))

    def write(self, name, text):
        return super().write(self.moved(name), text)

    def test_init_writes_over_nothing(self):
        self.assertFalse((self.top / 'studio/vision').exists())
        self.yes('place')
        self.assertFalse((self.top / 'studio/departments').exists())


if __name__ == '__main__':
    unittest.main()
