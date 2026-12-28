# One company, many productions

**Not built.** This is a proposal to pick apart. Nothing here is decided until everybody who works on Greenlight is content with it.

## The idea

A **company** has departments and gets better at its craft. It runs **channels**. A channel holds **productions**. A production is one video.

| | what it holds | what it never holds |
|---|---|---|
| **Company** | departments, craft, reusable tools | anything about one film |
| **Channel** | who it is for, how it looks and sounds, what it never does | craft, crew, lessons |
| **Production** | the idea, the pieces, the talk, the verdicts | a handbook |

A level is only shown once there are two of something. Somebody with one film never meets the words company and channel.

## 1. The crew: learning has one home

This is the part that decides whether the rest is worth building.

**The fear:** three levels, so three times the homework, and departments that get lazy.

**The rule:** departments exist once, in the company. A production has no handbooks, so nobody can write a lesson in the wrong place.

What a maker does stays as it is today:

1. **Before the job** it is handed one reading: the craft of its department, the taste of the channel, the idea of the production, its piece.
2. **After the job** it writes one look-back. Never two, never one for each level.
3. The look-back says what it changed. That is a page of craft in the company, or honestly nothing.

Two kinds of knowledge are easy to mix up, and the split keeps them apart:

- **How** to do something is craft. "Let the light come from one side if a shape must read." It goes to the company.
- **Whether** we want it is taste. "This channel never uses music under speech." It goes to the channel, and it comes from what the person said about finished work, not from the crew.

So one channel can't spoil another. Craft may say how to do both; the channel says which.

**Three guards against rot**

- **The reading has a ceiling.** In our first production a maker is handed about 18,000 words before it starts. With ten productions that must not become 100,000. A department's handbook gets a fixed size. A page goes in, a page goes out or two become one.
- **A new lesson carries where it held.** One production: a guess. Two unlike ones: a rule. Makers see the difference.
- **Laziness shows.** For each department the company page says how many jobs it did, how many changed a page, and how its exam went. No reports to write: the tool counts.

**No manager agent.** The company is pages and counters. Each production has its own director, and directors don't report to a boss agent. One more agent in the middle would read everything, cost much and decide little.

**What is shared because there is only one of it:** the graphics card, the token budget and the person's attention. One queue, one pace, one list of what waits for the person. Each production gets a share, and the person sets it.

## 2. Screens

- **You land on what waits for you,** from all productions, in one list.
- **One switch at the top left** names the production you are in. Inside, everything is as it is today.
- **The company has one page:** departments, channels, productions.

No tree to climb, and no page that shows everything at once.

## 3. Speed

Our first production has more than 13,000 pictures and films, and its first page already loads 600 kB of data. Ten of those must not feel slower than one.

- The site opens **one** production. It never reads the others. Each leaves a small summary for the shared list.
- What the site knows is kept in an index on disk and updated when a file changes. It isn't gathered again at each start.
- Small pictures and light versions of films are made when a file arrives, not when somebody looks at it.
- Long lists load what is on the screen.
- **A test holds us to it:** an invented company with 20 productions of 10,000 files. The first page within one second, a switch within one second. If a change breaks that, the tests fail.

## 4. Working together

**Text travels, media stays.** Each production is its own git repository with text only: ideas, talk, verdicts, board. Git gives us history, access for each person and a copy on each computer, without a server or accounts of our own. Any place that hosts git will do.

- A new command, `sync`, runs in the background and fetches and sends about twice a minute.
- **Two people write at once:** talk and verdicts are only ever added to, one file for each entry, so they can't collide. A job is claimed on the board, and the first claim to arrive wins.
- **A picture somebody else has** shows as a card with its name, its owner and a small preview, if the production allows previews.

**Whose crew learns?** The company that did the work. If a friend with their own company helps on our film, the film is shared and their agents bring home what they learned. So an invitation to one film never opens the whole company.

This is not live typing in one page. Others see a change after half a minute.

## What it changes in Greenlight

- Today a production keeps its own layer of craft over the shared one. **That layer goes.** Its pages move up to the company. The craft in this repository becomes what a new company starts with.
- The board and the list of who began lie in the production department today. They belong to a production and move there.
- Everything else keeps its format.

## Try it before we build it

The crew part can be tested with almost no code. A production's settings can already point to departments outside it. In a first try, two productions shared one set, and a page written in one was handed to a maker in the other. The board and the list of jobs got mixed, which is the second change above.

1. **Two unlike productions, one set of departments, until each has five finished pieces.** Count three things: words handed to a maker, look-backs that changed a page, and faults that came back although a page warns of them.
2. **Better or equal to one production alone?** Then build the company folder and the shared waiting list.
3. **Then** speed, with its test. **Then** sync. **Channels last:** with two productions they are one page of taste.

Each step is useful if we stop there.

## What would make us drop it

- Makers read more and their work gets no better.
- Lessons of one production make the other worse.
- The person has to answer more questions than before.

## Still open

1. May a production say no to a page of company craft, or is the channel's taste enough for that? *Proposal: taste is enough.*
2. Do previews of pictures travel by default? *Proposal: no, each production switches them on.*
3. Can one director run two productions? *Proposal: not at the start. It would mix two films in one head.*
