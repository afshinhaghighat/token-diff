import { parseJson } from './parse.js';
import { getDependents, loadTokens } from './resolve.js';
import type {
  ChangeImpact,
  DiffOptions,
  DiffReport,
  JsonValue,
  ResolvedToken,
  TokenChange,
  TokenInput,
  TokenSet,
  TokenSnapshot,
} from './types.js';

/** Order-independent deep equality for JSON values. */
export function jsonEqual(a: JsonValue | undefined, b: JsonValue | undefined): boolean {
  if (a === b) return true;
  if (typeof a !== typeof b || a === null || b === null || a === undefined || b === undefined) return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    return a.every((v, i) => jsonEqual(v, b[i]));
  }
  if (typeof a === 'object' && typeof b === 'object') {
    const ka = Object.keys(a);
    const kb = Object.keys(b as object);
    if (ka.length !== kb.length) return false;
    return ka.every((k) => k in (b as object) && jsonEqual((a as Record<string, JsonValue>)[k], (b as Record<string, JsonValue>)[k]));
  }
  return false;
}

function isTokenSet(input: TokenInput): input is TokenSet {
  return typeof input === 'object' && input !== null && input.tokens instanceof Map && input.dependents instanceof Map;
}

function toSet(input: TokenInput, label: string, options: DiffOptions): TokenSet {
  if (isTokenSet(input)) return input;
  const doc = typeof input === 'string' ? parseJson(input, label) : input;
  return loadTokens(doc, options);
}

function snapshot(t: ResolvedToken): TokenSnapshot {
  return { raw: t.raw, value: t.value, ...(t.type !== undefined ? { type: t.type } : {}), status: t.status };
}

/**
 * Compare two token releases. Inputs may be JSON strings, parsed objects or
 * sets from `loadTokens`. Throws `TokenParseError` only if an input is not JSON;
 * every token-level problem becomes a diagnostic and valid tokens are still compared.
 */
export function diffTokens(oldInput: TokenInput, newInput: TokenInput, options: DiffOptions = {}): DiffReport {
  const oldSet = toSet(oldInput, 'old tokens', options);
  const newSet = toSet(newInput, 'new tokens', options);
  const paths = [...new Set([...oldSet.tokens.keys(), ...newSet.tokens.keys()])].sort();
  const changes: TokenChange[] = [];
  const byImpact: Record<ChangeImpact, number> = { value: 0, indirect: 0, reference: 0, type: 0, unresolved: 0 };
  let unchanged = 0;

  const dependentsOf = (path: string) =>
    [...new Set([...getDependents(oldSet, path), ...getDependents(newSet, path)])].sort();

  for (const path of paths) {
    const before = oldSet.tokens.get(path);
    const after = newSet.tokens.get(path);
    if (!before && after) {
      changes.push({ path, kind: 'added', type: after.type, new: snapshot(after), causes: [], dependents: dependentsOf(path) });
      continue;
    }
    if (before && !after) {
      changes.push({ path, kind: 'removed', type: before.type, old: snapshot(before), causes: [], dependents: dependentsOf(path) });
      continue;
    }
    if (!before || !after) continue;

    const rawChanged = !jsonEqual(before.raw, after.raw);
    const typeChanged = before.type !== after.type;
    const bothOk = before.status === 'ok' && after.status === 'ok';
    let impact: ChangeImpact | undefined;
    if (!bothOk) {
      if (rawChanged || before.status !== after.status || !jsonEqual(before.blockedBy as JsonValue, after.blockedBy as JsonValue)) {
        impact = 'unresolved';
      }
    } else {
      const valueChanged = !jsonEqual(before.value, after.value);
      if (valueChanged) impact = rawChanged ? 'value' : 'indirect';
      else if (rawChanged) impact = 'reference';
      else if (typeChanged) impact = 'type';
    }
    if (!impact) {
      unchanged++;
      continue;
    }
    byImpact[impact]++;
    changes.push({
      path,
      kind: 'changed',
      impact,
      type: after.type ?? before.type,
      old: snapshot(before),
      new: snapshot(after),
      causes: [],
      dependents: dependentsOf(path),
    });
  }

  // Root causes for indirect changes: edited tokens upstream in the new graph.
  const edited = new Set(
    changes.filter((c) => c.kind !== 'changed' || (c.impact !== 'indirect' && c.impact !== undefined)).map((c) => c.path),
  );
  for (const change of changes) {
    if (change.impact !== 'indirect') continue;
    const causes = new Set<string>();
    const seen = new Set<string>();
    const queue = [...(newSet.tokens.get(change.path)?.references ?? [])];
    while (queue.length) {
      const ref = queue.shift()!;
      if (seen.has(ref)) continue;
      seen.add(ref);
      if (edited.has(ref)) causes.add(ref);
      else queue.push(...(newSet.tokens.get(ref)?.references ?? []));
    }
    change.causes = [...causes].sort();
  }

  const diagnostics = [
    ...oldSet.diagnostics.map((d) => ({ ...d, side: 'old' as const })),
    ...newSet.diagnostics.map((d) => ({ ...d, side: 'new' as const })),
  ];

  return {
    schemaVersion: 1,
    summary: {
      added: changes.filter((c) => c.kind === 'added').length,
      removed: changes.filter((c) => c.kind === 'removed').length,
      changed: changes.filter((c) => c.kind === 'changed').length,
      unchanged,
      byImpact,
      errors: diagnostics.filter((d) => d.severity === 'error').length,
      warnings: diagnostics.filter((d) => d.severity === 'warning').length,
    },
    changes,
    diagnostics,
    tokenCount: { old: oldSet.tokens.size, new: newSet.tokens.size },
  };
}

export interface TokenImpact {
  /** The change to the token itself, if it changed. */
  change?: TokenChange;
  /** Changes to every token that aliases it (only those that actually changed). */
  affected: TokenChange[];
}

/** Everything a single token's change touched downstream. */
export function impactOf(report: DiffReport, path: string): TokenImpact {
  const change = report.changes.find((c) => c.path === path);
  const deps = new Set(change?.dependents ?? []);
  const affected = report.changes.filter((c) => deps.has(c.path) || c.causes.includes(path));
  return { ...(change ? { change } : {}), affected };
}
