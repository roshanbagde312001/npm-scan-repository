// Decides where each box goes on the screen.
import dagre from '@dagrejs/dagre';
import { GROUPS } from './graph.js';

export function arrow(color) {
  return { type: 'arrowclosed', width: 16, height: 16, color };
}

// ---- The flowchart of one endpoint ----

const MAX_CODE_LINES = 5;

function sizeOf(node) {
  if (node.type === 'code') {
    const lines = Math.min(node.code.split('\n').length, MAX_CODE_LINES + 1);
    return { width: 340, height: lines * 18 + 20 };
  }
  if (node.type === 'condition') return { width: 340, height: 76 };
  if (node.type === 'response') return { width: 230, height: 54 };
  if (['end', 'try', 'loop', 'error'].includes(node.type)) return { width: node.type === 'try' ? 120 : 300, height: 44 };
  return { width: 320, height: 66 };
}

// Moves both ends of an arrow onto the flat top and bottom of the boxes
function attach(points, source, target) {
  if (target.y <= source.y) return points; // an arrow going back up keeps its own way
  const inside = (box, x) => Math.max(box.x - box.width / 2 + 40, Math.min(box.x + box.width / 2 - 40, x));
  return [
    { x: inside(source, points[0].x), y: source.y + source.height / 2 },
    ...points.slice(1, -1),
    { x: inside(target, points.at(-1).x), y: target.y - target.height / 2 },
  ];
}

export function layoutFlow(flow) {
  const drawing = new dagre.graphlib.Graph({ multigraph: true });
  drawing.setGraph({ rankdir: 'TB', nodesep: 46, ranksep: 46, edgesep: 24 });
  drawing.setDefaultEdgeLabel(() => ({}));

  flow.nodes.forEach((node) => drawing.setNode(node.id, sizeOf(node)));
  flow.edges.forEach((edge, i) => {
    const width = edge.label ? edge.label.length * 7 + 14 : 0;
    drawing.setEdge(edge.source, edge.target, { width, height: edge.label ? 20 : 0, labelpos: 'c' }, String(i));
  });
  dagre.layout(drawing);

  return {
    width: drawing.graph().width,
    nodes: flow.nodes.map((node) => {
      const { x, y, width, height } = drawing.node(node.id);
      return { id: node.id, type: 'flow', position: { x: x - width / 2, y: y - height / 2 }, data: { ...node, width, height } };
    }),
    edges: flow.edges.map((edge, i) => {
      const { points, x, y } = drawing.edge({ v: edge.source, w: edge.target, name: String(i) });
      return {
        id: `e${i}`,
        type: 'flow',
        source: edge.source,
        target: edge.target,
        data: { points: attach(points, drawing.node(edge.source), drawing.node(edge.target)), label: edge.label, x, y },
        markerEnd: arrow('var(--edge)'),
      };
    }),
  };
}

// ---- The architecture map ----

const NODE_WIDTH = 256;
const NODE_HEIGHT = 48;
const COLUMN = 330;
const ROW = 64;
const PADDING = 18;
const LANE_TOP = 60;

// When boxes of one group call each other, the called one moves a column to the right
function findDepths(items, edges) {
  const ids = new Set(items.map((node) => node.id));
  const inside = edges.filter((edge) => ids.has(edge.source) && ids.has(edge.target) && edge.source !== edge.target);
  const depths = new Map(items.map((node) => [node.id, 0]));
  for (let round = 1; round < Math.min(items.length, 5); round += 1) {
    for (const edge of inside) {
      if (depths.get(edge.target) < round && depths.get(edge.source) === round - 1) depths.set(edge.target, round);
    }
  }
  return depths;
}

export function layoutMap(graph) {
  const rowOf = new Map(graph.routes.map((route, row) => [route.id, row]));
  const rowsUsing = new Map();
  for (const edge of graph.edges) {
    for (const id of [edge.source, edge.target]) {
      rowsUsing.set(id, (rowsUsing.get(id) ?? new Set()).add(rowOf.get(edge.route)));
    }
  }
  // A shared box sits in the middle of the routes that use it
  const middle = (node) => {
    if (rowOf.has(node.id)) return rowOf.get(node.id);
    const rows = [...(rowsUsing.get(node.id) ?? [0])];
    return rows.reduce((sum, row) => sum + row, 0) / rows.length;
  };

  const boxes = [];
  const lanes = [];
  let firstColumn = 0;
  let lastRow = 0;

  for (const group of GROUPS) {
    const items = graph.nodes.filter((node) => group.types.includes(node.type));
    if (items.length === 0) continue;
    const depths = findDepths(items, graph.edges);
    const width = Math.max(...depths.values()) + 1;

    const nextFree = new Map();
    for (const node of items.sort((a, b) => middle(a) - middle(b))) {
      const depth = depths.get(node.id);
      const row = Math.max(middle(node), nextFree.get(depth) ?? 0);
      nextFree.set(depth, row + 1);
      lastRow = Math.max(lastRow, row);
      boxes.push({ id: node.id, type: 'component', position: { x: (firstColumn + depth) * COLUMN, y: row * ROW }, data: node });
    }
    lanes.push({ group, count: items.length, firstColumn, width });
    firstColumn += width;
  }

  const laneNodes = lanes.map(({ group, count, firstColumn: column, width }) => ({
    id: `lane-${group.id}`,
    type: 'lane',
    position: { x: column * COLUMN - PADDING, y: -LANE_TOP },
    data: {
      type: group.types[0],
      title: group.title,
      count,
      width: (width - 1) * COLUMN + NODE_WIDTH + PADDING * 2,
      height: LANE_TOP + lastRow * ROW + NODE_HEIGHT + PADDING,
    },
    selectable: false,
    zIndex: -1,
  }));

  // Two routes can share the same arrow, so draw it only once
  const edges = new Map();
  for (const edge of graph.edges) {
    const id = `${edge.source} -> ${edge.target}`;
    const routes = [...(edges.get(id)?.data.routes ?? []), edge.route];
    edges.set(id, { id, source: edge.source, target: edge.target, data: { routes }, markerEnd: arrow('var(--edge)') });
  }

  return { nodes: [...laneNodes, ...boxes], edges: [...edges.values()] };
}
