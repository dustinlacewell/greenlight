/** Whose a job, a voice, a name and a file is. */
import { describe, expect, it } from 'vitest';
import { wasIn, whose, type Beginning } from '../../../core/rules/whose.ts';

const began = (at: number, job: string, place: string, ...departments: string[]): Beginning => ({ at: at * 3_600_000, job, place, departments });
const hour = 3_600_000;
const all = whose([{ id: 'light-and-air', was: ['matter', 'smoke-and-fog'] }, { id: 'sound', was: ['light'] }, { id: 'motion', was: [] }], [
  began(1, 'boat', 'harbour/pier', 'matter', 'motion'), began(2, 'boat-2', 'harbour/pier', 'sound'), began(3, 'lamp-sound', 'harbour', 'light-and-air'), began(4, 'gone', '-', 'nobody'),
]);

describe('whose it is', () => {
  it('goes by the name of today first, then by an old one', () => {
    expect(['light-and-air', 'light', 'Matter', 'smoke', 'sound', 'nobody'].map(all.named)).toEqual(['light-and-air', 'light-and-air', 'light-and-air', 'light-and-air', 'sound', undefined]);
  });
  it('goes by what a job began with before the name it speaks with', () => {
    expect(all.ofWho('lamp-sound')).toEqual(['light-and-air']);
    expect(all.ofWho('Lamp sound')).toEqual(['light-and-air']);
    expect(all.ofWho('boat')).toEqual(['light-and-air', 'motion']);
    expect(all.ofWho('sound-of-rain')).toEqual(['sound']);
  });
  it('hears the voice where the job is not known, or began with nobody who is still there', () => {
    expect(['The smoke maker', 'Light and air', 'director', 'weather', 'gone'].map(all.ofWho)).toEqual([['light-and-air'], ['light-and-air'], [], [], []]);
  });
  it('gives a file to the job whose name it lies under, as far as that had begun', () => {
    const file = 'output/harbour/boat/one.png';
    expect([all.ofFile(file, 0), all.ofFile(file, hour), all.ofFile('output/harbour/boat-2/one.png', 9 * hour)]).toEqual([[], ['light-and-air', 'motion'], ['sound']]);
    // The same work, gone on with by another: the later one made it.
    expect(all.ofFile(file, 9 * hour)).toEqual(['sound']);
    expect(all.ofFile('output/harbour/pier/lamp-sound.png', 9 * hour)).toEqual(['light-and-air']);
  });
  it('else to the last job that began for just this folder, never to one for the whole scene', () => {
    expect([all.ofFile('output/harbour/pier/one.png', 9 * hour), all.ofFile('output/harbour/one.png', 9 * hour), all.ofFile('output/harbour/pier/net/one.png', 9 * hour)]).toEqual([['sound'], [], []]);
  });
  it('reads the old names from the head of a page', () => expect([wasIn({ was: 'light, Smoke and fog,' }), wasIn({})]).toEqual([['light', 'smoke-and-fog'], []]));
});
