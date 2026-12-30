"""The pace of the plan's tokens: what is counted, and what the commands say of what the site heard."""
import json
import unittest
from datetime import datetime, timedelta

import studio
from greenlight.core import pace
from greenlight.disk import read, write

NOW = datetime(2027, 3, 5, 18, 0)     # a Friday
RESETS = NOW + timedelta(minutes=100)     # 200 of the 300 minutes are gone


class Counted(unittest.TestCase):
    def test_when_it_is_full(self):
        self.assertEqual(pace.full(80, RESETS, NOW), NOW + timedelta(minutes=50))
        self.assertIsNone(pace.full(50, RESETS, NOW))
        self.assertIsNone(pace.full(0, RESETS, NOW))
        self.assertIsNone(pace.full(30, NOW + timedelta(minutes=281), NOW))
        self.assertEqual(pace.full(100, NOW + timedelta(minutes=299), NOW), NOW)

    def test_it_is_said_plainly(self):
        self.assertEqual(pace.said('The week', 41, datetime(2027, 3, 8, 10), NOW, pace.WEEK),
                         'The week: 41 % used, an even pace stands at 62 %, resets Mon 8 March 10:00')
        self.assertEqual(pace.said('These five hours', 80, RESETS, NOW, pace.FIVE),
                         'These five hours: 80 % used, an even pace stands at 67 %, resets 19:40; full at about 18:50, before the reset')
        self.assertIn('nothing is left before the reset', pace.said('These five hours', 100, RESETS, NOW, pace.FIVE))


class Said(studio.Studio):
    def heard(self, ago=1, week=41, five=80, **more):
        """The site heard it so many minutes ago"""
        at = datetime.now() - timedelta(minutes=ago)
        ms = lambda when: int(when.timestamp() * 1000)
        given = {'at': ms(at), 'week': {'used': week, 'resets': ms(at + timedelta(days=3.5))}}
        if five is not None:
            given['five'] = {'used': five, 'resets': ms(at + timedelta(minutes=100))}
        write(self.top / 'cache/greenlight/allowance.json', json.dumps({**given, **more}))

    def rows(self):
        return [r for r in read(self.top / 'studio/departments/production/open/pace.md').split('\n') if r.startswith('| 2')]

    def test_nobody_types_a_number_where_the_site_knows_it(self):
        self.heard()
        said = self.yes('pace')
        self.assertIn('The week: 41 % used, an even pace stands at 48 %', said)
        self.assertIn('These five hours: 80 % used, an even pace stands at 67 %', said)
        self.assertIn('before the reset', said)
        self.assertIn('41 per cent used, the line stands at 48: the five hours run out: begin nothing new until ', said)
        self.assertEqual(len(self.rows()), 1)
        clock = self.yes('clock')
        self.assertIn('These five hours: 80 % used', clock)
        self.assertIn('begin nothing new until', clock)
        self.assertEqual(len(self.rows()), 1)

    def test_the_week_in_the_settings_is_the_line_while_it_runs(self):
        day = lambda days: (datetime.now() + timedelta(days=days)).strftime('%Y-%m-%d %H:%M')
        self.heard(five=None)
        self.settle(week={'starts': day(-1), 'ends': day(1), 'aim': 60})
        said = self.yes('pace')
        self.assertIn('stands at 30 %', said)
        self.assertNotIn('five hours', said)
        self.settle(week={'starts': day(-9), 'ends': day(-2), 'aim': 60})
        self.assertIn('the line stands at 30: over', self.yes('pace'))

    def test_a_typed_number_goes_before(self):
        self.heard(five=60)
        self.assertIn('50 per cent used, the line stands at 48: on the line', self.yes('pace', '50'))

    def test_what_is_old_broken_or_over_is_not_believed(self):
        for wrong in ({'ago': 21}, {'week': 'much'}, {'at': None}, {'week': None}):
            self.heard(**wrong)
            self.assertIn('No week is set', self.no('pace'))
            self.assertNotIn('PACE', self.yes('clock'))
        write(self.top / 'cache/greenlight/allowance.json', '{"at":')
        self.no('pace')
        self.heard(five=None, ago=5)
        self.assertNotIn('five hours', self.yes('pace'))

    def test_without_the_site_all_is_as_it_was(self):
        self.no('pace')
        day = lambda days: (datetime.now() + timedelta(days=days)).strftime('%Y-%m-%d %H:%M')
        self.settle(week={'starts': day(-1), 'ends': day(1)})
        self.assertIn('48 per cent should be used by now.', self.yes('pace'))
        self.assertIn('nobody has written it down yet. greenlight pace NUMBER', self.yes('clock'))
        self.assertIn('50 per cent used', self.yes('pace', '50'))
