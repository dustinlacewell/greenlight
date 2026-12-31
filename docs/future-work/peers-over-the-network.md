# Peers over the network

Not built. [Peers](../formats/peers.md) on one computer are.

**Decided.** A second `Source` beside the folder: Iroh (`@number0/iroh`), a direct encrypted connection that is found by a public key, with a relay where none can be made.

**For the one who uses it.** The page Peers has one button, Invite. It gives one line, to be pasted into the other's Greenlight. That joins both directions. Each sees a card: who, there or not, and what they may read. The first time, the pages themselves are shown before anything leaves.

**What lasts**
- The key of this production lies on its disk, outside the repository, and is never shown. A peer is known by its public key, so a restart, another address or another network changes nothing.
- The invitation holds the public key and a password for one use, good for a day. It is used up when both have each other's key, and that is asked for again after a restart until it is so.
- Nobody who is not a peer gets an answer. Removing one forgets its key.
- Each side pulls: at its start, and every few minutes while both are there. It asks for the shelf and fetches what it does not have, by its mark. So nothing has to be queued for one who is away, and a broken fetch goes on where it stopped.
- The other one's words stay in our cache and are searched while it is away. Whole files are fetched when somebody takes them; one that is away is asked again when it is back.

**Tried on 30 December 2026,** two programs on one Windows computer, Node 24, version 2.0.0: joined by the key alone in 0.4 s; the other one ended, and a call failed after 30 s; started again with the same key on other ports, it answered in 0.2 s. So a call needs a time limit of its own, and never holds up a command.
**Not tried:** two houses, a long absence, a large file.
