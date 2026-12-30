"""A command that is TypeScript by now answers through the Python as if nothing lay between."""
import os
import unittest

import studio


class HandedOver(studio.Studio):
    def test_the_words_the_folder_and_the_code_come_through(self):
        self.yes('new', 'area', 'harbour', 'The sea goes out.')
        self.set('GREENLIGHT_PRODUCTION', None)
        before = os.getcwd()
        self.addCleanup(os.chdir, before)
        os.chdir(self.top / 'studio/areas/harbour')
        said = self.yes('begin', 'boat', 'harbour', 'motion', '--for', 'a hull of “wet” wood, größer')
        self.assertIn('searched with: "boat. a hull of “wet” wood, größer"', said)
        self.assertIn('| boat | harbour | motion', self.page('studio/departments/production/open/begun.md'))
        self.assertIn('No department puppets', self.no('begin', 'boat', 'harbour', 'puppets'))
        code, said = self.call('begin', 'boat')
        self.assertEqual(code, 2)
        self.assertIn('it lacks PLACE', said)

    def test_without_node_it_says_what_is_missing(self):
        self.set('PATH', '')
        self.assertIn('Node 24', self.no('begin', 'boat', '-', 'production'))


if __name__ == '__main__':
    unittest.main()
