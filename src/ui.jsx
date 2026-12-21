// Small shared visuals: icons, avatar and logo.
const PATHS = {
  plus: 'M12 5v14M5 12h14',
  upload: 'M12 16V4m0 0L7 9m5-5 5 5M4 20h16',
  back: 'M15 18l-6-6 6-6',
  share: 'M16 11a3 3 0 1 0-3-3M8 11a3.5 3.5 0 1 0 0-.01M2 20a6 6 0 0 1 12 0M19 8v6m3-3h-6',
  trash: 'M4 7h16M10 11v6M14 11v6M5 7l1 13h12l1-13M9 7V4h6v3',
  undo: 'M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
  redo: 'M15 14l5-5-5-5M20 9H10a6 6 0 0 0 0 12h3',
  bulletList: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
  orderedList: 'M10 6h10M10 12h10M10 18h10M4 5l1.5-1v5M4 15h2.5L4 19h2.5',
  logout: 'M15 17l5-5-5-5M20 12H9M11 4H5v16h6',
};

export const Icon = ({ name }) => (
  <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={PATHS[name]} />
  </svg>
);

export const Avatar = ({ name }) => (
  <span className={`avatar tone-${name.charCodeAt(0) % 3}`} aria-hidden="true">
    {name.split(' ').map((part) => part[0]).slice(0, 2).join('')}
  </span>
);

export const Logo = () => (
  <span className="logo">
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#4f46e5" />
      <path d="M10 9h12M10 14h12M10 19h8M10 24h5" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
    CollabDocs
  </span>
);
