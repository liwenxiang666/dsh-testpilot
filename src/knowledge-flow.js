// IDs remain internal to the diagram. Different copies of a neighbour may occur
// on both sides of a focused module, e.g. order submission and status callback.
import { Graph } from 'dagre-d3-es/src/graphlib/index.js';
import { layout } from 'dagre-d3-es/src/dagre/layout.js';
import { MarkerType } from './vendor/xyflow.js';

export function buildKnowledgeFlow(rows, relations, focus) {
  const nodes = [],
    edges = [],
    W = 184,
    H = 66;
  const keys = new Map(rows.map((x, i) => [x.name, 'module-' + i]));
  const pairs = new Map();
  const linked = new Set();
  for (const x of relations) {
    if (!keys.has(x.from) || !keys.has(x.to)) continue;
    const key = keys.get(x.from) + '-' + keys.get(x.to);
    linked.add(x.from);
    linked.add(x.to);
    if (!pairs.has(key)) pairs.set(key, []);
    pairs.get(key).push(x);
  }
  const add = (x, prefix = '', left = 0, top = 0) => {
    nodes.push({
      id: prefix + keys.get(x.name),
      data: { ...x, focus: x.name === focus },
      type: 'module',
      position: { x: left, y: top },
      width: W,
      height: H,
      ariaLabel: x.name,
    });
  };
  if (focus) {
    const center = rows.find((x) => x.name === focus);
    if (!center) return { nodes, edges };
    const inbound = new Set(
      relations.filter((x) => x.to === focus).map((x) => x.from),
    );
    const outbound = new Set(
      relations.filter((x) => x.from === focus).map((x) => x.to),
    );
    for (const [i, group] of [
      rows.filter((x) => inbound.has(x.name)),
      [center],
      rows.filter((x) => outbound.has(x.name)),
    ].entries()) {
      const prefix = ['in-', '', 'out-'][i],
        top = 0;
      const name = ['上游 ' + group.length, '当前模块', '下游 ' + group.length][
        i
      ];
      nodes.push({
        id: 'label-' + i,
        type: 'caption',
        data: { name },
        position: { x: i * 384, y: top - 45 },
        width: W,
        height: 32,
        focusable: false,
        selectable: false,
      });
      group.forEach((x, n) =>
        add(x, prefix, i * 384, top + n * 108 + (i === 0 ? 0 : 10)),
      );
    }
  } else {
    const graph = new Graph()
      .setGraph({ rankdir: 'LR', nodesep: 46, ranksep: 194 })
      .setDefaultEdgeLabel(() => ({}));
    rows.forEach((x) => {
      if (linked.has(x.name))
        graph.setNode(keys.get(x.name), { width: W, height: H });
    });
    for (const [{ from, to }] of pairs.values())
      graph.setEdge(keys.get(from), keys.get(to));
    if (graph.nodeCount() > 0) layout(graph);
    let bottom = 0;
    for (const x of rows.filter((r) => linked.has(r.name))) {
      const pos = graph.node(keys.get(x.name));
      add(x, '', pos.x - W / 2, pos.y - H / 2);
      bottom = Math.max(bottom, pos.y + H / 2 + 72);
    }
    const orphan = rows.filter((r) => !linked.has(r.name)),
      n = Math.max(1, Math.ceil(Math.sqrt(orphan.length * 1.15)));
    orphan.forEach((r, i) =>
      add(r, '', (i % n) * (W + 46), bottom + Math.floor(i / n) * (H + 42)),
    );
  }
  for (const [id, items] of pairs) {
    const { name, from, to } = items[0];
    const isDraft = items.some((r) => r.review !== '已采纳' || r.stale);
    const color = isDraft ? '#c27b26' : '#2f65ca';
    edges.push({
      id,
      source: (focus ? 'in-' : '') + keys.get(from),
      target: keys.get(to),
      data: { items },
      type: 'smoothstep',
      label:
        (name.length > 8 ? name.slice(0, 7) + '…' : name) +
        (items.length > 1 ? ' ×' + items.length : ''),
      labelStyle: { fontSize: 12, fill: isDraft ? '#a05b10' : '#2459b1' },
      labelBgStyle: {
        fill: isDraft ? '#fff7e7' : '#edf4ff',
        stroke: isDraft ? '#e8c58d' : '#cee0fb',
      },
      labelBgPadding: [10, 5],
      labelBgBorderRadius: 5,
      markerEnd: { type: MarkerType.ArrowClosed, color, width: 11, height: 11 },
      style: {
        stroke: color,
        strokeDasharray: isDraft ? '5 4' : 'none',
        strokeWidth: 1.5,
      },
      ariaLabel: from + ' → ' + to + ' ' + name,
    });
    if (focus && from === focus) {
      edges.at(-1).source = keys.get(from);
      edges.at(-1).target = 'out-' + keys.get(to);
    }
  }
  return { nodes, edges };
}
