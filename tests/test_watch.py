"""`greenlight watch --json`: each thing the patron did has a name of its own, that no change of wording gives anew."""
import json
import unittest

import studio

from greenlight.core import notes, said, verdicts


class Names(unittest.TestCase):
    def test_a_name_belongs_to_the_thing(self):
        first = verdicts.Verdict('A door', 'a.png', 'nice', '2027-03-02 14:03', 'here', 'liked')
        graded = verdicts.Verdict('A door', 'a.png', 'nicer', '2027-03-02 14:03', 'here', 'loved')
        self.assertEqual(said.verdict('harbour', first).id, 'verdict:harbour:2027-03-02 14:03:a.png')
        self.assertEqual(said.verdict('harbour', graded).id, said.verdict('harbour', first).id)
        self.assertTrue(said.verdict('harbour', verdicts.Verdict('A door', '', 'nice', '', '', '')).unnamed)

    def test_two_of_one_name_are_counted(self):
        one = said.heart({'file': 'a.png', 'at': '2027-03-02 14:03'})
        self.assertEqual([s.id for s in said.numbered([one, one])], [one.id, one.id + '#2'])

    def test_what_the_site_adds_to_a_note_gives_no_new_name(self):
        line = '- [ ] 2027-03-02 14:06 | film | Quieter'
        plain, = notes.notes(line)
        more, = notes.notes(line + ' {answered before: no}')
        self.assertEqual(said.note(plain).id, said.note(more).id)


class Listing(studio.Studio):
    def listing(self):
        return json.loads(self.yes('watch', '--json', '--wait', 0).splitlines()[0])

    def test_all_there_is_each_time_and_nothing_remembered(self):
        self.write('intake/a-lamp.png', 'x')
        first = self.listing()
        self.assertIn({'id': 'file:intake/a-lamp.png:1', 'words': 'file: intake/a-lamp.png (0.0 MB)', 'unnamed': False}, first)
        self.assertEqual(self.listing(), first)
        self.assertFalse((self.top / 'cache/greenlight/watch.json').exists())

    def test_the_words_are_those_that_watch_json_holds(self):
        self.call('watch', '--wait', 0)
        self.write('intake/a-lamp.png', 'x')
        self.yes('watch', '--wait', 0)
        kept = json.loads(self.page('cache/greenlight/watch.json'))
        self.assertEqual(sorted(s['words'] for s in self.listing()), sorted(kept))


if __name__ == '__main__':
    unittest.main()
