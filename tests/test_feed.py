"""Posts, comments, and who is told of them: the rules on plain data, the command as makers call it, and many at once."""
import json
import os
import re
import subprocess
import sys
import unittest
from datetime import datetime

import studio
from greenlight.core import feed, told
from greenlight.disk import append_line, read, write


def post(id_, who='glass', place='sea/wave', kind='test', file='out/falls-b.png', words='first falls', when='2027-03-02T14:00:00'):
    return feed.Event(id_, when, who, 'post', place, kind=kind, file=file, words=words)


def comment(id_, who, of, words='too slow', place='sea/wave', to='', when='2027-03-02T14:01:00'):
    return feed.Event(id_, when, who, 'comment', place, of=of, to=to, words=words)


def due(events, me, follows=('sea/wave',), seen=(), together_at=0, now=10_000, **more):
    return told.due(events, me, follows, seen, together_at, now, **more)


class Rules(unittest.TestCase):
    def test_a_line_and_back(self):
        e = feed.Event('patron-1', '2027-03-02T14:00:00', 'patron', 'comment', 'sea/wave', of='glass-1', to='storm-2', at=0.0, words='Größer "so" -> da', pictures=('a.png',))
        self.assertEqual(feed.parse(feed.line(e), 'sea/wave'), [e])
        self.assertNotIn('place', json.loads(feed.line(e)))

    def test_a_broken_line_hides_no_other(self):
        text = '\n'.join([feed.line(post('glass-1')), '{"id": "half', '[1]', '7', '{"id": "x"}', '', feed.line(post('glass-2'))])
        self.assertEqual([e.id for e in feed.parse(text)], ['glass-1', 'glass-2'])

    def test_a_name_is_numbered_by_its_own_events(self):
        events = [post('glass-9'), post('glass-10'), post('glass-drop-40')]
        self.assertEqual((feed.next_id(events, 'glass'), feed.next_id(events, 'storm')), ('glass-11', 'storm-1'))

    def test_the_post_of_a_comment(self):
        events = [post('glass-1'), comment('storm-1', 'storm', 'glass-1')]
        self.assertEqual(feed.post_of(events, 'storm-1').id, 'glass-1')
        self.assertIsNone(feed.post_of(events, 'storm-2'))

    def test_own_post_own_comment_and_own_name_are_told_at_once(self):
        events = [post('glass-1'), comment('storm-1', 'storm', 'glass-1'), comment('light-1', 'light', 'glass-1', to='storm-1'),
                  comment('sound-1', 'sound', 'glass-1', '@mist look')]
        now = {'together_at': 9_999, 'now': 10_000}
        self.assertEqual(due(events, 'glass', **now).ids, ['storm-1', 'light-1', 'sound-1'])
        self.assertIn('light answered you under glass\'s test falls-b.png', due(events, 'storm', **now).lines[0])
        self.assertIn('called you', due(events, 'mist', follows=(), **now).lines[0])
        self.assertEqual(due(events, 'someone', **now).lines, [])

    def test_the_patron_and_the_director_are_told_at_once_where_one_follows(self):
        for lead in ('patron', 'director'):
            events = [post('glass-1'), comment(f'{lead}-1', lead, 'glass-1')]
            self.assertEqual(due(events, 'storm', together_at=9_999).ids, [f'{lead}-1'])
            self.assertEqual(due(events, 'storm', follows=(), together_at=9_999).ids, [])

    def test_the_rest_comes_together_after_a_quarter_of_an_hour_or_after_a_post(self):
        events = [post('glass-1'), comment('light-1', 'light', 'glass-1')]
        self.assertEqual(due(events, 'storm', together_at=9_500).ids, [])
        self.assertEqual(due(events, 'storm', together_at=9_500, posted=True).lines, ['glass posted a test: falls-b.png. 1 comment  [glass-1]'])
        late = due(events, 'storm', together_at=9_000)
        self.assertEqual((late.ids, late.together_at), (['glass-1', 'light-1'], 10_000))
        self.assertEqual(due(events, 'storm', seen=late.ids).lines, [])

    def test_five_lines_at_most_and_all_of_them_count_as_told(self):
        events = [post(f'glass-{k}') for k in range(9)]
        found = due(events, 'storm')
        self.assertEqual((len(found.lines), len(found.ids)), (6, 9))
        self.assertIn('and 4 more', found.lines[-1])

    def test_a_name_inside_a_longer_name_calls_nobody(self):
        self.assertTrue(told.named('see @glass, please', {'glass'}))
        self.assertFalse(told.named('see @glass-drop and a@glass', {'glass'}))


