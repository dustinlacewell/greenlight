/** The small round that shows a film in its folder: beside every film at home, and nowhere else. */
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import { FolderRound } from '../src/things/ToFolder.tsx';

const at = (hostname: string, file: string) => {
  vi.stubGlobal('location', { hostname });
  return renderToStaticMarkup(<FolderRound file={file} />);
};
afterEach(() => { vi.unstubAllGlobals(); });

it('stands beside a film at home', () => expect(at('127.0.0.1', 'studio/output/harbour/tilt-2.mp4')).toContain('aria-label="Show in '));
it('is not there for a picture or a sound', () => {
  expect(at('127.0.0.1', 'studio/output/harbour/tilt-2.png')).toBe('');
  expect(at('127.0.0.1', 'studio/output/harbour/gull.wav')).toBe('');
});
it('is not there for a visitor from elsewhere', () => expect(at('film.example.com', 'studio/output/harbour/tilt-2.mp4')).toBe(''));
