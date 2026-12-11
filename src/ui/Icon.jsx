const paths = {
  play: <path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5Z" fill="currentColor" stroke="none" />,
  pause: (
    <g fill="currentColor" stroke="none">
      <rect x="5.5" y="4" width="4.5" height="16" rx="1.5" />
      <rect x="14" y="4" width="4.5" height="16" rx="1.5" />
    </g>
  ),
  next: (
    <g fill="currentColor" stroke="none">
      <path d="M4 5.2v13.6a1 1 0 0 0 1.55.83L15.5 13a1.2 1.2 0 0 0 0-2L5.55 4.37A1 1 0 0 0 4 5.2Z" />
      <rect x="17" y="4" width="3" height="16" rx="1.2" />
    </g>
  ),
  prev: (
    <g fill="currentColor" stroke="none">
      <path d="M20 5.2v13.6a1 1 0 0 1-1.55.83L8.5 13a1.2 1.2 0 0 1 0-2l9.95-6.63A1 1 0 0 1 20 5.2Z" />
      <rect x="4" y="4" width="3" height="16" rx="1.2" />
    </g>
  ),
  shuffle: <path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5" />,
  repeat: <path d="m17 2 4 4-4 4M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v1a4 4 0 0 1-4 4H3" />,
  home: <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1Z" />,
  library: <path d="M4 4v16M9 4v16M14 4l6 16" />,
  playlists: <path d="M3 6h12M3 12h12M3 18h7M17 18V6l4-1" />,
  plus: <path d="M12 5v14M5 12h14" />,
  down: <path d="m6 9 6 6 6-6" />,
  back: <path d="m15 18-6-6 6-6" />,
  more: (
    <g fill="currentColor" stroke="none">
      <circle cx="5" cy="12" r="2" />
      <circle cx="12" cy="12" r="2" />
      <circle cx="19" cy="12" r="2" />
    </g>
  ),
  link: <path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" />,
  trash: <path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" />,
  edit: <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />,
  search: <path d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM20 20l-4-4" />,
  queue: <path d="M3 6h13M3 12h13M3 18h9M17 15l4 3-4 3Z" />,
  x: <path d="M18 6 6 18M6 6l12 12" />,
  check: <path d="m5 12 5 5L20 7" />,
  upload: <path d="M12 16V4M6 10l6-6 6 6M4 20h16" />,
  music: <path d="M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />,
  image: <path d="M4 4h16v16H4ZM4 16l5-5 4 4 3-3 4 4M15 9h.01" />,
  lock: <path d="M6 11h12v10H6ZM8 11V7a4 4 0 0 1 8 0v4" />,
  users: <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8" />,
  logout: <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />,
  versions: <path d="M6 3v12M18 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM18 9a9 9 0 0 1-9 9" />,
};

export function Icon({ name, size = 22, stroke = 2, className, style }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={style}
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}
