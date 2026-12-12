import type { AdvancedCheckResult, BehavioralFeatures } from "./types";

export type BehavioralSample = {
  pwpId: string;
  features: BehavioralFeatures;
};

type TreeNode =
  | { split: number; value: number; left: TreeNode; right: TreeNode }
  | { size: number };

const FEATURE_KEYS: (keyof BehavioralFeatures)[] = [
  "dailyIssuanceRate",
  "capacityUtilizationPct",
  "daysSinceRegistration",
  "ctoToCertRatio",
  "roundNumberFrequency",
  "burstScore",
];

function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function averagePathLength(size: number): number {
  if (size <= 1) return 0;
  if (size === 2) return 1;
  const harmonic = Math.log(size - 1) + 0.5772156649;
  return 2 * harmonic - (2 * (size - 1)) / size;
}

function buildTree(
  rows: BehavioralFeatures[],
  depth: number,
  maxDepth: number,
  random: () => number,
): TreeNode {
  if (depth >= maxDepth || rows.length <= 1) return { size: rows.length };
  const featureIndex = Math.floor(random() * FEATURE_KEYS.length);
  const key = FEATURE_KEYS[featureIndex];
  const values = rows.map((row) => row[key]);
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (min === max) return { size: rows.length };

  const split = min + random() * (max - min);
  const left = rows.filter((row) => row[key] < split);
  const right = rows.filter((row) => row[key] >= split);
  if (left.length === 0 || right.length === 0) return { size: rows.length };
  return {
    split: featureIndex,
    value: split,
    left: buildTree(left, depth + 1, maxDepth, random),
    right: buildTree(right, depth + 1, maxDepth, random),
  };
}

function pathLength(
  row: BehavioralFeatures,
  node: TreeNode,
  depth = 0,
): number {
  if ("size" in node) return depth + averagePathLength(node.size);
  const key = FEATURE_KEYS[node.split];
  return pathLength(
    row,
    row[key] < node.value ? node.left : node.right,
    depth + 1,
  );
}

export function scoreBehavioralSamples(
  samples: BehavioralSample[],
  options: { trees?: number; sampleSize?: number; seed?: number } = {},
): Array<{ pwpId: string; score: number }> {
  if (samples.length < 2) return samples.map(({ pwpId }) => ({ pwpId, score: 0 }));
  const treeCount = options.trees ?? 100;
  const sampleSize = Math.min(options.sampleSize ?? 256, samples.length);
  const random = seededRandom(options.seed ?? 17321);
  const maxDepth = Math.ceil(Math.log2(sampleSize));
  const forest = Array.from({ length: treeCount }, () => {
    const shuffled = [...samples];
    for (let index = shuffled.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(random() * (index + 1));
      [shuffled[index], shuffled[swap]] = [shuffled[swap], shuffled[index]];
    }
    return buildTree(
      shuffled.slice(0, sampleSize).map((sample) => sample.features),
      0,
      maxDepth,
      random,
    );
  });
  const normalization = averagePathLength(sampleSize) || 1;
  return samples.map((sample) => {
    const meanPath =
      forest.reduce(
        (sum, tree) => sum + pathLength(sample.features, tree),
        0,
      ) / forest.length;
    return { pwpId: sample.pwpId, score: 2 ** (-meanPath / normalization) };
  });
}

export function checkBehavioralAnomaly(input: {
  pwpId: string;
  features: BehavioralFeatures;
  population: BehavioralSample[];
}): AdvancedCheckResult {
  const samples = input.population.filter((sample) => sample.pwpId !== input.pwpId);
  const allSamples = [...samples, { pwpId: input.pwpId, features: input.features }];
  if (allSamples.length < 20) {
    return {
      check: "behavioral_anomaly",
      status: "unavailable",
      reason: "At least 20 PWP profiles are required for an anomaly baseline.",
      evidence: { populationSize: allSamples.length },
    };
  }
  const scores = scoreBehavioralSamples(allSamples);
  const ownScore = scores.find((sample) => sample.pwpId === input.pwpId)?.score;
  if (ownScore === undefined) {
    return {
      check: "behavioral_anomaly",
      status: "unavailable",
      reason: "Unable to compute the PWP anomaly score.",
    };
  }
  const threshold =
    [...scores].sort((a, b) => a.score - b.score)[
      Math.ceil(scores.length * 0.95) - 1
    ]?.score ?? 1;
  return {
    check: "behavioral_anomaly",
    status: ownScore >= threshold ? "warning" : "pass",
    reason:
      ownScore >= threshold
        ? "PWP behavior falls in the highest 5% anomaly-score band."
        : "PWP behavior is within the model baseline.",
    evidence: { score: ownScore, threshold, features: input.features },
  };
}
