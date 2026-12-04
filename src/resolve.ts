import { normalizePath, parseTokens } from './parse.js';
import type { Diagnostic, JsonValue, ParseOptions, ParseResult, ResolvedToken, TokenSet } from './types.js';

const EXACT_REFERENCE = /^\s*\{([^{}]+)\}\s*$/;
const REFERENCE = /\{([^{}]+)\}/g;

class Blocked extends Error {
  constructor(readonly blockers: string[]) {
    super('blocked');
  }
}

/**
 * Resolve every alias in a parsed token set. Missing and circular references are
 * reported once at their origin; tokens that depend on them get `status: 'error'`
 * and a `blockedBy` list, while every unaffected token resolves normally.
 */
export function resolveTokens(parsed: ParseResult): TokenSet {
  const diagnostics: Diagnostic[] = [...parsed.diagnostics];
  const tokens = new Map<string, ResolvedToken>();
  const dependents = new Map<string, Set<string>>();
  const done = new Map<string, { value?: JsonValue; blockers?: string[] }>();
  const reportedCycles = new Set<string>();
  const reportedMissing = new Set<string>();

  for (const token of parsed.tokens.values()) {
    for (const ref of token.references) {
      if (!dependents.has(ref)) dependents.set(ref, new Set());
      dependents.get(ref)!.add(token.path);
    }
  }

  const resolvePath = (path: string, stack: string[]): JsonValue => {
    const cached = done.get(path);
    if (cached) {
      if (cached.blockers) throw new Blocked(cached.blockers);
      return cached.value as JsonValue;
    }
    const loopStart = stack.indexOf(path);
    if (loopStart !== -1) {
      const cycle = [...stack.slice(loopStart), path];
      const members = cycle.slice(0, -1);
      // Rotate so the alphabetically first member starts the loop: stable output.
      const first = members.indexOf([...members].sort()[0]!);
      const rotated = [...members.slice(first), ...members.slice(0, first)];
      const key = rotated.join('>');
      if (!reportedCycles.has(key)) {
        reportedCycles.add(key);
        const loop = [...rotated, rotated[0]!];
        diagnostics.push({
          code: 'circular-reference',
          severity: 'error',
          path: rotated[0]!,
          cycle: loop,
          message: `Circular reference: ${loop.join(' → ')}`,
        });
      }
      for (const m of members) done.set(m, { blockers: rotated });
      throw new Blocked(rotated);
    }
    const token = parsed.tokens.get(path)!;
    try {
      const value = resolveValue(token.raw, path, [...stack, path]);
      if (!done.has(path)) done.set(path, { value });
      const final = done.get(path)!;
      if (final.blockers) throw new Blocked(final.blockers);
      return value;
    } catch (err) {
      if (!(err instanceof Blocked)) throw err;
      if (!done.has(path)) done.set(path, { blockers: err.blockers });
      throw err;
    }
  };

  const lookup = (refBody: string, from: string, stack: string[]): JsonValue => {
    const ref = normalizePath(refBody);
    if (!parsed.tokens.has(ref)) {
      const key = `${from}>${ref}`;
      if (!reportedMissing.has(key)) {
        reportedMissing.add(key);
        diagnostics.push({
          code: 'missing-reference',
          severity: 'error',
          path: from,
          reference: ref,
          message: `"${from}" references {${ref}}, which does not exist.`,
        });
      }
      throw new Blocked([`{${ref}}`]);
    }
    return resolvePath(ref, stack);
  };

  const resolveValue = (raw: JsonValue, from: string, stack: string[]): JsonValue => {
    if (typeof raw === 'string') {
      const exact = EXACT_REFERENCE.exec(raw);
      if (exact) return lookup(exact[1]!, from, stack);
      if (!raw.includes('{')) return raw;
      const blockers: string[] = [];
      const out = raw.replace(REFERENCE, (_m, body: string) => {
        try {
          const v = lookup(body, from, stack);
          return typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean' ? String(v) : JSON.stringify(v);
        } catch (err) {
          if (!(err instanceof Blocked)) throw err;
          blockers.push(...err.blockers);
          return '';
        }
      });
      if (blockers.length) throw new Blocked(blockers);
      return out;
    }
    if (Array.isArray(raw)) return collect(raw.map((v) => () => resolveValue(v, from, stack)));
    if (raw && typeof raw === 'object') {
      const entries = Object.entries(raw);
      const values = collect(entries.map(([, v]) => () => resolveValue(v, from, stack)));
      return Object.fromEntries(entries.map(([k], i) => [k, values[i]!]));
    }
    return raw;
  };

  /** Resolve all parts, collecting every blocker instead of stopping at the first. */
  const collect = (parts: Array<() => JsonValue>): JsonValue[] => {
    const blockers: string[] = [];
    const out = parts.map((fn) => {
      try {
        return fn();
      } catch (err) {
        if (!(err instanceof Blocked)) throw err;
        blockers.push(...err.blockers);
        return null;
      }
    });
    if (blockers.length) throw new Blocked(blockers);
    return out;
  };

  for (const token of parsed.tokens.values()) {
    try {
      const value = resolvePath(token.path, []);
      tokens.set(token.path, { ...token, status: 'ok', value });
    } catch (err) {
      if (!(err instanceof Blocked)) throw err;
      tokens.set(token.path, { ...token, status: 'error', value: undefined, blockedBy: [...new Set(err.blockers)].sort() });
    }
  }

  return { format: parsed.format, tokens, dependents, diagnostics };
}

/** Parse and resolve in one step. */
export function loadTokens(input: string | Record<string, unknown>, options: ParseOptions = {}): TokenSet {
  return resolveTokens(parseTokens(input, options));
}

/**
 * Tokens that alias `path`, directly or (by default) transitively, sorted by path.
 */
export function getDependents(set: TokenSet, path: string, options: { transitive?: boolean } = {}): string[] {
  const transitive = options.transitive ?? true;
  const seen = new Set<string>();
  const queue = [normalizePath(path)];
  while (queue.length) {
    const current = queue.shift()!;
    for (const dep of set.dependents.get(current) ?? []) {
      if (seen.has(dep)) continue;
      seen.add(dep);
      if (transitive) queue.push(dep);
    }
  }
  seen.delete(normalizePath(path));
  return [...seen].sort();
}
