"""The rules, on plain text and plain numbers."""
import tempfile
import unittest
from datetime import datetime
from pathlib import Path

import studio  # noqa: F401  finds the package
from greenlight import production
from greenlight.core import gates, looking, lookbacks, notes, offer, order, pace, pages, record, sight, sweep, talk, times, verdicts, way
from greenlight.disk import Refusal


class Pages(unittest.TestCase):
    def test_a_page_says_what_it_is(self):
        page = pages.top('why a boat falls', 'raw', 'seen', 'boat', 'The boat') + 'Text.'
        self.assertEqual(pages.faults(page), [])
        self.assertEqual(pages.what(page), 'why a boat falls')

    def test_a_missing_or_strange_head_is_named(self):
        self.assertEqual(pages.faults('# Only a title'), ['has no head'])
        page = pages.top('x', 'perfect', 'seen', 'boat', 'x')
        self.assertIn('state', pages.faults(page)[0])

    def test_a_time_without_a_year_lies_in_the_past(self):
        now = datetime(2027, 1, 2, 9, 0)
        self.assertEqual(times.when('12-30 10:00', now), datetime(2026, 12, 30, 10))
        self.assertEqual(times.when('01-01 10:00', now), datetime(2027, 1, 1, 10))
        self.assertEqual(times.when('01-02 09:30', now), datetime(2027, 1, 2, 9, 30), 'planned for the next half hour')
        self.assertIsNone(times.when('soon', now))


class Standing(unittest.TestCase):
    def test_the_environment_may_not_lead_out_of_the_production_we_stand_in(self):
        with tempfile.TemporaryDirectory() as folder:
            one, two, outside = (Path(folder).resolve() / name for name in ('one', 'two', 'outside'))
            for top in (one, two):
                (top / 'deep').mkdir(parents=True)
                (top / 'greenlight.json').write_text('{"name": "x"}', encoding='utf-8')
            outside.mkdir()
            names_one = {'GREENLIGHT_PRODUCTION': str(one)}
            self.assertEqual(production.find(one / 'deep', names_one).top, one)
            self.assertEqual(production.find(outside, names_one).top, one)
            self.assertEqual(production.find(two / 'deep', {}).top, two)
            with self.assertRaises(Refusal):
                production.find(two / 'deep', names_one)


class Verdicts(unittest.TestCase):
    one = verdicts.Verdict('Tilt', 'studio/output/harbour/first-boat/tilt-1.mp4', 'It "falls" well.', '2027-03-02 14:05', 'typed in the site', 'loved', ['motion', 'sound'])

    def test_what_is_written_is_read_again(self):
        page = verdicts.put_on_top('# Verdicts\n', verdicts.render(self.one))
        [read] = verdicts.verdicts(page)
        self.assertEqual((read.file, read.grade, read.about, read.at), (self.one.file, 'loved', ['motion', 'sound'], '2027-03-02 14:05'))
        self.assertEqual(read.words, "It 'falls' well.")

    def test_the_newest_stands_on_top_and_an_answer_goes_to_its_own_entry(self):
        page = '# Verdicts\n'
        for title in ('old', 'new'):
            self.one.title = title
            page = verdicts.put_on_top(page, verdicts.render(self.one))
        self.assertEqual([v.title for v in verdicts.verdicts(page)], ['new', 'old'])
        page = verdicts.with_answer(page, verdicts.blocks(page)[1], 'slower now', '2027-03-03 09:00')
        self.assertEqual([bool(v.came_of_it) for v in verdicts.verdicts(page)], [False, True])

    def test_what_still_waits(self):
        shown = [verdicts.Sent('t', f, m, '') for f, m in (('a', '1'), ('b', '2'), ('c', '3'), ('d', '4'))]
        self.assertEqual([s.file for s in verdicts.waiting(shown, {'a'}, {'2'}, {'c'})], ['d'])

    def test_a_piece_follows_from_the_folder(self):
        self.assertEqual(verdicts.piece_of('out/harbour/boat/x.mp4', 'out'), 'harbour/boat')
        self.assertEqual(verdicts.piece_of('out/harbour/x.mp4', 'out'), 'harbour')
        self.assertEqual(verdicts.piece_of('elsewhere/x.mp4', 'out'), 'film')


class Gates(unittest.TestCase):
    asked = ['What did you watch?', 'What is worst?']

    def test_an_answer_must_say_something(self):
        self.assertEqual(len(list(gates.faults(self.asked, ['yes', 'second six, where nothing moves']))), 1)
        self.assertTrue(list(gates.faults(self.asked, ['tilt-1, whole, twice, with sound on'])))

    def test_no_shuts_it_and_the_newest_counts(self):
        shut = gates.entry('2027-03-02 14:00', 'show', 'a.mp4', ['NO: I have not watched it yet', 'fine'])
        opened = gates.entry('2027-03-02 15:00', 'show', 'a.mp4', ['I watched it whole just now', 'fine'])
        self.assertFalse(gates.is_open(shut, 'show', 'a.mp4'))
        self.assertTrue(gates.is_open(opened + '\n' + shut, 'show', 'a.mp4'))
        self.assertFalse(gates.is_open(opened, 'show', 'b.mp4'))

    def test_the_shared_list_has_every_gate(self):
        lists = gates.questions((studio.TOP / 'craft/production/checks/director.md').read_text(encoding='utf-8'))
        self.assertEqual(list(lists), ['start', 'remark', 'handout', 'review', 'show', 'close', 'hour'])
        self.assertTrue(all(3 <= len(q) <= 6 for q in lists.values()))


