"""Four signs name an open line, so that it can be answered without quoting it."""
import hashlib


def sign(line):
    return hashlib.sha1(line.strip().encode('utf-8')).hexdigest()[:4]
