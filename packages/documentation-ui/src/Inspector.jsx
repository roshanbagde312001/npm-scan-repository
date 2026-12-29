// The panel on the right: details about the selected box
import { getNeighbours, getRoutesUsing } from './graph.js';
import { Icon } from './Icon.jsx';
import { Name } from './Name.jsx';

const TITLES = { condition: 'decision', code: 'plain code', try: 'try block', end: 'end of path' };
const WITH_ICON = ['route', 'middleware', 'controller', 'service', 'repository', 'helper', 'database', 'external', 'library', 'loop', 'error'];

function NodeList({ title, items, onPick, empty }) {
  return (
    <section>
      <h3>{title}{items.length > 0 && <span className="count">{items.length}</span>}</h3>
      {items.length === 0 && <p className="hint">{empty}</p>}
      {items.map(({ node, label }) => (
        <button key={node.id + (label ?? '')} type="button" className={`related type-${node.type}`} title={node.name} onClick={() => onPick(node.id)}>
          <span className="swatch" />
          <Name name={node.type === 'code' ? node.code.split('\n')[0] : node.name} type={node.type} />
          {label && <span className="related-label">{label}</span>}
        </button>
      ))}
    </section>
  );
}

// graph is everything. shown is the diagram on the screen: the map, or one flowchart.
export function Inspector({ graph, shown, routeId, selectedId, onSelect, onOpen }) {
  const node = shown.nodes.find((item) => item.id === selectedId);
  if (!node) return null;

  const { incoming, outgoing } = getNeighbours(shown, node.id);
  const usedBy = routeId ? [] : getRoutesUsing(graph, node.id).map((id) => ({ node: graph.nodes.find((item) => item.id === id) }));

  return (
    <aside className={`inspector type-${node.type}`} aria-label="Details">
      <div className="inspector-head">
        {WITH_ICON.includes(node.type) && <span className="tile"><Icon name={node.type} /></span>}
        <span className="kind">{TITLES[node.type] ?? node.type}</span>
        <button type="button" className="icon-button" aria-label="Close details" onClick={() => onSelect(null)}><Icon name="close" /></button>
      </div>
      {node.type !== 'code' && <h2><Name name={node.name} type={node.type} /></h2>}
      {node.note && <p className="hint">{node.note}</p>}
      {node.code && <pre>{node.code}</pre>}
      {node.file && (
        <p className="place">
          <span className="mono">{node.file}:{node.line}</span>
          <a href={encodeURI(`vscode://file${graph.root}/${node.file}:${node.line}`)}>Open in VS Code</a>
        </p>
      )}

      {node.type === 'route' && !routeId && (
        <button type="button" className="primary" onClick={() => onOpen(node.id)}>Open flowchart</button>
      )}
      {!routeId && node.type !== 'route' && <NodeList title="Used by endpoints" items={usedBy} onPick={onOpen} empty="None" />}
      <NodeList title="Comes from" items={incoming} onPick={onSelect} empty="This is where a request starts." />
      <NodeList title="Goes to" items={outgoing} onPick={onSelect} empty="The path ends here." />

      <p className="source-note">
        Found by reading your code, not by watching real requests.
      </p>
    </aside>
  );
}
