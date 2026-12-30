const ICON = {
  heart: 'M12 20s-7-4.4-9-8.6C1.5 8 3.6 4.8 7 4.8c2.2 0 3.8 1.3 5 3 1.2-1.7 2.8-3 5-3 3.4 0 5.5 3.2 4 6.6C19 15.6 12 20 12 20z',
  up: 'M7 11v9H4v-9zM7 11l4-8c1.6 0 2.6 1 2.6 2.6L13 9h6c1.2 0 2.1 1.1 1.8 2.3l-1.7 7c-.3 1-1.1 1.7-2.1 1.7H7',
  mix: 'M3 10c2.5-3 5-3 7.5 0s5 3 7.5 0c1-1.2 2-1.8 3-2M3 16c2.5-3 5-3 7.5 0s5 3 7.5 0c1-1.2 2-1.8 3-2',
  no: 'M6 6l12 12M18 6L6 18',
  play: 'M8 5l12 7-12 7z',
  pause: 'M8 5v14M16 5v14',
  deck: 'M7 7h10a3 3 0 013 3v7a3 3 0 01-3 3H7a3 3 0 01-3-3v-7a3 3 0 013-3zM7 3.5h10',
  film: 'M5 4h14a2 2 0 012 2v12a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2zM3 9h18M3 15h18',
  home: 'M4 11l8-7 8 7v8a1 1 0 01-1 1h-4.5v-6h-5v6H5a1 1 0 01-1-1z',
  today: 'M12 3.5a8.5 8.5 0 100 17 8.5 8.5 0 000-17zM12 7v5l3.5 2',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  zoom: 'M4 9V4h5M20 15v5h-5M4 4l6 6M20 20l-6-6',
  full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 100 6 3 3 0 000-6z',
  words: 'M4 5h16v11h-9l-5 4v-4H4z',
  crew: 'M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2.5 20c.5-4 3-6 6.5-6s6 2 6.5 6M16 4.5a3.3 3.3 0 010 6.3M18 14.5c2 .8 3.2 2.7 3.5 5.5',
  queue: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',
  strip: 'M3 8h18v8H3zM9 8v8M15 8v8',
  tree: 'M4 5h7M9 12h11M9 19h11M5 8v11h1M5 12h1',
  send: 'M4 12h15M13 6l6 6-6 6',
  reply: 'M10 6l-6 6 6 6M4 12h9a7 7 0 017 7',
  next: 'M6 6l7 6-7 6M17 6v12',
  down: 'M5 9l7 7 7-7',
  onward: 'M9 5l7 7-7 7',
  days: 'M5 5h14a1 1 0 011 1v13a1 1 0 01-1 1H5a1 1 0 01-1-1V6a1 1 0 011-1zM4 10h16M8 3v4M16 3v4',
  cook: 'M12 3c.8 3.7 5.5 5.3 5.5 10.5a5.5 5.5 0 01-11 0c0-1.9.9-3.2 2-4.2.3 1.5.9 2.3 1.7 2.6C9.9 8.8 10.3 5.5 12 3z',
  folder: 'M3 6h6l2 2.5h10V19H3zM3 11h18',
  pen: 'M4 20l1.2-4.6L16 4.6a2 2 0 012.8 0l.6.6a2 2 0 010 2.8L8.6 18.8zM14 6.6l3.4 3.4',
  shotOn: 'M20 11V6a1 1 0 00-1-1H4a1 1 0 00-1 1v11a1 1 0 001 1h8M9.5 8.8l4.5 2.7-4.5 2.7zM18 14.5v6M15 17.5h6',
  picture: 'M4 5h16v14H4zM4 16l5-5 4 4 2.5-2.5L20 17M15.5 9.2h.01',
  bell: 'M12 3.2a5.8 5.8 0 00-5.8 5.8c0 5.4-2.2 7-2.2 7h16s-2.2-1.6-2.2-7A5.8 5.8 0 0012 3.2zM9.8 19.4a2.4 2.4 0 004.4 0',
  sound: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.2 4.2 0 010 6M18 6.5a7.8 7.8 0 010 11',
  soundOff: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5',
  command: 'M5 7l5 5-5 5M12 18h7',
  page: 'M6 3.5h8l4 4v13H6zM14 3.5v4h4M9 12h6M9 16h6',
  seek: 'M10.5 4a6.5 6.5 0 100 13 6.5 6.5 0 000-13zM15.5 15.5L20 20',
  web: 'M12 3.5a8.5 8.5 0 100 17 8.5 8.5 0 000-17zM3.5 12h17M12 3.5c5 5 5 12 0 17M12 3.5c-5 5-5 12 0 17',
  large: 'M13 4h7v7M20 4l-7 7M11 20H4v-7M4 20l7-7',
  made: 'M4 7h16v13H4zM4 7l3-3h10l3 3M9 12h6',
} as const;
export type IconName = keyof typeof ICON;

export const Icon = ({ name, size = 24 }: { name: IconName; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={name === 'play' ? 'currentColor' : 'none'} stroke="currentColor"
    strokeWidth={name === 'pause' ? 3.5 : name === 'check' ? 2.6 : 2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={ICON[name]} />
  </svg>
);
