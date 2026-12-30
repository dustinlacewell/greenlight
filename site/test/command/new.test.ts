import { expect, it } from 'vitest';
import { studio } from './studio.ts';

it('an area, a piece, a department, a thing in stock and a master', async () => {
  const { call, read } = studio();
  expect(await call('new', 'area', 'dunes', 'The sand  moves.')).toMatchObject({
    code: 0, out: 'laid down: studio/areas/dunes/the-way-through.md\nlaid down: studio/areas/dunes/won.md\nlaid down: studio/vision/the-work.md',
  });
  expect(read('studio/vision/the-work.md')).toContain('3. market: people sell what the sea left behind\n4. dunes: The sand moves.\n');
  expect((await call('new', 'piece', 'dunes/first-grain', 'One rolls | alone')).out).toBe(['idea.md', 'room/talk.md'].map((name) => `laid down: studio/areas/dunes/first-grain/${name}`).join('\n') + '\nlaid down: studio/areas/dunes/the-way-through.md');
  expect(read('studio/areas/dunes/the-way-through.md')).toContain('|---|---|---|---|---|\n| first-grain | First grain | 10 | planned | One rolls / alone |\n');
  expect(read('studio/areas/dunes/first-grain/idea.md')).toContain('**What the owner said of it, word for word:**');
  expect((await call('new', 'department', 'puppets', 'What does it want?')).out).toBe('laid down: studio/departments/puppets/department.md');
  expect((await call('new', 'stock', 'sound/rope', 'a rope')).out).toBe('laid down: studio/stock/sound/rope/card.md');
  expect((await call('new', 'master', 'boat', 'the boat')).out).toBe('laid down: studio/masters/boat.md');
});

it('writes over nothing, and takes no other names', async () => {
  const { call } = studio();
  expect(await call('new', 'piece', 'harbour/first-boat', 'x')).toMatchObject({ code: 1, err: expect.stringMatching(/idea\.md is there already\.$/) });
  expect(await call('new', 'piece', 'dunes/first', 'x')).toMatchObject({ code: 1, err: 'There is no area `dunes`: greenlight new area dunes "what happens there"' });
  expect(await call('new', 'department', 'sound', 'x')).toMatchObject({ code: 1, err: 'There is a department sound already.' });
  expect(await call('new', 'area', 'a/b', 'x')).toMatchObject({ code: 1, err: 'A name is made of small letters, digits and dashes.' });
  expect(await call('new', 'stock', 'rope', 'x')).toMatchObject({ code: 1, err: 'A name is made of small letters, digits and dashes; here two of them: AREA/PIECE or KIND/NAME.' });
});
