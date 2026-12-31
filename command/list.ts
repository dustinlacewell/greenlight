/** Every command there is, by the moment one needs it, each with the first sentence of its help page. It stands here alone. */
export const MOMENTS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  'start a production': {
    init: 'Lay down a new production in a folder.',
    new: 'Lay down a folder with the pages it needs.',
    'take-in': 'Take a kit into this production: parts and guides that somebody handed to you, each where it is found and used.',
    peer: 'Read what another production shares, find it, and take a copy of it.',
    place: 'Is everything where the pages say it is?',
  },
  'start a job': {
    gate: "The director's checklists, asked and answered in writing. A gate can say no.",
    board: 'Every job in hand: who has it, since when, for how long.',
    begin: "Hand a maker what a job needs: whole what it must keep to, and a list of the departments' materials for its task.",
    heard: 'Everything the patron was shown of a place and what they said: verdicts, notes, hearts. Newest first.',
    want: 'Say what you want from a job that nobody ordered; the director signs what goes into the work.',
    find: "What does this production know already? One search over everything it keeps: masters, stock, the patron's words, faults, craft, the library, and what happened.",
  },
  'during a job': {
    deliver: 'Call one agent of each department into the room of a place, and say when it is paused or done.',
    room: 'The talk of all departments about one piece, or about a whole area. Everybody hears everything.',
    feed: 'Show the others on a piece what you made, comment on theirs, and hear what they said to you.',
    watch: 'Wait until the patron writes, comments, answers, grades, gives a heart or brings a file, and say what it is.',
    elements: 'What shots are made with, each made better by itself: list, find, add, rename, link.',
    masters: 'One standing version of each thing the film shows more than once, and whether a new piece kept what was loved in it.',
  },
  'end a job': {
    'look-back': 'What a maker learned and won in a job, and what others were asked to change.',
    'hand-in': 'Give a finished piece to the director, together with what was learned and won in making it.',
    changelog: 'What every job made better, and which pieces, parts and pages use it.',
  },
  'show a thing': {
    films: 'Work on finished films with ffmpeg.',
    'first-sight': 'Do strangers who were told nothing say, in their own words, what you meant? No film is sent without it.',
    sent: 'Lay a finished thing before the patron, once every check has let it through.',
    verdict: 'Write down what the patron said of a file, word for word.',
    ask: 'Put a question to the patron, with two answers to press.',
  },
  'the hour': {
    clock: 'What needs the director now: words of the patron, late jobs, open requests, silent departments. Run it once an hour.',
    talk: 'For a director from outside: what waits for it on the page "Director", and what it says there.',
    plan: 'Planned events: the site hands the director its own words at a time, once or again and again.',
    answer: 'Close an open line: a note of the patron, a verdict nobody answered, or a request of another department.',
    pace: "Is the token budget used evenly, the week's and that of the five hours that run?",
    record: 'File the talks between the director and the makers, word for word, from the sessions named under `talks`.',
    sweep: 'Clean up scratch files by a fixed rule, so that nobody has to be asked.',
    offer: 'Carry a page of your production into the shared craft, ready for a pull request.',
  },
  'the graphics card': {
    card: 'One job at a time on the graphics card, in a fair order: short ones first, but nobody waits forever.',
  },
};
export const SENTENCES: ReadonlyMap<string, string> = new Map(Object.values(MOMENTS).flatMap((of) => Object.entries(of)));

export const overview = (): string => [
  'greenlight runs a video production made by a team of AI agents, with one person who owns the vision.', '',
  ...Object.entries(MOMENTS).flatMap(([moment, of]) => [moment.toUpperCase(), ...Object.entries(of).map(([name, says]) => `  ${name.padEnd(12)} ${says}`), '']),
  'greenlight help COMMAND says how to call one.',
].join('\n');
