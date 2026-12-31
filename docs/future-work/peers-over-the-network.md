# Peers over the network

Not built. [Peers](../formats/peers.md) on one computer are. Below is the design.

## The page: Settings, Peers
Prior art: pairing two devices (Syncthing, Signal's linked devices), with one line to paste instead of a code to compare. Same frame, rows and keys as Accounts. Regions from top to bottom:

1. **Title row.** "Peers". At its side two flat keys, icon and word: `Invite`, `Paste an invite`.
2. **What you share**, one row, the same for every peer: "Nothing yet" or "160 pages and files, 14 held back", and `Choose`. Behind it a page of its own: one switch for each department ("Audio, 34 pages") and each shelf of the stock ("Sound, 126 files"), a department on from the start and the stock off, nothing saved yet; below, the list of what would go, each page to be opened and read, and what is held back with its reason. One key: `Share these`. Until it is pressed nothing leaves. Later pages in a shared folder go along by themselves, and the page says so.
3. **The peers**, one row each: name; there now, or "last here yesterday, 21:40"; "shares 85 pages" ; how many things of theirs we took and how many of those are better now. `Remove` stands on the page behind the row, and asks once.
4. Nobody yet: one sentence what a peer is, and the two keys.

**Invite:** asks how the other will see us (filled with what we used last), makes the line, `Copy`. Under it: "Works once, until tomorrow 21:40", `Withdraw`. The page turns to the new peer by itself when they have joined.
**Paste an invite:** one field; what is pasted is read at once, and a wrong or old one is named in one sentence. One key, `Connect`.
**Errors are sentences about the other one,** never codes: "Sam's Greenlight is not running. It connects by itself when it is."

## Who runs it
One program at a time for a production, or two would answer to one key: the lasting site (`server/start.ts`, not the dev server, not a read-only one), behind a lock with the number of its process, taken over when that is gone. It alone holds the connection. The commands reach it over a line of this computer, as the director's program is reached (`server/director/link.ts`). Where it does not run, commands use what is in the cache and say so.

## What lies where
- **Our key:** 32 secret bytes in the home folder of the user, outside every production and repository, one for each production, readable by the user alone. Never in an answer, a log or an error.
- **Peers:** in `greenlight.json` as today, `"peers": {"sam": "iroh:PUBLIC-KEY"}` beside folders. A public key is no secret.
- **Open invitations:** beside our key: hash of the password, until when.
- **What we know of a peer:** in the cache as today. It may be deleted.

## The line and the talk
- `greenlight-peer:` and base64url of a version, our public key and 16 random bytes. Good for one use and 24 hours.
- **Joining:** the other calls our key, sends the password and its name. We compare hashes in constant time, note its key, answer with our name. The other notes ours. The invitation is used up when it has said that it has. If the answer is lost, the same key may ask again with the same line; another key may not.
- **After that** a caller is known by its key alone. One we don't know may only try an invitation, few times a minute, and hears the same "no" whatever was wrong.
- **Three questions:** `join`, `shelf`, `file MARK`. One stream each: one line of JSON, then the answer, its length first. Every length is limited before it is read (`MOST` in `core/formats/shelf.ts`), every question has a time limit, few at a time from one peer.
- What comes is foreign: `readShelf` and the marks are the only door, as with folders. What goes is `houseOf`, read anew when the shelf is older than some minutes: nothing else in the house can be asked for.

## When
At the start, then every five minutes while the other is there, and on waking: ask for the shelf; where it is another than ours, fetch the pages we lack by their marks. One that is away is tried again, at first after a minute, then more seldom, at most every fifteen. A file that broke off begins again at that file. Taking a thing from one who is away says so, and what we have of its words stays.

## Tried on 30 December 2026
Two programs on one Windows computer, Node 24, `@number0/iroh` 2.0.0: joined by the key alone in 0.4 s; the other one ended, and a call failed after 30 s; started again with the same key on other ports, it answered in 0.2 s. So a call needs a time limit of its own and never holds up a page or a command.
Not tried: two houses, a long absence, a large file.