class LookBacks(unittest.TestCase):
    def test_the_empty_form_is_seen(self):
        form = lookbacks.form('boat', '2027-03-02')
        self.assertEqual(list(lookbacks.lacks(form, True, 1, 1)), ['the look-back is still the empty form'])
        self.assertEqual((lookbacks.learned(form), lookbacks.won(form)), ('', []))

    def test_files_and_lines_for_others(self):
        text = 'changed: `a/b.md`, c.py\n- [ ] motion, light: later\n- [ ] nobody: lost\n- [x] sound: done'
        self.assertEqual(lookbacks.changed_files(text), ['a/b.md', 'c.py'])
        self.assertEqual(lookbacks.open_lines(text, ['motion', 'light', 'sound']), ['- [ ] motion, light: later'])

    def test_nothing_new_needs_a_reason(self):
        self.assertFalse(lookbacks.nothing_new('Nothing new: all fine'))
        self.assertTrue(lookbacks.nothing_new('Nothing new: the page on ropes was right in every single point'))

    def test_what_was_won_and_learned(self):
        text = ('- **Won:** a rope that sings before it moves -> kept: `stock/sound/rope`.\nWon: ropes -> kept: a.md\n'
                '*We learned that ropes sing, so from now on they lead.*\n')
        self.assertEqual(lookbacks.won(text), [('a rope that sings before it moves', 'stock/sound/rope')])
        self.assertEqual(lookbacks.learned(text), 'We learned that ropes sing, so from now on they lead.')
        self.assertEqual(lookbacks.learned('We learned a lot.'), '')


class Talk(unittest.TestCase):
    def test_who_is_spoken_to(self):
        self.assertTrue(talk.speaks_to('light', 'sound', 'light: give me six seconds'))
        self.assertTrue(talk.speaks_to('light-2', 'sound', 'Good. motion, light: later please'))
        self.assertTrue(talk.speaks_to('light', 'director', 'We begin.'))
        self.assertFalse(talk.speaks_to('light', 'sound', 'I like the lamp in the fog.'))
        self.assertFalse(talk.speaks_to('light', 'light', 'all: here it is'))


class Order(unittest.TestCase):
    def ticket(self, who, came, guess, behind=False):
        return dict(who=who, what='x', came=came, guess=guess, behind=behind)

    def names(self, tickets, now):
        return [t['who'] for t in order.line(tickets, now)]

    def test_short_goes_first(self):
        self.assertEqual(self.names([self.ticket('long', 0, 600), self.ticket('short', 5, 5)], 10), ['short', 'long'])

    def test_nobody_waits_forever(self):
        self.assertEqual(self.names([self.ticket('short', 690, 3), self.ticket('long', 0, 6000)], 700), ['long', 'short'])

    def test_behind_gives_way(self):
        self.assertEqual(self.names([self.ticket('night', 0, 5, True), self.ticket('day', 900, 600)], 1000), ['day', 'night'])

    def test_a_guess_comes_from_like_jobs(self):
        turns = [('a', 'frame 1 of 9', 10), ('a', 'frame 2 of 9', 12), ('a', 'load', 90)]
        self.assertEqual(order.guess(turns, 'a', 'frame 7 of 9'), 12)
        self.assertEqual(order.guess([], 'a', 'x'), order.UNKNOWN)

    def test_when_to_let_others_in(self):
        self.assertFalse(order.should_give(500, False, []))
        self.assertTrue(order.should_give(1, True, [self.ticket('a', 0, 5)]))
        self.assertFalse(order.should_give(10, False, [self.ticket('a', 0, 5)]))
        self.assertTrue(order.should_give(40, False, [self.ticket('a', 0, 5)]))
        self.assertFalse(order.should_give(40, False, [self.ticket('a', 0, 50)]))
        self.assertFalse(order.should_give(110, False, [self.ticket('a', 0, 5)], after=121), 'a warm set comes home in one turn')

    def test_work_that_gives_way_gives_to_its_own_kind_after_twenty_minutes(self):
        others = [self.ticket('a', 0, 5, True)]
        self.assertFalse(order.should_give(1100, True, others))
        self.assertTrue(order.should_give(1200, True, others))
        self.assertFalse(order.should_give(9999, False, others))

    def test_who_stood_aside_comes_after_those_he_let_in(self):
        first, second = {**self.ticket('film', 100, 5), 'gave': ['2']}, {**self.ticket('still', 90, 500), 'ticket': '2'}
        self.assertEqual(self.names([first, second], 100), ['still', 'film'])
        self.assertEqual(self.names([first], 100), ['film'])
        self.assertEqual(self.names([first, self.ticket('night', 0, 5, True)], 100), ['film', 'night'])

    def test_a_makers_word(self):
        self.assertEqual([order.word(w) for w in ('5', 5, None, '', 'soon', 0, -1, 601, 'nan')], [5, 5] + [None] * 7)
        self.assertFalse(order.broken(1, 9))
        self.assertTrue(order.broken(1, 9.1))
        self.assertFalse(order.broken(None, 999))
        self.assertTrue(order.should_give(16, False, [self.ticket('a', 0, 500)], said=5), 'whoever broke the word hands on at once')
        self.assertFalse(order.trusted([dict(who='a', broken=True)], 'a'))
        self.assertTrue(order.trusted([dict(who='a', broken=True)], 'b'))


