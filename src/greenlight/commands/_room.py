"""An agent that was called to a room speaks there as itself: the twin of command/in-a-room.ts."""
import os

from greenlight.disk import Refusal


def as_itself(production, who):
    room = os.environ.get('GREENLIGHT_ROOM')
    if not room:
        return
    mine = os.environ.get('GREENLIGHT_ROOM_ME', '').split()
    if who.lower() in ('director', 'patron', production.patron.lower()) or (mine and who not in mine):
        raise Refusal(f'You are {mine[0] if mine else "one of a crew"} in the room of {room}, and speak only as yourself, not as {who}.')
