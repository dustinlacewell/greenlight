"""Planned events: what the command writes, what it refuses, and whom."""
import json
import unittest
from datetime import datetime, timedelta

import studio
from greenlight.core import plans
from greenlight.disk import read, write

NOW = datetime(2027, 3, 2, 14, 0)
PAGE = 'cache/greenlight/director/planned.json'


class Times(unittest.TestCase):
    def test_they_are_read_and_said(self):
        for when, words in [
            (plans.once('2027-03-02 14:01', NOW), 'once, on 2027-03-02 at 14:01'),
            (plans.hourly(0), 'every hour, on the hour'), (plans.hourly(1), 'every hour, 1 minute past'),
            (plans.daily('09:00'), 'every day at 09:00'),
            (plans.weekly('thu,Monday', '09:00'), 'every Monday and Thursday at 09:00'),
            (plans.weekly('mon,tue,sun', '09:00'), 'every Monday, Tuesday and Sunday at 09:00'),
            (plans.weekly('workdays', '09:00'), 'Monday to Friday at 09:00'),
        ]:
            self.assertEqual(plans.words(when), words)

    def test_what_is_no_time_is_refused(self):
        for bad in (lambda: plans.once('2027-03-02 14:00', NOW), lambda: plans.once('tomorrow', NOW), lambda: plans.once('2027-02-30 09:00', NOW),
                    lambda: plans.hourly(60), lambda: plans.daily('9:00'), lambda: plans.daily('24:00'),
                    lambda: plans.weekly('mon,xyz', '09:00'), lambda: plans.weekly('t', '09:00'), lambda: plans.weekly('', '09:00')):
            with self.assertRaises(plans.NoTime):
                bad()


class Command(studio.Studio):
    def setUp(self):
        super().setUp()
        self.set('CLAUDE_CODE_SESSION_ID', None)

    def events(self):
        return json.loads(read(self.top / PAGE))['events']

    def test_an_event_from_its_beginning_to_its_end(self):
        self.assertIn('Nothing is planned', self.yes('plan', 'list'))
        self.yes('plan', 'add', 'The  night', 'Open what came in.', '--daily', '09:00')
        [event] = self.events()
        self.assertEqual((event['title'], event['words'], event['when']), ('The night', 'Open what came in.', {'every': 'day', 'at': '09:00'}))
        self.assertLess(abs(event['from'] / 1000 - datetime.now().timestamp()), 60)
        self.assertIn('The night: every day at 09:00', self.yes('plan', 'list'))
        self.yes('plan', 'change', event['id'], '--weekly', 'mon,thu', '10:30', '--words', 'Look.')
        self.assertEqual((self.events()[0]['when'], self.events()[0]['words']), ({'every': 'week', 'days': [1, 4], 'at': '10:30'}, 'Look.'))
        self.yes('plan', 'pause', event['id'])
        self.assertTrue(self.events()[0]['paused'])
        self.assertIn('; paused', self.yes('plan', 'list'))
        self.yes('plan', 'pause', event['id'], '--off')
        self.assertNotIn('paused', self.events()[0])
        self.yes('plan', 'drop', event['id'])
        self.assertEqual(self.events(), [])

    def test_a_second_try_is_said_and_goes_with_a_new_time(self):
        ahead, over = (int(datetime(2099, 3, 2, 16).timestamp() * 1000), 1000)
        event = {'id': 'p-1', 'title': 'x', 'words': 'y', 'when': {'every': 'once', 'on': '2027-03-02', 'at': '14:00'}, 'from': 1, 'tried': True,
                 'last': {'at': ahead, 'how': 'again', 'why': 'The limit.'}}

        def lies(**more):
            write(self.top / PAGE, json.dumps({'events': [event | more]}))
        lies(again=ahead)
        said = plans.line(self.events()[0])
        self.assertIn('broke off, comes again 2099-03-02 16:00: The limit.', said)
        self.assertNotIn('over', said)
        self.yes('plan', 'pause', 'p-1')
        self.yes('plan', 'pause', 'p-1', '--off')
        self.assertEqual(self.events()[0]['again'], ahead)
        self.yes('plan', 'change', 'p-1', '--daily', '09:00')
        self.assertFalse({'again', 'tried'} & set(self.events()[0]))
        lies(again=over, paused=True)
        self.yes('plan', 'pause', 'p-1', '--off')
        self.assertFalse({'again', 'tried', 'paused'} & set(self.events()[0]))

    def test_it_says_no(self):
        self.no('plan', 'add', 'x', 'y')
        self.no('plan', 'add', 'x', '--daily', '09:00')
        self.no('plan', 'add', 'x', 'y', '--once', (datetime.now() - timedelta(minutes=1)).strftime('%Y-%m-%d %H:%M'))
        self.no('plan', 'drop', 'p-00000000')
        self.yes('plan', 'add', 'x', 'y', '--hourly')
        self.no('plan', 'change', self.events()[0]['id'])

    def test_a_page_it_cannot_read_stays(self):
        self.write(PAGE, '{"eve')
        self.no('plan', 'add', 'x', 'y', '--hourly', '5')
        self.assertEqual(self.page(PAGE), '{"eve')

    def test_the_hour_check_is_named(self):
        self.settle(director={'hour': 'crew/hour.md'})
        self.assertIn('crew/hour.md', self.yes('plan', 'list'))

    def step(self, **more):
        write(self.top / 'cache/greenlight/director/steps.jsonl', json.dumps({'id': 't', 'kind': 'command', 'asked': 'greenlight plan add x y --hourly', **more}) + '\n')

    def test_a_maker_is_refused_and_the_director_is_not(self):
        add = ('plan', 'add', 'x', 'y', '--hourly')
        self.write('cache/greenlight/director/session.json', '{"session": "s-1"}')
        self.set('CLAUDE_CODE_SESSION_ID', 's-1')
        self.assertIn('Only the patron or the director', self.no(*add))
        self.step(took=5)
        self.no(*add)
        self.step(kind='maker', asked='Build `greenlight plan add`.')     # its order speaks of the command
        self.no(*add)
        self.yes('plan', 'list')
        self.step()
        self.yes(*add)
        self.step(took=5)
        self.set('CLAUDE_CODE_SESSION_ID', 'another')
        self.yes(*add)


if __name__ == '__main__':
    unittest.main()
