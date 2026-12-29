// Navigation: the main pages, then every endpoint grouped by controller
import { useState } from 'react';
import { Icon } from './Icon.jsx';
import { Name } from './Name.jsx';

function groupByController(routes) {
  const groups = new Map();
  for (const route of routes) {
    const name = route.controller.match(/([\w$]+)\.[\w$]+\)*$/)?.[1] ?? 'Other';
    groups.set(name, [...(groups.get(name) ?? []), route]);
  }
  return [...groups];
}

export function Sidebar({ graph, page, routeId, onPage, onOpen }) {
  const [search, setSearch] = useState('');
  const text = search.trim().toLowerCase();
  const found = graph.routes.filter((route) => route.id.toLowerCase().includes(text));

  const link = (name, icon, label) => (
    <button type="button" className="nav-item" aria-current={page === name ? 'page' : undefined} onClick={() => onPage(name)}>
      <Icon name={icon} />{label}
    </button>
  );

  return (
    <nav className="sidebar" aria-label="Main">
      <div className="brand">
        <svg viewBox="0 0 28 28" aria-hidden="true">
          <path d="M8 8h6a6 6 0 0 1 6 6v6" fill="none" stroke="currentColor" strokeWidth="2.200" />
          <circle cx="7" cy="8" r="4" className="brand-start" />
          <circle cx="20" cy="21" r="4" className="brand-end" />
        </svg>
        BackendFlow
      </div>

      <div className="nav-pages">
        {link('map', 'map', 'Architecture map')}
        {link('endpoints', 'list', 'All endpoints')}
      </div>

      <label className="search">
        <Icon name="search" />
        <input type="search" placeholder="Find an endpoint" aria-label="Find an endpoint" value={search}
          onChange={(event) => setSearch(event.target.value)} />
      </label>

      <div className="nav-groups">
        {groupByController(found).map(([name, routes]) => (
          <section key={name}>
            <h2>{name}</h2>
            {routes.map((route) => (
              <button key={route.id} type="button" className="nav-item" title={route.id}
                aria-current={routeId === route.id ? 'page' : undefined} onClick={() => onOpen(route.id)}>
                <Name name={route.id} type="route" />
              </button>
            ))}
          </section>
        ))}
        {found.length === 0 && <p className="hint">{text ? 'No endpoint matches your search.' : 'No endpoints were found.'}</p>}
      </div>
    </nav>
  );
}
