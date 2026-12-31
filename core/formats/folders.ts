/** Where the pages of a production lie, from its top, with slashes. The settings may move each folder (docs/greenlight-json.md). Pure. */

export interface Folders {
  vision: string; departments: string; areas: string; knowledge: string; stock: string; masters: string;
  /** the page with the words of this production */
  words: string;
  /** one page for each department: what holds for this film alone; empty: in the vision */
  in_this_film: string;
  record: string; verdicts: string; output: string;
  /** copies of hearts, pictures of departments and stock; empty: they lie in `output` */
  shared_output: string;
  intake: string; cache: string;
  /** what the crew works on, written by a program of its own; most productions have none, and the board tells it */
  efforts: string;
}

export const FOLDERS: Folders = {
  vision: 'studio/vision', departments: 'studio/departments', areas: 'studio/areas', knowledge: 'studio/knowledge',
  stock: 'studio/stock', masters: 'studio/masters', words: 'studio/words.md', in_this_film: '', record: 'studio/record',
  verdicts: 'studio/verdicts', output: 'studio/output', shared_output: '', intake: 'intake', cache: 'cache', efforts: 'studio/efforts',
};

/** A thing that words and pictures are tied to: the film, an area, or `AREA/PIECE`. Old productions may use a bare name of a shot. */
export const ID = /^[\w-]+(?:\/[\w-]+)?$/;

/** The path as it is written everywhere, or nothing where it is no path inside the production. */
export function insidePath(v: unknown): string | undefined {
  if (typeof v !== 'string' || /^([/\\]|[a-z]:)/i.test(v)) return undefined;
  const parts = v.split(/[/\\]/).filter((p) => p && p !== '.');
  return parts.length && !parts.includes('..') ? parts.join('/') : undefined;
}

/** Every page of verdicts is named by its area; `sent.md` among them lists what was shown. */
export const isVerdictPage = (file: string): boolean => file.endsWith('.md') && file !== 'sent.md';

/** The pages and folders that have a name of their own. */
export type Pages = ReturnType<typeof pagesOf>;
export function pagesOf(dir: Folders) {
  const open = `${dir.departments}/production/open`;
  const own = `${dir.cache}/greenlight`;
  return {
    work: `${dir.vision}/the-work.md`,
    timeline: `${dir.vision}/timeline.json`,
    notes: `${dir.vision}/notes.md`,
    wants: `${dir.vision}/wants.md`,
    questions: `${dir.vision}/questions.md`,
    cut: `${dir.vision}/cut.json`,
    hearts: `${dir.vision}/hearts.json`,
    marks: `${dir.vision}/marks`,
    inThisFilm: dir.in_this_film || `${dir.vision}/departments`,
    heartCopies: `${dir.shared_output || dir.output}/hearts`,
    verdicts: dir.verdicts,
    references: dir.intake,
    sent: `${dir.verdicts}/sent.md`,
    open,
    gates: `${open}/gates.md`,
    board: `${open}/board.md`,
    begun: `${open}/begun.md`,
    lookbacks: `${open}/look-backs`,
    handIns: `${open}/hand-ins`,
    now: `${open}/now.md`,
    pace: `${open}/pace.md`,
    swept: `${open}/swept.md`,
    index: `${dir.record}/index.json`,
    efforts: `${dir.efforts}/efforts.json`,
    steps: `${dir.efforts}/steps.jsonl`,
    /** what `greenlight` and the site's director keep; the sweep leaves it alone */
    own,
    /** what the site last heard of the plan's tokens */
    allowance: `${own}/allowance.json`,
    /** what the patron did, as `greenlight watch` last listed it */
    watched: `${own}/watch.json`,
    /** the director's files; those the command reads too have their names here */
    director: `${own}/director`,
    plans: `${own}/director/planned.json`,
    session: `${own}/director/session.json`,
    /** the director's own steps, by which a maker is told from it */
    directorSteps: `${own}/director/steps.jsonl`,
    /** the line of the card */
    line: `${own}/queue/card`,
    /** what the jobs noted of their pictures and turns */
    queue: `${dir.cache}/gpu_queue`,
    jobs: `${dir.cache}/now`,
    /** the site's own small pictures: all of it may be deleted */
    small: `${dir.cache}/site`,
  };
}
