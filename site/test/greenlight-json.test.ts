/** ../cases/settings.json: the same files are read here by the site and by the command in tests/test_settings.py. */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { serveRefused } from '../server/http/refused.ts';
import { openProduction, SettingsRefused } from '../server/production.ts';
import { useFolders } from '../shared/folders.ts';

interface Case { why: string; page: string; read: { settings?: object; refused?: string } }
const CASES: Case[] = JSON.parse(readFileSync(join(import.meta.dirname, '../../cases/settings.json'), 'utf8'));
const root = mkdtempSync(join(tmpdir(), 'greenlight-settings-'));
afterAll(() => { rmSync(root, { recursive: true, force: true }); useFolders(); });

describe('the settings as they are read', () => {
  it.each(CASES)('$why', async ({ page, read }) => {
    const { readSettings } = await import('../../core/formats/settings.ts');
    expect(readSettings(page)).toEqual(read);
  });
});

describe('a production takes them or says why not', () => {
  it.each(CASES)('$why', ({ page, read }) => {
    writeFileSync(join(root, 'greenlight.json'), page);
    let said: string | undefined;
    try { openProduction({ GREENLIGHT_PRODUCTION: root }, root); } catch (e) { said = (e as Error).message; }
    // A file with nothing in it is no settings file, to the site as to the command.
    expect(said).toEqual(page ? read.refused : expect.stringContaining('missing or empty'));
  });
});

describe('a site whose settings are refused', () => {
  const refused = 'paths.output in greenlight.json must be so.';

  it('still knows its own port', () => {
    writeFileSync(join(root, 'greenlight.json'), '{"site": {"port": 9123}, "paths": {"output": 7}}');
    const of = () => openProduction({ GREENLIGHT_PRODUCTION: root }, root);
    expect(of).toThrow(SettingsRefused);
    try { of(); } catch (e) { expect((e as SettingsRefused).port).toBe(9123); }
  });

  it('says why on the page and at every door', async () => {
    writeFileSync(join(root, 'index.html'), '<title>x</title>');
    const door = { port: 0 };
    const server = serveRefused(refused, door, root);
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    door.port = (server.address() as AddressInfo).port;
    const at = `http://127.0.0.1:${door.port}`;
    const page = await fetch(`${at}/shot/a`);
    expect([page.status, await page.text()]).toEqual([200, expect.stringContaining(refused)]);
    for (const path of ['/api/state', '/api/director/events']) {
      const answer = await fetch(at + path);
      expect([answer.status, await answer.json()]).toEqual([503, { error: refused }]);
    }
    server.close();
    server.closeAllConnections();
  });
});