class Leaving(unittest.TestCase):
    """What sticks to a page that wants to leave its film."""

    def kinds(self, text, names=(), said=()):
        return [kind for _, kind, _ in offer.leaks(text, names, said)]

    def test_a_clean_page(self):
        self.assertEqual(self.kinds('A heavy thing never lands all at once. See `handbook/weight.md`.', ['Low Tide', 'first-boat'], ['It falls well, I like it a lot']), [])

    def test_names_in_any_dress(self):
        self.assertEqual(self.kinds('in LOW-TIDE we heard, and the first boat too', ['Low Tide', 'first-boat']), ['a name of the film'] * 2)
        self.assertEqual(self.kinds('lowtides', ['low']), [])

    def test_paths_addresses_days(self):
        self.assertEqual(self.kinds(r'see D:\films\x and me@example.org'), ['a mail address', 'a path of one computer'])
        self.assertEqual(self.kinds('on 2027-03-02'), ['a day'])

    def test_the_patron_is_not_quoted(self):
        found = self.kinds('Somebody said: now it\nhas weight, at last.', said=['Now it has weight. Good.'])
        self.assertEqual(found, ["the patron's words"])


class Rest(unittest.TestCase):
    def test_pace(self):
        starts, ends = datetime(2027, 3, 1), datetime(2027, 3, 8)
        self.assertAlmostEqual(pace.line(starts, ends, 96, datetime(2027, 3, 4, 12)), 48)
        self.assertAlmostEqual(pace.line(starts, ends, 96, datetime(2027, 3, 4, 12), 16), 56)
        self.assertEqual(pace.follows(50, 48), 'on the line')
        self.assertTrue(pace.follows(60, 48).startswith('over'))

    def test_the_way_through_keeps_its_order(self):
        page = '# Harbour\n\n| piece | name | seconds | state | what happens |\n|---|---|---|---|---|\n| quay | Quay | 20 | loved | Fog. |\n\nMore.\n'
        page = way.with_piece(page, way.Piece('boat', 'Boat', '30', 'planned', 'It falls.'))
        self.assertEqual([p.piece for p in way.pieces(page)], ['quay', 'boat'])
        self.assertTrue(page.rstrip().endswith('More.'))

    def test_first_sight(self):
        page = '# x\n- meant: a boat falls\n- film: `a.mp4` abc\n'
        self.assertTrue(sight.shut(page, 'abc'))
        page = sight.put(sight.put(page, 'verdict', 'partly'), 'nobody saw', 'the rope')
        self.assertIn('the rope', sight.shut(page, 'abc'))
        page = sight.put(page, 'goes all the same', 'one hears the rope')
        self.assertEqual(sight.shut(page, 'abc'), '')
        self.assertTrue(sight.shut(page, 'another'))
        self.assertEqual(sight.reader_says('**WORD: same**\nNOBODY SAW: nothing'), ('same', 'nothing'))

    def test_a_note_and_its_answer(self):
        line = '- [ ] 2027-03-02 14:05 | harbour | slower please'
        [note] = notes.notes(notes.answered(line, 'two seconds slower', '2027-03-02 15:20'))
        self.assertEqual((note.words, note.answer), ('slower please', 'two seconds slower'))
        self.assertTrue(note.line.endswith(' -> two seconds slower (2027-03-02 15:20)'))
        [old] = notes.notes(line.replace('[ ]', '[x]') + ' -> two seconds slower (of 9)')
        self.assertEqual(old.answer, 'two seconds slower (of 9)')

    def test_what_may_be_swept(self):
        self.assertEqual(sweep.reasons('cache/a.png', 5, 2, set(), set(), set()), [])
        self.assertEqual(len(sweep.reasons('cache/a.png', 1, 2, {'cache/a.png'}, {'cache'}, set())), 3)

    def test_the_record_hides_addresses_and_codes(self):
        home = '/'.join(['C:', 'Users', 'somebody', 'x.md'])
        said = record.masked(f'write to a.b@example.org with sk-abcdefghijklmnop in {home}')
        self.assertEqual(said, 'write to (an address) with (a code) in (home)/x.md')

    def test_dark_and_flashing(self):
        self.assertTrue(looking.dark_seconds([0.] * 24 + [100.] * 24, 24))
        self.assertFalse(looking.dark_seconds([100.] * 48, 24))


if __name__ == '__main__':
    unittest.main()
