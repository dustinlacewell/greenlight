"""The one door to ffmpeg and ffprobe."""
import json
import shutil
import subprocess

from greenlight.disk import Refusal


def call(program, *args):
    """(what it said on stdout, what it said on stderr)"""
    if not shutil.which(program):
        raise Refusal(f'{program} is not installed, and this command needs it. It comes with ffmpeg')
    done = subprocess.run([program, *map(str, args)], capture_output=True, text=True, encoding='utf-8', errors='replace')
    if done.returncode:
        raise Refusal(f'{program} failed: ' + '\n'.join(done.stderr.strip().splitlines()[-3:]))
    return done.stdout, done.stderr


def ffmpeg(*args):
    return call('ffmpeg', '-hide_banner', '-nostats', '-y', *args)


def raw(film, *how):
    """What ffmpeg sends down the pipe, as bytes"""
    done = subprocess.run(['ffmpeg', '-v', 'error', '-nostdin', '-i', str(film), *map(str, how), '-'], capture_output=True)
    if done.returncode:
        raise Refusal('ffmpeg failed: ' + done.stderr.decode('utf-8', 'replace').strip()[-300:])
    return done.stdout


def facts(film):
    """{seconds, width, height, fps, sound}"""
    said, _ = call('ffprobe', '-v', 'error', '-show_entries', 'format=duration:stream=codec_type,width,height,avg_frame_rate', '-of', 'json', film)
    found = json.loads(said)
    picture = next((s for s in found['streams'] if s['codec_type'] == 'video'), {})
    above, _, below = picture.get('avg_frame_rate', '0/1').partition('/')
    return dict(seconds=float(found.get('format', {}).get('duration') or 0), width=picture.get('width', 0), height=picture.get('height', 0),
                fps=int(above) / max(1, int(below or 1)), sound=any(s['codec_type'] == 'audio' for s in found['streams']))
