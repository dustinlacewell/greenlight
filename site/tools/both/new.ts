import { areaNames, page, wayOf } from '../../../core/production.ts';
import type { Runs } from './runs.ts';

const runs: Runs = (p) => {
  const area = areaNames(p)[0];
  const { work } = p.pages;
  return [
    { typed: ['new', 'area', 'both-dunes', 'The sand moves\n at  night: {name} | "slowly"'] },
    { typed: ['new', 'area', 'both-dunes', 'again'] },
    { typed: ['new', 'piece', 'both-dunes/first-grain', 'One grain rolls | and {patron} sees it — schön'] },
    { typed: ['new', 'piece', 'both-dunes/first-grain', 'again'] },
    { typed: ['new', 'piece', `${area}/both-more`, 'Something more happens.'] },
    { typed: ['new', 'piece', `${area}/both-last`, 'Without a table.'], before: { [wayOf(p, area)]: '# The way\n\nNothing yet.' } },
    { typed: ['new', 'piece', 'no-area/first', 'x'] },
    { typed: ['new', 'piece', 'first', 'x'] },
    { typed: ['new', 'area', 'Dunes', 'x'] },
    { typed: ['new', 'area', 'a/b', 'x'] },
    { typed: ['new', 'department', 'both-puppets', 'How does a thing without a face show what it wants?'] },
    { typed: ['new', 'department', 'sound', 'There is one already'] },
    { typed: ['new', 'stock', 'sound/both-rope', 'a rope that goes tight in half a second'] },
    { typed: ['new', 'stock', 'rope', 'x'] },
    { typed: ['new', 'master', 'both-boat', 'the boat that lies down in the mud'] },
    { typed: ['new', 'film', 'x', 'y'] },
    { typed: ['new', 'area', 'both-alone'] },
    // the page with the order of the areas, in each state it can have
    { typed: ['new', 'area', 'both-b', 'The second.'], before: { [work]: '# The work\n\n1. both-a: The first.\n\nMore words\n' } },
    { typed: ['new', 'area', 'both-c', 'The first.'], before: { [work]: '# The work\n\n## The areas, in order\n\n\n## Then\n\nMore\n\n' } },
    { typed: ['new', 'area', 'both-d', 'The first.'], before: { [work]: '# The work\n\n## The areas, in order\n\nwords\n' } },
    { typed: ['new', 'area', 'both-e', 'The first.'], before: { [work]: null } },
    { typed: ['new', 'area', 'both-e2', 'Known already.'], before: { [work]: `${page(p, work)}\n1. both-e2: It stands there.\n` } },
    { typed: ['new', '--help'] },
  ];
};
export default runs;
