// Everything that can appear in a diagram
import { BaseEdge, EdgeLabelRenderer, Handle, Position } from '@xyflow/react';
import { Icon } from './Icon.jsx';
import { Name } from './Name.jsx';

function classes(data, shape) {
  const state = data.active ? 'is-active' : data.dimmed ? 'is-dimmed' : '';
  return `${shape} type-${data.type} ${state}`;
}

// ---- Architecture map ----

function ComponentNode({ data }) {
  return (
    <>
      <Handle type="target" position={Position.Left} isConnectable={false} />
      <button type="button" className={classes(data, 'node')} title={data.name}>
        <span className="tile"><Icon name={data.type} /></span>
        <Name name={data.name} type={data.type} />
      </button>
      <Handle type="source" position={Position.Right} isConnectable={false} />
    </>
  );
}

// The labelled column behind a group of boxes
function LaneNode({ data }) {
  return (
    <div className={`lane type-${data.type}`} style={{ width: data.width, height: data.height }}>
      <span className="swatch" />{data.title}<span className="count">{data.count}</span>
    </div>
  );
}

// ---- Flowchart ----

function Decision({ data }) {
  const { width, height } = data;
  const middle = height / 2;
  return (
    <>
      <svg className="hexagon" width={width} height={height} aria-hidden="true">
        <polygon points={`1,${middle} 26,1 ${width - 26},1 ${width - 1},${middle} ${width - 26},${height - 1} 26,${height - 1}`} />
      </svg>
      <span className="question">{data.name}</span>
    </>
  );
}

function Contents({ data }) {
  if (data.type === 'condition') return <Decision data={data} />;
  if (data.type === 'code') return <code>{data.code}</code>;
  if (data.type === 'response') {
    return <><strong>{data.name}</strong><span className="note">{data.note}</span></>;
  }
  if (['end', 'try'].includes(data.type)) return <span>{data.name}</span>;
  if (['loop', 'error'].includes(data.type)) return <><Icon name={data.type} /><span className="name-path">{data.name}</span></>;
  return (
    <>
      <span className="tile"><Icon name={data.type} /></span>
      <span className="card-body">
        <Name name={data.name} type={data.type} />
        <span className="note"><span className="kind">{data.type}</span>{data.note && `  ${data.note}`}</span>
      </span>
    </>
  );
}

// Good answers are green, refused requests amber, server errors red
function toneOf({ type, status }) {
  if (type !== 'response' || typeof status !== 'number') return '';
  return status >= 500 ? 'tone-bad' : status >= 400 ? 'tone-warn' : 'tone-good';
}

function FlowNode({ data }) {
  const special = ['condition', 'code', 'response', 'end', 'try', 'loop', 'error'].includes(data.type);
  return (
    <>
      <Handle type="target" position={Position.Top} isConnectable={false} />
      <button
        type="button"
        className={`${classes(data, special ? `shape shape-${data.type}` : 'node card')} ${toneOf(data)}`}
        style={{ width: data.width, height: data.height }}
        title={data.name}
      >
        <Contents data={data} />
      </button>
      <Handle type="source" position={Position.Bottom} isConnectable={false} />
    </>
  );
}

// A smooth line through the points the layout chose, so it goes around the boxes
function smoothPath(points) {
  const [first, ...rest] = points;
  let path = `M${first.x},${first.y}`;
  rest.forEach((point, i) => {
    const next = rest[i + 1];
    if (next) path += ` Q${point.x},${point.y} ${(point.x + next.x) / 2},${(point.y + next.y) / 2}`;
    else path += ` L${point.x},${point.y}`;
  });
  return path;
}

function FlowEdge({ data, markerEnd }) {
  const tone = { Yes: 'is-yes', No: 'is-no', 'on error': 'is-error' }[data.label] ?? '';
  return (
    <>
      <BaseEdge path={smoothPath(data.points)} markerEnd={markerEnd} />
      {data.label && (
        <EdgeLabelRenderer>
          <span className={`edge-label ${tone} ${data.dimmed ? 'is-dimmed' : ''}`}
            style={{ transform: `translate(-50%, -50%) translate(${data.x}px, ${data.y}px)` }}>
            {data.label}
          </span>
        </EdgeLabelRenderer>
      )}
    </>
  );
}

export const nodeTypes = { component: ComponentNode, flow: FlowNode, lane: LaneNode };
export const edgeTypes = { flow: FlowEdge };
