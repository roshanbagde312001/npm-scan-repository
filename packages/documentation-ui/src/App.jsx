import { useEffect, useState } from 'react';
import { Diagram } from './Diagram.jsx';
import { EndpointTable } from './EndpointTable.jsx';
import { Icon } from './Icon.jsx';
import { Inspector } from './Inspector.jsx';
import { Name } from './Name.jsx';
import { Sidebar } from './Sidebar.jsx';
import { getCounts, hideCode } from './graph.js';

// Gives null when nothing changed since that version
async function loadGraph(version) {
  const response = await fetch(`/graph?version=${version}`);
  if (response.status === 204) return null;
  const body = await response.json();
  if (!response.ok) throw new Error(body.error);
  return body;
}

function getSavedTheme() {
  const saved = localStorage.getItem('backend-flow-theme');
  if (saved) return saved;
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

// The numbers beside the page title
function Facts({ graph, page, routeId }) {
  let facts;
  if (page === 'flow') {
    const { nodes } = graph.flows[routeId];
    const count = (...types) => nodes.filter((node) => types.includes(node.type)).length;
    facts = [
      ['Decisions', count('condition')],
      ['Function calls', count('service', 'repository', 'helper')],
      ['Database calls', count('database')],
      ['Possible responses', count('response')],
    ];
  } else {
    const counts = getCounts(graph);
    facts = [
      ['Endpoints', graph.routes.length],
      ['Middleware', counts.middleware],
      ['Controllers', counts.controller],
      ['Services and helpers', counts.service],
      ['Data and packages', counts.data],
    ];
  }
  return (
    <dl className="facts">
      {facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>
  );
}

export function App() {
  const [graph, setGraph] = useState(null);
  const [error, setError] = useState(null);
  const [page, setPage] = useState('map'); // 'map', 'endpoints' or 'flow'
  const [routeId, setRouteId] = useState(null); // only set on the 'flow' page
  const [selectedId, setSelectedId] = useState(null);
  const [showCode, setShowCode] = useState(true);
  const [theme, setTheme] = useState(getSavedTheme);

  // Ask for the graph now, then every 2 seconds, so code changes appear by themselves
  useEffect(() => {
    let version = 0;
    let timer;
    let stopped = false;

    async function update() {
      try {
        const body = await loadGraph(version);
        if (stopped) return;
        if (body) {
          setGraph(body);
          version = body.version;
        }
        setError(null);
      } catch (problem) {
        if (stopped) return;
        setError(problem instanceof TypeError
          ? 'Lost the connection. Check that "npx backend-flow start" is still running.'
          : problem.message);
      }
      timer = setTimeout(update, 2000);
    }

    update();
    return () => { stopped = true; clearTimeout(timer); };
  }, []);

  // If the open endpoint was deleted from the code, go back to the map
  useEffect(() => {
    if (!graph) return;
    if (routeId && !graph.flows[routeId]) {
      openPage('map');
      return;
    }
    const { nodes } = routeId ? graph.flows[routeId] : graph;
    if (selectedId && !nodes.some((node) => node.id === selectedId)) setSelectedId(null);
  }, [graph, routeId, selectedId]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('backend-flow-theme', theme);
  }, [theme]);

  function openPage(name) {
    setPage(name);
    setRouteId(null);
    setSelectedId(null);
  }

  function openFlow(id) {
    setPage('flow');
    setRouteId(id);
    setSelectedId(null);
  }

  if (!graph && error) return <main className="message"><h1>No graph to show</h1><p>{error}</p></main>;
  if (!graph) return <main className="message"><p>Loading the graph…</p></main>;

  const warning = error ?? graph.problem;
  const flow = routeId ? graph.flows[routeId] : null;
  const shown = flow ? (showCode ? flow : hideCode(flow)) : graph;
  const nextTheme = theme === 'dark' ? 'light' : 'dark';

  return (
    <div className="app">
      <Sidebar graph={graph} page={page} routeId={routeId} onPage={openPage} onOpen={openFlow} />

      <div className="workspace">
        <header>
          <h1>
            {page === 'map' && 'Architecture map'}
            {page === 'endpoints' && 'All endpoints'}
            {page === 'flow' && <Name name={routeId} type="route" />}
          </h1>
          {flow && (
            <label className="switch">
              <input type="checkbox" checked={showCode} onChange={(event) => setShowCode(event.target.checked)} />
              Show plain code
            </label>
          )}
          <Facts graph={graph} page={page} routeId={routeId} />
          <button type="button" className="icon-button" aria-label={`Use ${nextTheme} theme`} title={`Use ${nextTheme} theme`}
            onClick={() => setTheme(nextTheme)}>
            <Icon name={nextTheme} />
          </button>
        </header>

        {warning && <p className="warning" role="status"><strong>Some parts may be missing or out of date.</strong> {warning}</p>}

        {page === 'endpoints' ? (
          <main className="content"><EndpointTable graph={graph} onOpen={openFlow} /></main>
        ) : (
          <div className="content with-details">
            <main className="canvas" aria-label="Diagram">
              <Diagram key={routeId ?? 'map'} graph={shown} routeId={routeId} selectedId={selectedId} onSelect={setSelectedId} theme={theme} />
            </main>
            <Inspector graph={graph} shown={shown} routeId={routeId} selectedId={selectedId} onSelect={setSelectedId} onOpen={openFlow} />
          </div>
        )}
      </div>
    </div>
  );
}
