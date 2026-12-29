// Every endpoint as a table row, with a filter for the HTTP method
import { useState } from 'react';
import { Name } from './Name.jsx';

export function EndpointTable({ graph, onOpen }) {
  const [method, setMethod] = useState('All');
  const rows = graph.routes;
  const methods = ['All', ...new Set(rows.map((row) => row.method))];
  const shown = rows.filter((row) => method === 'All' || row.method === method);

  return (
    <div className="page">
      <div className="filters" role="group" aria-label="Filter by method">
        {methods.map((name) => (
          <button key={name} type="button" aria-pressed={method === name} onClick={() => setMethod(name)}>
            {name}
            <span className="count">{name === 'All' ? rows.length : rows.filter((row) => row.method === name).length}</span>
          </button>
        ))}
      </div>

      <div className="table-frame">
        <table>
          <thead><tr><th>Endpoint</th><th>Middleware, in order</th><th>Controller</th><th>Steps</th></tr></thead>
          <tbody>
            {shown.map((row) => (
              <tr key={row.id} onClick={() => onOpen(row.id)}>
                <td><button type="button" className="row-link"><Name name={row.id} type="route" /></button></td>
                <td>
                  {row.middleware.length === 0 && <span className="hint">None on this route</span>}
                  <span className="chips">
                    {row.middleware.map((name, i) => <span key={i} className="chip type-middleware">{name}</span>)}
                  </span>
                </td>
                <td className="mono">{row.controller}</td>
                <td className="number">{graph.flows[row.id].nodes.length}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
