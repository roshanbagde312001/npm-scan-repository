// Shows a name. Routes get a coloured method label.
import { splitRoute } from './graph.js';

export function Name({ name, type }) {
  if (type !== 'route') return <span className="name"><span className="name-path">{name}</span></span>;

  const { method, path } = splitRoute(name);
  return (
    <span className="name">
      <span className={`method method-${method.toLowerCase()}`}>{method}</span>
      <span className="name-path">{path}</span>
    </span>
  );
}
