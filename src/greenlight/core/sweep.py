"""What may be cleaned away: the production's own scratch files, never anything somebody could miss."""


def reasons(name, age_days, days, tracked, named, loved):
    """Why this file stays; empty when it may go."""
    out = []
    if age_days < days:
        out.append(f'younger than {days} days')
    if name in tracked:
        out.append('git keeps it')
    if name in loved:
        out.append('the patron loves it')
    if any(name == n or name.startswith(n.rstrip('/') + '/') for n in named):
        out.append('a page names it')
    return out
