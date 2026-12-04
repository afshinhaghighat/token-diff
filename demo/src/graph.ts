import type { TokenSet } from 'token-diff';

export interface TreeNode {
  path: string;
  children: TreeNode[];
  /** True when the path was already shown higher up (loop or diamond). */
  repeat?: boolean;
  missing?: boolean;
}

const MAX_DEPTH = 6;

/** What `path` is built from: its references, recursively. */
export function upstreamTree(set: TokenSet | undefined, path: string): TreeNode[] {
  if (!set) return [];
  const walk = (p: string, seen: Set<string>, depth: number): TreeNode[] =>
    (set.tokens.get(p)?.references ?? []).map((ref) => {
      if (!set.tokens.has(ref)) return { path: ref, children: [], missing: true };
      if (seen.has(ref) || depth >= MAX_DEPTH) return { path: ref, children: [], repeat: true };
      return { path: ref, children: walk(ref, new Set([...seen, ref]), depth + 1) };
    });
  return walk(path, new Set([path]), 0);
}

/** Who uses `path`: direct dependents in either release, recursively. */
export function downstreamTree(sets: Array<TokenSet | undefined>, path: string): TreeNode[] {
  const direct = (p: string) => [...new Set(sets.flatMap((s) => [...(s?.dependents.get(p) ?? [])]))].sort();
  const walk = (p: string, seen: Set<string>, depth: number): TreeNode[] =>
    direct(p).map((d) => {
      if (seen.has(d) || depth >= MAX_DEPTH) return { path: d, children: [], repeat: true };
      return { path: d, children: walk(d, new Set([...seen, d]), depth + 1) };
    });
  return walk(path, new Set([path]), 0);
}
