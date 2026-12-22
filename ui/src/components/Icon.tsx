// 线条图标（和旧界面同一套造型）
const PATHS: Record<string, React.ReactNode> = {
  home: <path d="M3.5 10.5 12 3l8.5 7.5v9a1.5 1.5 0 0 1-1.5 1.5H5a1.5 1.5 0 0 1-1.5-1.5zM9 21v-6h6v6" />,
  world: (<><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3 4.5 6 4.5 9S15 18 12 21c-3-3-4.5-6-4.5-9S9 6 12 3" /></>),
  timeline: <path d="M6 4v16M6 7h8l3 3-3 3H6M6 16h5" />,
  people: (<><circle cx="12" cy="8" r="4" /><path d="M4.5 21c.7-4.3 3.2-6.5 7.5-6.5s6.8 2.2 7.5 6.5" /></>),
  archive: <path d="M4 5.5h16v15H4zM3 3h18v4H3zM9 11h6" />,
  search: (<><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4.5 4.5" /></>),
  sun: (<><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" /></>),
  moon: <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />,
  sync: <path d="M19.5 9A7.5 7.5 0 0 0 6 6.5L4.5 8M4.5 15A7.5 7.5 0 0 0 18 17.5l1.5-1.5M4.5 4v4h4M19.5 20v-4h-4" />,
  settings: (<><path d="M4 6h16M4 12h16M4 18h16" /><circle cx="9" cy="6" r="2" fill="currentColor" /><circle cx="15" cy="12" r="2" fill="currentColor" /><circle cx="10" cy="18" r="2" fill="currentColor" /></>),
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  photo: (<><rect x="3.5" y="5" width="17" height="14" rx="2.5" /><circle cx="9" cy="10" r="1.8" /><path d="m4.5 17.5 5-4.5 3.5 3 2.5-2 4 3.5" /></>),
  star: <path d="m12 3.8 2.5 5.1 5.6.8-4 3.9.9 5.6-5-2.6-5 2.6.9-5.6-4-3.9 5.6-.8z" />,
  edit: <path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" />,
  spark: <path d="M12 3c.6 4.6 2.4 6.4 7 7-4.6.6-6.4 2.4-7 7-.6-4.6-2.4-6.4-7-7 4.6-.6 6.4-2.4 7-7z" />,
  clock: (<><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>),
  file: (<><path d="M6 3h8l4 4v14H6z" /><path d="M14 3v4h4M9 12h6M9 16h6" /></>),
  check: (<><rect x="4" y="4" width="16" height="16" rx="4" /><path d="m8.5 12 2.5 2.5 4.5-5" /></>),
  tag: (<><path d="M3.5 12.5V4h8.5l8.5 8.5-8 8z" /><circle cx="8" cy="8.5" r="1.4" /></>),
  quote: <path d="M5 17c1.5-1 2.5-2.8 2.5-5H5V7h5v5c0 3.3-1.7 5.6-4.4 6.8zM14 17c1.5-1 2.5-2.8 2.5-5H14V7h5v5c0 3.3-1.7 5.6-4.4 6.8z" />,
  thread: <path d="M4 18c3-8 6 2 9-5s5-6 7-7M17 4l3 2-2 3" />,
  rule: (<><path d="M5 4h11l3 3v13H5z" /><path d="M8.5 10h7M8.5 14h7M8.5 18h4" /></>),
  patch: (<><rect x="3.5" y="8" width="17" height="8" rx="4" transform="rotate(-30 12 12)" /><path d="M10.5 11.5h.01M13.5 12.5h.01" /></>),
  layers: <path d="m12 4 8.5 4.5L12 13 3.5 8.5zM3.5 12.5 12 17l8.5-4.5M3.5 16.5 12 21l8.5-4.5" />,
  pack: (<><path d="M4 8.5 12 4.5l8 4v8.5l-8 4-8-4z" /><path d="m4 8.5 8 4 8-4M12 12.5V21M8 6.5l8 4" /></>),
  down: <path d="M12 4v11M7 10.5l5 5 5-5M5 20h14" />,
  play: <path d="M8 5.6v12.8L18.4 12Z" />,
  pause: <path d="M9 5.5v13M15 5.5v13" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  book: <path d="M5 4.5h10.5A2.5 2.5 0 0 1 18 7v13H7.5A2.5 2.5 0 0 1 5 17.5zM5 17.5A2.5 2.5 0 0 1 7.5 15H18" />,
  orbit: (<><circle cx="6" cy="7" r="2" /><circle cx="17.5" cy="5.5" r="1.6" /><circle cx="15" cy="16" r="2.4" /><circle cx="5.5" cy="18" r="1.4" /><path d="M7.7 8.2 13 14.2M17.2 7.1l-1.6 6.6M7 17.7l5.7-1.2" /></>),
  expand: <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />,
  shrink: <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />,
  sort: <path d="M8 5v14M8 19l-3.5-3.5M8 19l3.5-3.5M16 19V5M16 5l-3.5 3.5M16 5l3.5 3.5" />,
  grip: <path d="M5 8h14M5 12h14M5 16h14" />,
  rows: (<><rect x="3.5" y="4.5" width="17" height="6" rx="2" /><rect x="3.5" y="13.5" width="17" height="6" rx="2" /></>),
  tiles: (<><rect x="4" y="4" width="6.5" height="7" rx="1.6" /><rect x="13.5" y="4" width="6.5" height="7" rx="1.6" /><rect x="4" y="13" width="6.5" height="7" rx="1.6" /><rect x="13.5" y="13" width="6.5" height="7" rx="1.6" /></>),
  cards: (<><rect x="8.5" y="4" width="11" height="15.5" rx="2.2" /><path d="M8.3 7.2 5.6 8a1.8 1.8 0 0 0-1.2 2.2l2.4 8.6a1.8 1.8 0 0 0 1.7 1.3M14 8.6c.3 2 1 2.8 3 3.1-2 .3-2.7 1.1-3 3.1-.3-2-1-2.8-3-3.1 2-.3 2.7-1.1 3-3.1z" /></>),
  fold: <path d="m6 9 6 6 6-6" />,
  tick: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  plus: <path d="M12 5v14M5 12h14" />,
  undo: <path d="M4.5 9.5h9a5 5 0 0 1 0 10H9M4.5 9.5 8.5 5.5M4.5 9.5l4 4" />,
  trash: <path d="M5 7h14M9.5 7V4.5h5V7M7 7l.8 12.5h8.4L17 7M10.3 10.5v5.5M13.7 10.5v5.5" />,
  link: <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />,
};

export function Icon({ name, size = 20 }: { name: keyof typeof PATHS | string; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {PATHS[name]}
    </svg>
  );
}