class Sleep(unittest.TestCase):
    def test_an_old_post_reads_as_before(self):
        e = feed.parse('{"id": "glass-1", "when": "2027-03-02T14:00:00", "who": "glass", "what": "post", "words": "first falls"}')[0]
        self.assertEqual((e.touches, e.asks), ((), ''))
        self.assertNotIn('touches', json.loads(feed.line(e)))

    def test_asleep_for_an_hour_unless_woken(self):
        now = datetime(2027, 3, 2, 15, 0)
        asleep = {'since': '2027-03-02T14:30:00', 'waits': 'x'}
        self.assertEqual(feed.sleeping(asleep, '', now), 'x')
        self.assertEqual(feed.sleeping(asleep, '2027-03-02T14:29:59', now), 'x')
        for woke in ('2027-03-02T14:30:00', '2027-03-02T14:45:00'):
            self.assertIsNone(feed.sleeping(asleep, woke, now))
        self.assertIsNone(feed.sleeping(asleep, '', datetime(2027, 3, 2, 15, 31)))
        self.assertIsNone(feed.sleeping(None, '', now))


class Feeds(studio.Studio):
    where = 'studio/areas'

    def setUp(self):
        super().setUp()
        self.set('GREENLIGHT_ME', None)
        self.yes('new', 'area', 'harbour', 'The sea goes out and does not come back.')
        self.yes('new', 'piece', 'harbour/first-boat', 'A rope goes tight, and a boat lies down on its side.')

    def post(self, who='motion-1', words='The fall stands in grey now.'):
        said = self.yes('feed', 'post', 'harbour/first-boat', who, 'test', self.write('studio/output/harbour/first-boat/grey.png', 'x'), words)
        return re.search(r'posted: (\S+)', said)[1]

    def patron_says(self, of, words, **more):
        """As the site writes it"""
        e = {'id': 'patron-1', 'when': '2027-03-02T14:05:00', 'who': 'patron', 'what': 'comment', 'of': of, 'words': words, **more}
        append_line(self.top / self.where / 'harbour/first-boat/room/feed.jsonl', json.dumps(e))

    def test_a_post_a_comment_and_an_answer_to_it(self):
        self.assertEqual(self.post(), 'motion-1-1')
        self.assertIn('posted a test: studio/output/harbour/first-boat/grey.png', self.yes('room', 'harbour/first-boat', 'read'))
        self.yes('feed', 'comment', 'sound-1', 'motion-1-1', 'It lands twice', '--at', '2.5')
        self.assertIn('sound-1 commented on your test grey.png', self.yes('feed', 'waiting', 'motion-1'))
        self.assertIn('Nothing waits', self.yes('feed', 'waiting', 'motion-1'))
        self.yes('feed', 'comment', 'motion-1', 'motion-1-1', 'Once now', '--to', 'sound-1-1')
        self.assertIn('answered you', self.yes('feed', 'waiting', 'sound-1'))
        self.yes('feed', 'comment', 'light-1', 'motion-1-2', 'Better')       # a comment named in place of the post
        self.yes('feed', 'took', 'motion-1', 'sound-1-1')
        seen = self.yes('feed', 'open', 'motion-1', 'motion-1-1')
        self.assertIn('- sound-1 at second 2.5: It lands twice  [sound-1-1]  motion-1 took it', seen)
        self.assertIn('- light-1 to motion-1-2: Better', seen)
        self.no('feed', 'comment', 'light-1', 'motion-1-1', 'To whom?', '--to', 'nobody-3')

    def test_what_is_refused(self):
        self.post()
        self.assertIn('Only the patron', self.no('feed', 'comment', 'patron', 'motion-1-1', 'I like it'))
        self.assertIn('Nobody posted', self.no('feed', 'comment', 'light-1', 'motion-9', 'Where?'))
        self.no('feed', 'post', 'harbour/nowhere', 'light-1', 'test', '-', 'One line that is long enough.')
        self.no('feed', 'post', 'harbour/first-boat', 'light-1', 'test', 'gone.png', 'One line that is long enough.')
        self.no('feed', 'post', 'harbour/first-boat', 'light-1', 'question', '-', ' ')

    def test_a_post_says_whom_it_touches_and_what_it_asks(self):
        for short in ('first falls', 'grey'):
            self.assertIn('too short', self.no('feed', 'post', 'harbour/first-boat', 'motion-1', 'test', '-', short))
        self.assertIn('No department nobody', self.no('feed', 'post', 'harbour/first-boat', 'motion-1', 'test', '-', 'The rope is wet now.', '--touches', 'nobody'))
        self.yes('feed', 'post', 'harbour/first-boat', 'motion-1', 'test', '-', 'The rope is wet now.', '--touches', 'sound,light', '--asks', 'Does it creak?')
        e = feed.parse(read(self.top / self.where / 'harbour/first-boat/room/feed.jsonl'))[0]
        self.assertEqual((e.touches, e.asks), (('sound', 'light'), 'Does it creak?'))
        self.assertIn('Touches: sound, light\nAsks: Does it creak?', self.yes('feed', 'open', 'sound-1', 'motion-1-1'))

    def test_who_sleeps_is_not_late_until_it_speaks_is_woken_or_too_long(self):
        self.yes('begin', 'rope-sound', 'harbour/first-boat', 'sound')
        self.assertIn('THE BOARD OF YOUR SHOT', self.page('cache/greenlight/begin/rope-sound.txt'))
        self.yes('board', 'add', 'rope-sound', 'harbour/first-boat', '0', 'the creak')
        self.assertIn('End your turn now', self.yes('feed', 'sleep', 'rope-sound', 'harbour/first-boat', 'the camera'))
        self.assertIn('asleep, waits for the camera', self.yes('board'))
        self.assertIn('asleep, waits for the camera', self.yes('clock'))
        self.post('rope-sound')
        self.assertNotIn('asleep', self.yes('board'))
        self.yes('feed', 'sleep', 'rope-sound', 'harbour/first-boat')
        self.assertIn('asleep', self.yes('board'))
        self.write('cache/greenlight/news/rope-sound.json', json.dumps({'told': [], 'woke': '2999-01-01T00:00:00'}))
        self.assertNotIn('asleep', self.yes('board'))

    def test_what_was_handed_between_steps_is_not_told_again(self):
        self.yes('begin', 'rope-sound', 'harbour/first-boat', 'sound')
        first = self.post(words='@sound does the rope sing now?')
        self.write('cache/greenlight/news/rope-sound.json', json.dumps({'told': [first]}))
        self.assertIn('Nothing waits', self.yes('feed', 'waiting', 'rope-sound'))

    def test_who_begins_follows_and_hears_beneath_any_command(self):
        self.yes('begin', 'rope-sound', 'harbour/first-boat', 'sound')
        self.post(words='@sound does the rope sing now?')
        self.set('GREENLIGHT_ME', 'rope-sound')
        said = self.yes('heard')
        self.assertIn('--- rope-sound, this waits for you', said)
        self.assertIn('motion-1 posted a test and calls you', said)
        self.assertNotIn('waits for you', self.yes('heard'))
        self.yes('feed', 'leave', 'rope-sound', 'harbour/first-boat')
        self.post(words='Here is another one of them.')
        self.assertIn('Nothing waits', self.yes('feed', 'waiting', 'rope-sound'))

    def test_a_fault_in_the_feed_stops_no_command(self):
        self.post()
        self.yes('feed', 'follow', 'rope-sound', 'harbour/first-boat')
        self.set('GREENLIGHT_ME', 'rope-sound')
        for broken in ('not json', '[]', '{"told": 7}'):
            self.write('cache/greenlight/feed/rope-sound.json', broken)
            self.yes('heard')
        self.set('GREENLIGHT_ME', '../no name')
        self.yes('heard')

    def test_the_patrons_comment_wakes_the_director_once_and_reaches_the_maker(self):
        self.post()
        self.call('watch', '--wait', 0)
        self.patron_says('motion-1-1', 'Let it fall slower.', at=2.5, pictures=['studio/vision/marks/a.png'])
        woke = self.yes('watch', '--wait', 0)
        self.assertIn('under motion-1\'s test grey.png at second 2.5: Let it fall slower. {picture studio/vision/marks/a.png}', woke)
        self.no('watch', '--wait', 0)
        self.assertIn('patron commented on your test', self.yes('feed', 'waiting', 'motion-1'))
        self.assertIn('Let it fall slower.', self.yes('feed', 'open', 'motion-1', 'motion-1-1'))

    def test_a_file_they_bring_wakes_the_director(self):
        self.call('watch', '--wait', 0)
        self.write('intake/a-lamp.png', 'x')
        self.assertIn('file: intake/a-lamp.png', self.yes('watch', '--wait', 0))
        self.no('watch', '--wait', 0)

    def test_ticking_a_note_off_is_no_news(self):
        self.write('studio/vision/notes.md', '# Notes\n\n- [ ] 2027-03-02 14:06 | film | Quieter\n')
        self.call('watch', '--wait', 0)
        self.write('studio/vision/notes.md', '# Notes\n\n- [x] 2027-03-02 14:06 | film | Quieter -> It is.\n')
        self.no('watch', '--wait', 0)

    def test_the_hand_in_shows_what_was_never_opened(self):
        self.yes('begin', 'boat-fall', 'harbour/first-boat', 'motion')
        self.post('boat-fall')
        self.yes('feed', 'comment', 'light-1', 'boat-fall-1', 'The lamp is late')
        self.call('look-back', 'boat-fall')
        self.assertIn('light-1 on grey.png: The lamp is late', self.call('look-back', 'boat-fall')[1])
        self.yes('feed', 'open', 'boat-fall', 'boat-fall-1')
        self.assertNotIn('The lamp is late', self.call('look-back', 'boat-fall')[1])

    def test_many_at_once_lose_no_line_and_no_name_is_given_twice(self):
        env = {**os.environ, 'PYTHONPATH': str(studio.TOP / 'src')}
        say = lambda who, k: subprocess.Popen([sys.executable, '-m', 'greenlight', 'feed', 'post', 'harbour/first-boat', who, 'test', '-', f'This is take number {k}.'],
                                              env=env, stdout=subprocess.DEVNULL)
        running = [say(who, k) for who in ('light-1', 'sound-1') for k in range(5)]
        self.assertEqual([p.wait(60) for p in running], [0] * 10)
        events = feed.parse(read(self.top / self.where / 'harbour/first-boat/room/feed.jsonl'))
        self.assertEqual(sorted(e.id for e in events), sorted(f'{who}-{k}' for who in ('light-1', 'sound-1') for k in range(1, 6)))


class Moved(Feeds):
    """The same in a production that keeps its pieces elsewhere."""
    where = 'slate'

    def lay_down(self):
        super().lay_down()
        settings = json.loads(self.page('greenlight.json'))
        settings['paths'] = {'areas': 'slate'}
        write(self.top / 'greenlight.json', json.dumps(settings))
        (self.top / 'slate').mkdir()



class InARoom(studio.Studio):
    def test_an_agent_that_was_called_speaks_only_as_itself(self):
        self.yes('new', 'area', 'harbour', 'The sea goes out and does not come back.')
        self.set('GREENLIGHT_ROOM', 'harbour')
        self.set('GREENLIGHT_ROOM_ME', 'light harbour-light')
        for who in ('director', 'patron', 'Patron', 'sound'):
            self.assertIn('speak only as yourself', self.no('room', 'harbour', 'say', who, 'Go on'))
        self.assertIn('speak only as yourself', self.no('feed', 'follow', 'director', 'harbour'))
        self.yes('room', 'harbour', 'say', 'light', 'It is wet')
        self.yes('room', 'harbour', 'say', 'harbour-light', 'It is wet')


if __name__ == '__main__':
    unittest.main()
