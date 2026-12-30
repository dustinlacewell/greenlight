"""Two writers at once: nothing is lost, and nothing is read half written."""
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

import studio
from greenlight.disk import TEXT, Format, Refusal, alone, append_line, change_page, mark, read, write

MANY = 40
WRITER = '''
import sys
sys.path.insert(0, sys.argv[1])
from greenlight.disk import TEXT, append_line, change_page
name, page, log = sys.argv[2:]
for k in range(%d):
    append_line(log, f"{name} {k}\\n")
    change_page(page, TEXT, lambda text: text + f"{name} {k}\\n")
''' % MANY


SPEAKER = '''
import sys
sys.path.insert(0, sys.argv[1])
from greenlight.disk import append_line
name, log = sys.argv[2:]
for k in range(%d):
    append_line(log, f"{name} {k}")
''' % (5 * MANY)


class Disk(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.addCleanup(folder.cleanup)
        self.top = Path(folder.name)

    def test_three_programs_write_at_once(self):
        page, log = self.top / 'page.md', self.top / 'log.md'
        running = [subprocess.Popen([sys.executable, '-c', WRITER, str(studio.TOP / 'src'), name, str(page), str(log)]) for name in 'abc']
        self.assertEqual([p.wait(60) for p in running], [0, 0, 0])
        wanted = sorted(f'{n} {k}' for n in 'abc' for k in range(MANY))
        self.assertEqual(sorted(read(page).split('\n')[:-1]), wanted)
        self.assertEqual(sorted(read(log).split('\n')[:-1]), wanted)
        self.assertEqual({p.name for p in self.top.iterdir()}, {'page.md', 'log.md'})

    def test_eight_speak_at_once_and_no_line_is_lost(self):
        log = self.top / 'talk.md'
        running = [subprocess.Popen([sys.executable, '-c', SPEAKER, str(studio.TOP / 'src'), name, str(log)]) for name in 'abcdefgh']
        self.assertEqual([p.wait(60) for p in running], [0] * 8)
        self.assertEqual(sorted(read(log).split('\n')[:-1]), sorted(f'{n} {k}' for n in 'abcdefgh' for k in range(5 * MANY)))

    def test_a_held_page_is_waited_for_and_not_written(self):
        page, lock = self.top / 'page.md', self.top / 'page.md.lock'
        write(page, 'whole\n')
        lock.write_text('another program', encoding='utf-8')
        waited = []

        def pause(_):
            waited.append(read(page))
            lock.unlink()
        change_page(page, TEXT, lambda text: text + 'and on\n', pause=pause)
        self.assertEqual(waited, ['whole\n'])
        self.assertEqual(read(page), 'whole\nand on\n')

    def test_a_missing_page_is_empty_and_a_broken_one_is_told(self):
        rows = Format(lambda text: int(text or '0'), str)
        page = self.top / 'count.md'
        self.assertEqual(change_page(page, rows, lambda n: n + 1), 1)
        self.assertEqual(read(page), '1')
        for broken in (b'one', b'\xff\xfe1'):
            page.write_bytes(broken)
            with self.assertRaisesRegex(Refusal, 'count.md'):
                change_page(page, rows, lambda n: n + 1)
            self.assertEqual(page.read_bytes(), broken)
        self.assertFalse((self.top / 'count.md.lock').exists())

    def test_a_page_that_fails_stays_as_it_was(self):
        page = self.top / 'page.md'
        write(page, 'whole\n')
        with self.assertRaises(ZeroDivisionError):
            change_page(page, TEXT, lambda text: 1 / 0)
        self.assertEqual(read(page), 'whole\n')
        change_page(page, TEXT, lambda text: text + 'and on\n')
        self.assertEqual(read(page), 'whole\nand on\n')

    def test_a_locked_page_is_waited_for_and_then_refused(self):
        with alone(self.top / 'page.md'), self.assertRaises(Refusal):
            with alone(self.top / 'page.md', patience=.2):
                self.fail('two were in at once')

    def test_a_missing_page_is_empty_and_the_same_file_has_the_same_mark(self):
        self.assertEqual(read(self.top / 'nothing.md'), '')
        append_line(self.top / 'a/b.md', 'x')
        write(self.top / 'c.md', 'x\n')
        self.assertEqual(mark(self.top / 'a/b.md'), mark(self.top / 'c.md'))


if __name__ == '__main__':
    unittest.main()
