"""How the memory of the graphics card is shared by programs that stay loaded beside the line. Plain sums, no files."""


def may_have(wants, had, others, soft, hard, take_the_reserve):
    """May a program have so many bytes, all in all?

    wants, had: all it would have with this, and what it has already. others: what all the others have.
    soft: so much for all together. hard: so far ONE program at a time may go, or two half loaded ones would wait for each other
    for ever. take_the_reserve() -> True when that one is us; only asked when the reserve is enough, or a large program that
    waits anyway would shut out every small one."""
    if wants <= had or not others or others + wants <= soft:
        return True
    return others + wants <= hard and take_the_reserve()


def needs_the_reserve(has, others, soft):
    return others + has > soft
