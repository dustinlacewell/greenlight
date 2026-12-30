"""What kind of thing a file is, by its ending: the site's table in server/media/kinds.ts."""
ENDINGS = {
    'picture': ('png', 'jpg', 'jpeg', 'webp', 'gif'),
    'film': ('mp4', 'webm', 'mov'),
    'sound': ('wav', 'mp3', 'ogg', 'flac'),
}


def of(file):
    ending = file.rsplit('.', 1)[-1].lower()
    return next((kind for kind, endings in ENDINGS.items() if ending in endings), '')
