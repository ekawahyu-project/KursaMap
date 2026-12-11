import { haversineM } from '../geo';
import type { Edge, Graph } from './graph';

class MinHeap<T> {
  private items: { key: number; value: T }[] = [];

  get size(): number {
    return this.items.length;
  }

  push(key: number, value: T): void {
    const a = this.items;
    a.push({ key, value });
    let i = a.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (a[parent]!.key <= a[i]!.key) break;
      [a[parent], a[i]] = [a[i]!, a[parent]!];
      i = parent;
    }
  }

  pop(): T | undefined {
    const a = this.items;
    if (a.length === 0) return undefined;
    const top = a[0]!;
    const last = a.pop()!;
    if (a.length > 0) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < a.length && a[l]!.key < a[m]!.key) m = l;
        if (r < a.length && a[r]!.key < a[m]!.key) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i]!, a[m]!];
        i = m;
      }
    }
    return top.value;
  }
}

export type EdgeCost = (edge: Edge) => number;

/**
 * A* over the graph. Edges with cost Infinity are skipped (excluded from the graph).
 * The haversine heuristic is admissible because every edge cost >= its length.
 */
export function astar(graph: Graph, start: string, goal: string, cost: EdgeCost): Edge[] | null {
  const goalNode = graph.nodes.get(goal);
  if (!goalNode || !graph.nodes.has(start)) return null;
  const h = (id: string) => haversineM(graph.nodes.get(id)!, goalNode);

  const g = new Map<string, number>([[start, 0]]);
  const cameFrom = new Map<string, Edge & { from: string }>();
  const closed = new Set<string>();
  const open = new MinHeap<string>();
  open.push(h(start), start);

  while (open.size > 0) {
    const current = open.pop()!;
    if (current === goal) break;
    if (closed.has(current)) continue;
    closed.add(current);
    const gCur = g.get(current)!;
    for (const edge of graph.adjacency.get(current) ?? []) {
      const c = cost(edge);
      if (!Number.isFinite(c)) continue;
      const tentative = gCur + c;
      if (tentative < (g.get(edge.to) ?? Infinity)) {
        g.set(edge.to, tentative);
        cameFrom.set(edge.to, { ...edge, from: current });
        open.push(tentative + h(edge.to), edge.to);
      }
    }
  }

  if (!g.has(goal)) return null;
  const path: Edge[] = [];
  let node = goal;
  while (node !== start) {
    const step = cameFrom.get(node);
    if (!step) return null;
    path.push({ segment: step.segment, to: step.to, dir: step.dir });
    node = step.from;
  }
  return path.reverse();
}
