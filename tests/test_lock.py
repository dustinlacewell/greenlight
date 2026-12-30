"""The lock file: a dead one is cleared by one program only, and only its holder takes it away."""
import os
import tempfile
import time
import unittest
from pathlib import Path

import studio
from greenlight import lock


class Lock(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.page = Path(folder.name, 'x.lock')

    def left_behind(self, path, words='fallen'):
        path.write_text(words, encoding='utf-8')
        os.utime(path, (time.time() - 99,) * 2)

    def test_only_one_holds_it(self):
        """B clears and takes between A's look and A's clearing: the one order that gave two holders."""
        self.left_behind(self.page)
        real, b = lock._dead, []

        def dead(path, now):
            lock._dead = real
            was = real(path, now)
            lock.take(self.page)
            b.append(lock.take(self.page))
            return was
        self.addCleanup(setattr, lock, '_dead', real)
        lock._dead = dead
        a = [lock.take(self.page), lock.take(self.page)]
        self.assertTrue(b[0])
        self.assertEqual(a, [None, None])
        self.assertFalse(lock.let_go(self.page, 'somebody else'))
        self.assertTrue(self.page.exists())
        self.assertTrue(lock.let_go(self.page, b[0]))
        self.assertFalse(self.page.exists())

    def test_the_empty_lock_of_an_older_copy_is_somebody_else_s(self):
        self.page.write_bytes(b'')
        self.assertIsNone(lock.take(self.page))
        self.assertTrue(self.page.exists())
        os.utime(self.page, (time.time() - 99,) * 2)
        lock.take(self.page)
        self.assertTrue(lock.take(self.page))

    def test_who_fell_while_clearing_does_not_shut_the_page(self):
        self.left_behind(self.page)
        self.left_behind(self.page.with_name('x.lock.clearing'), '')
        self.assertEqual([lock.take(self.page), lock.take(self.page)], [None, None])
        self.assertTrue(lock.take(self.page))


if __name__ == '__main__':
    unittest.main()
