"""The tools for finished films, on a film of four seconds that ffmpeg makes."""
import shutil
import tempfile
import unittest
from pathlib import Path

import studio
from greenlight.video.ffmpeg import facts, ffmpeg
from greenlight.video.sheet import sheets_of, sound_of


@unittest.skipUnless(shutil.which('ffmpeg') and shutil.which('ffprobe'), 'ffmpeg is not installed')
class Films(unittest.TestCase):
    """One film for all: dark for a second, then red, then a white flicker, with a tone that is quiet enough."""

    @classmethod
    def setUpClass(cls):
        folder = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        cls.addClassCleanup(folder.cleanup)
        cls.top = Path(folder.name)
        cls.film, cls.tone, cls.loud = cls.top / 'film.mp4', cls.top / 'tone.wav', cls.top / 'loud.wav'
        flicker = "color=black:s=320x180:r=24:d=2,geq=lum='if(gt(mod(N\\,6)\\,2)\\,235\\,16)':cb=128:cr=128"
        ffmpeg('-f', 'lavfi', '-i', 'color=black:s=320x180:r=24:d=1', '-f', 'lavfi', '-i', 'color=red:s=320x180:r=24:d=1', '-f', 'lavfi', '-i', flicker,
               '-filter_complex', '[0][1][2]concat=n=3:v=1:a=0,format=yuv420p', cls.film)
        ffmpeg('-f', 'lavfi', '-i', 'sine=300:d=4', cls.tone)
        ffmpeg('-f', 'lavfi', '-i', 'sine=300:d=4', '-af', 'volume=30dB', cls.loud)
        (cls.top / 'out').mkdir()
        ffmpeg('-i', cls.film, cls.top / 'out/%04d.png')

    def call(self, *words):
        return studio.Studio.call(self, 'films', *words)

    def yes(self, *words):
        code, said = self.call(*words)
        self.assertEqual(code, 0, said)
        return said

    def test_a_stranger_gets_every_event_and_the_sound_in_words(self):
        out = self.top / 'heard.mp4'
        self.yes('join', self.top / 'out/%04d.png', self.tone, out, '--fps', 24)
        sheets = sheets_of(out, self.top / 'sheets')
        self.assertTrue(all(path.is_file() for path, _ in sheets))
        times = ' '.join(t for _, t in sheets)
        self.assertGreater(times.count('0:02.') + times.count('0:03.'), 3 * times.count('0:00.'))     # the flicker, not the dark
        self.assertIn('middle pitch', ' '.join(sound_of(out)))
        self.assertEqual(sound_of(self.film), ['No sound.'])

    def test_join(self):
        out = self.top / 'joined.mp4'
        self.yes('join', self.top / 'out/%04d.png', self.tone, out, '--fps', 24)
        about = facts(out)
        self.assertEqual((about['width'], about['height'], about['fps'], about['sound']), (320, 180, 24, True))
        self.assertAlmostEqual(about['seconds'], 4, delta=.1)

    def test_join_refuses_a_sound_without_room(self):
        out = self.top / 'too-loud.mp4'
        code, _ = self.call('join', self.top / 'out/%04d.png', self.loud, out, '--fps', 24)
        self.assertEqual((code, out.exists()), (1, False))

    def test_join_without_a_sound(self):
        out = self.top / 'silent.mp4'
        self.yes('join', self.top / 'out/%04d.png', '-', out, '--fps', 24)
        self.assertFalse(facts(out)['sound'])

    def test_sheet_and_beside(self):
        self.yes('sheet', self.film, self.top / 'sheet.jpg')
        self.yes('beside', self.film, self.top / 'film.mp4', self.top / 'beside.jpg')
        self.assertGreater(facts(self.top / 'sheet.jpg')['width'], 900)
        self.assertGreater(facts(self.top / 'beside.jpg')['height'], 300)

    def test_strips_find_the_scenes(self):
        self.yes('strips', self.film, self.top / 'strips')
        self.assertGreaterEqual(len(list((self.top / 'strips').glob('*.jpg'))), 2)

    def test_look_over_sees_dark_and_flashes(self):
        code, said = self.call('look-over', self.film)
        self.assertEqual(code, 1, said)
        self.assertRegex(said, r'(?m)^LOOK.*Black')
        self.assertRegex(said, r'(?m)^LOOK.*flashes')

    def test_no_such_film(self):
        code, said = self.call('sheet', self.top / 'gone.mp4', self.top / 'x.jpg')
        self.assertEqual(code, 1)
        self.assertNotIn('Traceback', said)


if __name__ == '__main__':
    unittest.main()
