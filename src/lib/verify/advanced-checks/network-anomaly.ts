export type NetworkCertificate = {
  pwpId: string;
  piboId: string;
  quantityKg: number;
};

export type NetworkTransfer = {
  fromPiboId: string;
  toPiboId: string;
  quantityKg: number;
};

export type NetworkCapacity = { pwpId: string; capacityKg: number };

export type NetworkAnomaly = {
  communityId: string;
  pwpIds: string[];
  piboIds: string[];
  totalCertsKg: number;
  totalCapacityKg: number;
  ratio: number;
  circularCycles: string[][];
};

type WeightedGraph = Map<string, Map<string, number>>;

function addEdge(graph: WeightedGraph, a: string, b: string, weight: number) {
  if (a === b || weight <= 0 || !Number.isFinite(weight)) return;
  graph.get(a)?.set(b, (graph.get(a)?.get(b) ?? 0) + weight);
  graph.get(b)?.set(a, (graph.get(b)?.get(a) ?? 0) + weight);
}

function connectedComponents(graph: WeightedGraph): string[][] {
  const visited = new Set<string>();
  const components: string[][] = [];
  for (const start of graph.keys()) {
    if (visited.has(start)) continue;
    const component: string[] = [];
    const pending = [start];
    visited.add(start);
    while (pending.length > 0) {
      const node = pending.pop()!;
      component.push(node);
      for (const neighbor of graph.get(node)?.keys() ?? []) {
        if (visited.has(neighbor)) continue;
        visited.add(neighbor);
        pending.push(neighbor);
      }
    }
    components.push(component);
  }
  return components;
}

function findShortCycles(graph: WeightedGraph): string[][] {
  const found = new Map<string, string[]>();
  for (const start of graph.keys()) {
    const walk = (node: string, path: string[]) => {
      if (path.length > 4) return;
      for (const next of graph.get(node)?.keys() ?? []) {
        if (next === start && path.length >= 3) {
          const cycle = [...path].sort().join("|");
          found.set(cycle, path);
        } else if (next > start && !path.includes(next)) {
          walk(next, [...path, next]);
        }
      }
    };
    walk(start, [start]);
  }
  return [...found.values()];
}

export function detectNetworkAnomalies(input: {
  certificates: NetworkCertificate[];
  capacities: NetworkCapacity[];
  transfers?: NetworkTransfer[];
}): NetworkAnomaly[] {
  const graph: WeightedGraph = new Map();
  for (const certificate of input.certificates) {
    const pwp = `pwp:${certificate.pwpId}`;
    const pibo = `pibo:${certificate.piboId}`;
    graph.set(pwp, graph.get(pwp) ?? new Map());
    graph.set(pibo, graph.get(pibo) ?? new Map());
    addEdge(graph, pwp, pibo, certificate.quantityKg);
  }
  for (const transfer of input.transfers ?? []) {
    const from = `pibo:${transfer.fromPiboId}`;
    const to = `pibo:${transfer.toPiboId}`;
    graph.set(from, graph.get(from) ?? new Map());
    graph.set(to, graph.get(to) ?? new Map());
    addEdge(graph, from, to, transfer.quantityKg);
  }
  const grouped = connectedComponents(graph);
  const cycles = findShortCycles(graph);
  const capacities = new Map(input.capacities.map((row) => [row.pwpId, row.capacityKg]));
  return grouped.flatMap((nodes, community) => {
    const pwpIds = nodes.filter((node) => node.startsWith("pwp:")).map((node) => node.slice(4));
    const piboIds = nodes.filter((node) => node.startsWith("pibo:")).map((node) => node.slice(5));
    const memberSet = new Set(nodes);
    const communityCycles = cycles.filter((cycle) => cycle.every((node) => memberSet.has(node)));
    const totalCertsKg = input.certificates
      .filter((row) => pwpIds.includes(row.pwpId) && piboIds.includes(row.piboId))
      .reduce((sum, row) => sum + row.quantityKg, 0);
    const totalCapacityKg = pwpIds.reduce(
      (sum, id) => sum + (capacities.get(id) ?? 0),
      0,
    );
    const ratio = totalCapacityKg > 0 ? totalCertsKg / totalCapacityKg : 0;
    if (ratio <= 1.5 && communityCycles.length === 0) return [];
    return [{
      communityId: `network-component-${community}`,
      pwpIds,
      piboIds,
      totalCertsKg,
      totalCapacityKg,
      ratio,
      circularCycles: communityCycles,
    }];
  });
}
