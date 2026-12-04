import type { Diagnostic, FlatToken, JsonValue, ParseOptions, ParseResult } from './types.js';

const REFERENCE = /\{([^{}]+)\}/g;
const INVALID_SEGMENT = /[{}.]/;

/** Thrown when the input is not JSON at all. Everything else is reported as a diagnostic. */
export class TokenParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TokenParseError';
  }
}

/**
 * Normalize a token path or alias body: trims segments, drops a trailing
 * `.value` / `.$value` (Style Dictionary style) and joins with dots.
 */
export function normalizePath(path: string): string {
  const segments = path
    .split('.')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  const last = segments[segments.length - 1];
  if (segments.length > 1 && (last === 'value' || last === '$value')) segments.pop();
  return segments.join('.');
}

/** All alias references inside a raw value, normalized and de-duplicated, in order. */
export function extractReferences(raw: unknown): string[] {
  const found: string[] = [];
  const visit = (v: unknown) => {
    if (typeof v === 'string') {
      for (const m of v.matchAll(REFERENCE)) {
        const ref = normalizePath(m[1]!);
        if (ref && !found.includes(ref)) found.push(ref);
      }
    } else if (Array.isArray(v)) {
      v.forEach(visit);
    } else if (v && typeof v === 'object') {
      Object.values(v).forEach(visit);
    }
  };
  visit(raw);
  return found;
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function hasDollarValue(node: unknown): boolean {
  if (!isPlainObject(node)) return false;
  if ('$value' in node) return true;
  return Object.values(node).some(hasDollarValue);
}

/** Parse a JSON string into an object, throwing `TokenParseError` with a readable message. */
export function parseJson(text: string, label = 'input'): Record<string, unknown> {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (err) {
    throw new TokenParseError(`${label} is not valid JSON: ${(err as Error).message}`);
  }
  if (!isPlainObject(data)) throw new TokenParseError(`${label} must be a JSON object of token groups`);
  return data;
}

/**
 * Flatten a token document (W3C DTCG `$value` or legacy Style Dictionary `value`)
 * into a map of normalized paths. Never throws for malformed tokens; problems are
 * returned as diagnostics so valid tokens can still be compared.
 */
export function parseTokens(input: string | Record<string, unknown>, options: ParseOptions = {}): ParseResult {
  const doc = typeof input === 'string' ? parseJson(input) : input;
  const diagnostics: Diagnostic[] = [];
  const tokens = new Map<string, FlatToken>();

  if (!isPlainObject(doc)) {
    diagnostics.push({
      code: 'invalid-document',
      severity: 'error',
      path: '',
      message: 'Token document must be a JSON object of token groups.',
    });
    return { format: 'dtcg', tokens, diagnostics };
  }

  const format = options.format && options.format !== 'auto' ? options.format : hasDollarValue(doc) ? 'dtcg' : 'legacy';
  const valueKey = format === 'dtcg' ? '$value' : 'value';
  const typeKey = format === 'dtcg' ? '$type' : 'type';
  const descKey = format === 'dtcg' ? '$description' : 'description';

  const walk = (node: Record<string, unknown>, segments: string[], inheritedType: string | undefined) => {
    const groupType = typeof node[typeKey] === 'string' ? (node[typeKey] as string) : inheritedType;
    for (const [rawKey, child] of Object.entries(node)) {
      if (rawKey.startsWith('$')) continue;
      const key = rawKey.trim();
      const childPath = [...segments, key];
      const display = childPath.join('.');
      if (!key || INVALID_SEGMENT.test(key)) {
        diagnostics.push({
          code: 'invalid-token',
          severity: 'error',
          path: display,
          message: `Token or group name "${rawKey}" is invalid: names cannot be empty or contain ".", "{" or "}".`,
        });
        continue;
      }
      if (!isPlainObject(child)) {
        if (format === 'legacy' && (key === typeKey || key === descKey || key === 'comment')) continue;
        diagnostics.push({
          code: 'invalid-token',
          severity: 'warning',
          path: display,
          message: `"${display}" is neither a token (no "${valueKey}") nor a group; it was ignored.`,
        });
        continue;
      }
      if (valueKey in child) {
        const path = normalizePath(display);
        if (tokens.has(path)) {
          diagnostics.push({
            code: 'duplicate-token',
            severity: 'error',
            path,
            message: `Token "${path}" is defined more than once; the first definition is kept.`,
          });
          continue;
        }
        const raw = child[valueKey] as JsonValue;
        if (raw === undefined) continue;
        const ownType = typeof child[typeKey] === 'string' ? (child[typeKey] as string) : undefined;
        const description = typeof child[descKey] === 'string' ? (child[descKey] as string) : undefined;
        tokens.set(path, {
          path,
          raw,
          type: ownType ?? groupType,
          ...(description !== undefined ? { description } : {}),
          references: extractReferences(raw),
        });
      } else {
        walk(child, childPath, groupType);
      }
    }
  };

  walk(doc, [], undefined);
  return { format, tokens, diagnostics };
}
