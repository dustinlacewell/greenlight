/** One of the programs of append.test.ts: writes its lines to the end of a page. */
import { appendLine } from '../../core/store/append.ts';

const [, , page, who, count] = process.argv;
for (let i = 0; i < +count; i++) appendLine(page, JSON.stringify({ id: `${who}-${i}`, words: 'stone '.repeat(20 + (i % 30)) }));
