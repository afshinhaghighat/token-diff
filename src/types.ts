/** Any JSON value found in a token file. */
export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

/** Which side of a comparison a token or diagnostic belongs to. */
export type Side = 'old' | 'new';

/** Token file dialect. `auto` picks `dtcg` when any `$value` key is present. */
export type TokenFormat = 'auto' | 'dtcg' | 'legacy';

export type DiagnosticCode =
  | 'invalid-document'
  | 'invalid-token'
  | 'duplicate-token'
  | 'missing-reference'
  | 'circular-reference';

export interface Diagnostic {
  code: DiagnosticCode;
  severity: 'error' | 'warning';
  /** Token path the diagnostic is anchored to (empty for document-level problems). */
  path: string;
  message: string;
  /** For `missing-reference`: the reference that could not be found. */
  reference?: string;
  /** For `circular-reference`: the loop, first path repeated at the end, e.g. `[a, b, a]`. */
  cycle?: string[];
  /** Set by `diffTokens`: which file the diagnostic came from. */
  side?: Side;
}

/** A token after flattening, before aliases are resolved. */
export interface FlatToken {
  /** Normalized dot path, e.g. `color.brand.primary`. */
  path: string;
  /** The value exactly as written in the file (may contain `{alias}` references). */
  raw: JsonValue;
  /** `$type`/`type`, inherited from parent groups in DTCG files. */
  type?: string;
  description?: string;
  /** Normalized paths of every token referenced by `raw`, in order of appearance. */
  references: string[];
}

export interface ParseResult {
  format: Exclude<TokenFormat, 'auto'>;
  tokens: Map<string, FlatToken>;
  diagnostics: Diagnostic[];
}

export interface ResolvedToken extends FlatToken {
  /** `ok` when every reference resolved; `error` when a missing or circular reference blocks it. */
  status: 'ok' | 'error';
  /** Fully resolved value. `undefined` when `status` is `error`. */
  value: JsonValue | undefined;
  /** For tokens with `status: 'error'`: the broken tokens/references that block resolution. */
  blockedBy?: string[];
}

export interface TokenSet {
  format: Exclude<TokenFormat, 'auto'>;
  tokens: Map<string, ResolvedToken>;
  /** Direct dependents: `dependents.get('color.blue.500')` lists tokens that reference it. */
  dependents: Map<string, Set<string>>;
  diagnostics: Diagnostic[];
}

/**
 * How a changed token changed:
 * - `value`      the token itself was edited and its resolved value differs
 * - `indirect`   the token was not edited, but an upstream alias changed its resolved value
 * - `reference`  the token was edited (e.g. re-pointed to another alias) but resolves to the same value
 * - `type`       only `$type` changed
 * - `unresolved` one side cannot be resolved (missing or circular reference); raw values are compared
 */
export type ChangeImpact = 'value' | 'indirect' | 'reference' | 'type' | 'unresolved';

export interface TokenSnapshot {
  raw: JsonValue;
  value: JsonValue | undefined;
  type?: string;
  status: 'ok' | 'error';
}

export interface TokenChange {
  path: string;
  kind: 'added' | 'removed' | 'changed';
  /** Only set for `kind: 'changed'`. */
  impact?: ChangeImpact;
  type?: string;
  old?: TokenSnapshot;
  new?: TokenSnapshot;
  /** For `indirect` changes: the edited upstream tokens that caused the change. */
  causes: string[];
  /** Every token that (transitively) aliases this one, in either release. */
  dependents: string[];
}

export interface DiffSummary {
  added: number;
  removed: number;
  changed: number;
  unchanged: number;
  byImpact: Record<ChangeImpact, number>;
  errors: number;
  warnings: number;
}

export interface DiffReport {
  schemaVersion: 1;
  summary: DiffSummary;
  /** Sorted by path. */
  changes: TokenChange[];
  diagnostics: Diagnostic[];
  tokenCount: { old: number; new: number };
}

export interface ParseOptions {
  format?: TokenFormat;
}

export type DiffOptions = ParseOptions;

/** Input accepted by `diffTokens`: a JSON string, a parsed object, or an already resolved set. */
export type TokenInput = string | Record<string, unknown> | TokenSet;
