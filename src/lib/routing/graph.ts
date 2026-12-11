import type { NodeData, SegmentBase } from '../../types';
import type { Direction } from './cost';

export interface Edge {
  segment: SegmentBase;
  to: string;
  dir: Direction;
}

export interface Graph {
  nodes: Map<string, NodeData>;
  adjacency: Map<string, Edge[]>;
  segments: Map<string, SegmentBase>;
}

/** Undirected graph built from effective segments; each segment yields two directed edges. */
export function buildGraph(nodes: NodeData[], segments: SegmentBase[]): Graph {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const adjacency = new Map<string, Edge[]>();
  for (const n of nodes) adjacency.set(n.id, []);
  for (const s of segments) {
    if (!nodeMap.has(s.fromNode) || !nodeMap.has(s.toNode)) continue;
    adjacency.get(s.fromNode)!.push({ segment: s, to: s.toNode, dir: 'forward' });
    adjacency.get(s.toNode)!.push({ segment: s, to: s.fromNode, dir: 'backward' });
  }
  return { nodes: nodeMap, adjacency, segments: new Map(segments.map((s) => [s.id, s])) };
}
