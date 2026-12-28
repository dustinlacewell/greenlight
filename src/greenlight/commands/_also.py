"""Programs of a production's own that greenlight runs at a fixed moment (greenlight.json: `also`)."""
import shlex
import subprocess

LONGEST = 600     # seconds


def lines(production, command, **names):
    """What the program said, line by line. A program that fails says so; it never stops the command that asked it."""
    words = [w.format(**names) if names else w for w in shlex.split(command)]
    try:
        done = subprocess.run(words, cwd=production.top, capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=LONGEST)
    except (OSError, subprocess.TimeoutExpired) as error:
        return [f'`{command}` did not run: {error}']
    said = [line for line in done.stdout.split('\n') if line.strip()]
    if done.returncode and not said:
        return [f'`{command}` failed: {(done.stderr.strip() or "it said nothing").splitlines()[-1]}']
    return said
