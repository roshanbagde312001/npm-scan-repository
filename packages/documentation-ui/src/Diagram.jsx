// The interactive drawing area
import { useEffect, useMemo, useRef } from 'react';
import { Background, Controls, MiniMap, ReactFlow } from '@xyflow/react';
import { getRoutesUsing } from './graph.js';
import { arrow, layoutFlow, layoutMap } from './layout.js';
import { edgeTypes, nodeTypes } from './nodes.jsx';

const FIT = { padding: { top: '28px', right: '28px', bottom: '28px', left: '64px' }, maxZoom: 1 };

// What stays bright when a box is selected
function findRelated(graph, routeId, selectedId) {
  if (!selectedId) return null;
  if (routeId) {
    // In a flowchart: the arrows directly touching the box
    return (edge) => edge.source === selectedId || edge.target === selectedId;
  }
  const routes = new Set(getRoutesUsing(graph, selectedId));
  return (edge) => edge.data.routes.some((id) => routes.has(id));
}

export function Diagram({ graph, routeId, selectedId, onSelect, theme }) {
  const area = useRef(null);
  const canvas = useRef(null);
  const view = useMemo(() => (routeId ? layoutFlow(graph) : layoutMap(graph)), [graph, routeId]);

  const { nodes, edges } = useMemo(() => {
    const isRelated = findRelated(graph, routeId, selectedId);
    const bright = new Set([selectedId]);
    const newEdges = view.edges.map((edge) => {
      if (!isRelated) return edge;
      if (!isRelated(edge)) return routeId ? edge : { ...edge, className: 'is-dimmed' };
      bright.add(edge.source).add(edge.target);
      return { ...edge, className: 'is-lit', markerEnd: arrow('var(--accent)') };
    });
    const fading = isRelated && !routeId;
    return {
      edges: newEdges,
      nodes: view.nodes.map((node) => ({
        ...node,
        data: { ...node.data, active: node.id === selectedId, dimmed: fading && !bright.has(node.id) },
      })),
    };
  }, [graph, view, routeId, selectedId]);

  // A flowchart can be very long, so start at the top in a readable size
  function start(instance) {
    canvas.current = instance;
    if (!routeId) return;
    const { clientWidth } = area.current;
    const zoom = Math.max(0.6, Math.min(1, (clientWidth - 60) / view.width));
    const first = view.nodes[0];
    const center = view.width * zoom <= clientWidth ? view.width / 2 : first.position.x + first.data.width / 2;
    instance.setViewport({ x: clientWidth / 2 - center * zoom, y: 28, zoom });
  }

  // Fit the map again when the details panel opens or the code changes
  const panelOpen = selectedId !== null;
  useEffect(() => {
    if (routeId) return undefined;
    const timer = setTimeout(() => canvas.current?.fitView({ ...FIT, duration: 250 }), 60);
    return () => clearTimeout(timer);
  }, [panelOpen, graph, routeId]);

  return (
    <div className="area" ref={area}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        colorMode={theme}
        nodesDraggable={false}
        nodesConnectable={false}
        nodesFocusable={false}
        edgesFocusable={false}
        fitView={!routeId}
        fitViewOptions={FIT}
        onInit={start}
        minZoom={0.1}
        onNodeClick={(_, node) => onSelect(node.type === 'lane' ? null : node.id)}
        onPaneClick={() => onSelect(null)}
      >
        <Background gap={20} size={1.2} color="var(--dots)" />
        <Controls showInteractive={false} fitViewOptions={FIT} />
        {view.nodes.length > 12 && routeId && <MiniMap pannable zoomable nodeClassName={(node) => `mini type-${node.data.type}`} />}
      </ReactFlow>
    </div>
  );
}
