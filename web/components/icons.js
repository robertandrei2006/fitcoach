// Inline stroke icons (lucide-style: 24x24, 2 px stroke, round caps), taken from the design mockups.
// They use currentColor, so the color comes from the text color of the parent (a token class).
// Icons are decorative (aria-hidden); the link or button around them carries the aria-label.

const PATHS = {
  home: <path d="M4 11l8-7 8 7v9H4z" />,
  diary: <><path d="M6 4h12v16H6z" /><path d="M9 8h6M9 12h6" /></>,
  dumbbell: <path d="M5 9v6M8 7v10M16 7v10M19 9v6M8 12h8" />,
  progress: <path d="M4 17l5-5 4 3 7-8" />,
  chat: <path d="M5 5h14v10H9l-4 4z" />,
  search: <><circle cx="10.5" cy="10.5" r="6" /><path d="M15 15l5 5" /></>,
  clients: <><circle cx="9" cy="8" r="3.2" /><path d="M3 19a6 6 0 0112 0" /><path d="M16 5.2a3 3 0 010 5.6M17.5 14a5 5 0 013.5 5" /></>,
  earnings: <path d="M5 19V12M12 19V5M19 19v-7" />,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 20a8 8 0 0116 0" /></>,
  library: <><path d="M5 4h4v16H5zM10 4h4v16h-4z" /><path d="M15.5 5l3.8 1-3.6 13.6-3.8-1" /></>,
  chevronRight: <path d="M9 6l6 6-6 6" />,
  chevronLeft: <path d="M15 6l-6 6 6 6" />,
  chevronDown: <path d="M6 9l6 6 6-6" />,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  check: <path d="M5 12l5 5 9-10" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  more: <><circle cx="6" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="18" cy="12" r="1.6" /></>,
  grip: <><circle cx="9" cy="6" r="1.6" /><circle cx="15" cy="6" r="1.6" /><circle cx="9" cy="12" r="1.6" /><circle cx="15" cy="12" r="1.6" /><circle cx="9" cy="18" r="1.6" /><circle cx="15" cy="18" r="1.6" /></>,
  trophy: <><path d="M8 4h8v5a4 4 0 01-8 0z" /><path d="M8 6H5a3 3 0 003 4M16 6h3a3 3 0 01-3 4M12 13v4M9 20h6" /></>,
  timer: <><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2 2M9 3h6" /></>,
  clock: <><circle cx="12" cy="12" r="8" /><path d="M12 8v4l2 2" /></>,
  pause: <><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></>,
  play: <path d="M8 5.5v13l10.5-6.5z" />,
  body: <><circle cx="12" cy="6" r="3" /><path d="M7 21v-7a5 5 0 0110 0v7" /></>,
  send: <path d="M5 12h14M13 6l6 6-6 6" />,
  camera: <><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></>,
  video: <><rect x="3" y="6" width="13" height="12" rx="2" /><path d="M16 10l5-3v10l-5-3" /></>,
  star: <path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-2.9-5.4 2.9 1.1-6-4.5-4.2 6.1-.8z" />,
  edit: <><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="M13.5 6.5l4 4" /></>,
  backspace: <><path d="M9 6h11v12H9l-6-6z" /><path d="M12 10l4 4M16 10l-4 4" /></>,
  lock: <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 018 0v3" /></>,
  logout: <><path d="M15 4h4v16h-4" /><path d="M10 8l-4 4 4 4M6 12h10" /></>,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>,
  moon: <path d="M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z" />,
  monitor: <><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" /></>,
  restart: <><path d="M4 12a8 8 0 108-8 8.5 8.5 0 00-5.7 2.3L4 8.5" /><path d="M4 4v4.5h4.5" /></>,
  flag: <><path d="M5 21V4" /><path d="M5 4h11l-2 4 2 4H5" /></>,
  calendar: <><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4" /></>,
  pin: <><path d="M12 21s-6-5.5-6-11a6 6 0 0112 0c0 5.5-6 11-6 11z" /><circle cx="12" cy="10" r="2.2" /></>,
  filter: <path d="M4 6h16M7 12h10M10 18h4" />,
  download: <><path d="M12 4v11M7 10l5 5 5-5" /><path d="M5 20h14" /></>,
  trash: <><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" /></>,
  alert: <><path d="M12 4l9 16H3z" /><path d="M12 10v4M12 17.5v.5" /></>,
};

const FILLED = new Set(["play", "star", "more", "grip"]);

export const ICON_NAMES = Object.keys(PATHS);

export function Icon({ name, size = 20, strokeWidth = 2, className = "" }) {
  // play, star and the dot icons are filled in the mockups; the rest are outlines
  const filled = FILLED.has(name);
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      fill={filled ? "currentColor" : "none"}
      stroke={filled ? "none" : "currentColor"}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
    >
      {PATHS[name]}
    </svg>
  );
}
