// All icons in one place, drawn on a 20 x 20 grid
const SHAPES = {
  route: <><path d="M3 10h13" /><path d="m11 5 5 5-5 5" /></>,
  middleware: <><path d="M10 2.5 16 5v4.5c0 4-2.6 6.700-6 8-3.400-1.300-6-4-6-8V5z" /><path d="m7.500 9.800 1.900 1.900 3.300-3.600" /></>,
  controller: <><rect x="3" y="3.500" width="14" height="13" rx="2" /><path d="m7 8 2 2-2 2M11 12.500h2.500" /></>,
  service: <><circle cx="10" cy="10" r="2.500" /><path d="M10 2.500v2.500M10 15v2.500M2.500 10H5M15 10h2.500M4.700 4.700l1.800 1.800M13.500 13.500l1.800 1.800M4.700 15.300l1.800-1.800M13.500 6.500l1.800-1.800" /></>,
  helper: <path d="M7 4 2.500 10 7 16M13 4l4.500 6-4.500 6" />,
  database: <><ellipse cx="10" cy="5" rx="6" ry="2.500" /><path d="M4 5v10c0 1.400 2.700 2.500 6 2.500s6-1.100 6-2.500V5M4 10c0 1.400 2.700 2.500 6 2.500s6-1.100 6-2.500" /></>,
  external: <><circle cx="10" cy="10" r="7" /><path d="M3 10h14M10 3c2.500 2 3.500 4.500 3.500 7S12.500 15 10 17c-2.500-2-3.500-4.500-3.500-7S7.500 5 10 3z" /></>,
  library: <><path d="m10 2.500 6.500 3.700v7.600L10 17.500l-6.500-3.700V6.200z" /><path d="M3.500 6.200 10 10l6.500-3.800M10 10v7.500" /></>,
  loop: <><path d="M4 10a6 6 0 0 1 10.500-4L16 7.500M16 10a6 6 0 0 1-10.500 4L4 12.500" /><path d="M16 4v3.500h-3.500M4 16v-3.500h3.500" /></>,
  error: <><path d="M10 3 17.500 16.500h-15z" /><path d="M10 8.500v3.500M10 14.300v.1" /></>,
  map: <><rect x="2.500" y="7.500" width="5" height="5" rx="1" /><rect x="12.500" y="2.500" width="5" height="5" rx="1" /><rect x="12.500" y="12.500" width="5" height="5" rx="1" /><path d="M7.500 10H10M12.500 5H10v10h2.500" /></>,
  list: <path d="M3 5h14M3 10h14M3 15h14" />,
  search: <><circle cx="9" cy="9" r="5" /><path d="m13 13 4 4" /></>,
  close: <path d="m5 5 10 10M15 5 5 15" />,
  light: <><circle cx="10" cy="10" r="3.500" /><path d="M10 2v2M10 16v2M2 10h2M16 10h2M4.300 4.300l1.500 1.500M14.200 14.200l1.500 1.500M4.300 15.700l1.500-1.500M14.200 5.800l1.500-1.500" /></>,
  dark: <path d="M16.500 11.800A7 7 0 0 1 8.200 3.500a7 7 0 1 0 8.300 8.300z" />,
};

SHAPES.repository = SHAPES.database;

export function Icon({ name }) {
  return (
    <svg className="icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {SHAPES[name]}
    </svg>
  );
}
