import { useEffect, useMemo, useState, type DragEvent } from 'react';
import { diffTokens, impactOf, loadTokens, TokenParseError, type ChangeImpact, type DiffReport, type TokenChange, type TokenSet } from 'token-diff';
import { downstreamTree, upstreamTree, type TreeNode } from './graph';
import { Outputs } from './Outputs';
import { Chip, SampleUI, ValuePreview } from './Preview';
import { mapRoles } from './roles';
import { SCENARIOS } from './scenarios';
import { TriangleAlert } from 'lucide-react';

type Side = { name: string; text: string };
type Filter = 'all' | 'added' | 'removed' | ChangeImpact;

const IMPACT: Record<ChangeImpact, { label: string; hint: string }> = {
  value: { label: 'Edited', hint: 'The token itself was edited and looks different.' },
  indirect: { label: 'Via alias', hint: 'Not edited, but something it aliases changed.' },
  reference: { label: 'Re-pointed', hint: 'Points at a different alias that resolves to the same value. No visual change.' },
  type: { label: 'Type', hint: 'Only $type changed.' },
  unresolved: { label: 'Unresolved', hint: 'A missing or circular reference blocks one side.' },
};

const tag = (c: TokenChange) => (c.kind === 'changed' ? c.impact! : c.kind);
const tagLabel = (c: TokenChange) => (c.kind === 'changed' ? IMPACT[c.impact!].label : c.kind === 'added' ? 'Added' : 'Removed');

function load(side: Side, label: string): { set?: TokenSet; error?: string } {
  try {
    return { set: loadTokens(JSON.parse(side.text)) };
  } catch (err) {
    if (err instanceof SyntaxError) return { error: `${label}: not valid JSON (${err.message})` };
    if (err instanceof TokenParseError) return { error: `${label}: ${err.message}` };
    throw err;
  }
}

export function Playground() {
  const [scenarioId, setScenarioId] = useState(SCENARIOS[0]!.id);
  const scenario = SCENARIOS.find((s) => s.id === scenarioId);
  const [oldSide, setOld] = useState<Side>({ name: SCENARIOS[0]!.files[0], text: SCENARIOS[0]!.old });
  const [newSide, setNew] = useState<Side>({ name: SCENARIOS[0]!.files[1], text: SCENARIOS[0]!.new });
  const [selected, setSelected] = useState(SCENARIOS[0]!.focus);
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState(false);

  const pick = (id: string) => {
    const s = SCENARIOS.find((x) => x.id === id)!;
    setScenarioId(id);
    setOld({ name: s.files[0], text: s.old });
    setNew({ name: s.files[1], text: s.new });
    setSelected(s.focus);
    setFilter('all');
    setQuery('');
  };
  const custom = (side: 'old' | 'new', next: Side) => {
    setScenarioId('custom');
    (side === 'old' ? setOld : setNew)(next);
  };

  const oldLoad = useMemo(() => load(oldSide, 'Old release'), [oldSide]);
  const newLoad = useMemo(() => load(newSide, 'New release'), [newSide]);
  const report = useMemo(() => (oldLoad.set && newLoad.set ? diffTokens(oldLoad.set, newLoad.set) : undefined), [oldLoad.set, newLoad.set]);

  // Keep a sensible selection when files change.
  useEffect(() => {
    if (!report || report.changes.some((c) => c.path === selected) || oldLoad.set?.tokens.has(selected) || newLoad.set?.tokens.has(selected)) return;
    const first = report.changes.find((c) => c.impact === 'value') ?? report.changes[0];
    if (first) setSelected(first.path);
  }, [report, selected, oldLoad.set, newLoad.set]);

  return (
    <section className="playground" id="playground">
      <header className="section-head">
        <span className="kicker">01 · Playground</span>
        <h2>Pick a scenario, or drop in your own release.</h2>
        <p>Everything runs in your browser with the same library you install from npm. Your files never leave this page.</p>
      </header>

      <div className="scenarios" role="tablist">
        {SCENARIOS.map((s, i) => (
          <button key={s.id} role="tab" aria-selected={s.id === scenarioId} className={`scenario${s.id === scenarioId ? ' on' : ''}`} onClick={() => pick(s.id)}>
            <span className="scn-num">{String(i + 1).padStart(2, '0')}</span>
            <span className="scn-title">{s.title}</span>
            <span className="scn-blurb">{s.blurb}</span>
          </button>
        ))}
        <div className={`scenario custom${scenarioId === 'custom' ? ' on' : ''}`}>
          <span className="scn-num">↑</span>
          <span className="scn-title">Your files</span>
          <span className="scn-blurb">Drop JSON on the slots below, or edit the JSON in place. DTCG and Style Dictionary are detected automatically.</span>
        </div>
      </div>

      <div className="slots">
        <FileSlot label="Old release" side={oldSide} onChange={(s) => custom('old', s)} error={oldLoad.error} count={oldLoad.set?.tokens.size} format={oldLoad.set?.format} />
        <button
          className="swap"
          title="Swap old and new"
          onClick={() => {
            setScenarioId('custom');
            setOld(newSide);
            setNew(oldSide);
          }}
        >
          ⇄
        </button>
        <FileSlot label="New release" side={newSide} onChange={(s) => custom('new', s)} error={newLoad.error} count={newLoad.set?.tokens.size} format={newLoad.set?.format} />
      </div>
      <div className="slot-tools">
        <button className="btn btn-quiet" onClick={() => setEditing((e) => !e)}>
          {editing ? 'Hide JSON editors' : 'Edit JSON in place'}
        </button>
        {scenario && <span className="muted small">Scenario: {scenario.title}. Try changing a hex value below and watch the impact update.</span>}
      </div>
      {editing && (
        <div className="editors">
          <textarea spellCheck={false} value={oldSide.text} onChange={(e) => custom('old', { name: oldSide.name, text: e.target.value })} aria-label="Old release JSON" />
          <textarea spellCheck={false} value={newSide.text} onChange={(e) => custom('new', { name: newSide.name, text: e.target.value })} aria-label="New release JSON" />
        </div>
      )}

      {report && oldLoad.set && newLoad.set ? (
        <Results
          report={report}
          oldSet={oldLoad.set}
          newSet={newLoad.set}
          selected={selected}
          setSelected={setSelected}
          filter={filter}
          setFilter={setFilter}
          query={query}
          setQuery={setQuery}
          files={[oldSide.name, newSide.name]}
        />
      ) : (
        <div className="empty-state">Fix the JSON above to see the comparison.</div>
      )}
    </section>
  );
}

function FileSlot({ label, side, onChange, error, count, format }: { label: string; side: Side; onChange: (s: Side) => void; error?: string; count?: number; format?: string }) {
  const [over, setOver] = useState(false);
  const read = (file?: File) => file && file.text().then((text) => onChange({ name: file.name, text }));
  return (
    <label
      className={`slot${over ? ' over' : ''}${error ? ' bad' : ''}`}
      onDragOver={(e: DragEvent) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e: DragEvent) => {
        e.preventDefault();
        setOver(false);
        read(e.dataTransfer.files[0]);
      }}
    >
      <span className="slot-label">{label}</span>
      <span className="slot-name">{side.name}</span>
      <span className="slot-meta">{error ?? (count !== undefined ? `${count} tokens · ${format === 'dtcg' ? 'W3C DTCG' : 'Style Dictionary'} · drop or click to replace` : '')}</span>
      <input type="file" accept=".json,application/json" onChange={(e) => read(e.target.files?.[0])} />
    </label>
  );
}

interface ResultsProps {
  report: DiffReport;
  oldSet: TokenSet;
  newSet: TokenSet;
  selected: string;
  setSelected: (p: string) => void;
  filter: Filter;
  setFilter: (f: Filter) => void;
  query: string;
  setQuery: (q: string) => void;
  files: [string, string];
}

function Results({ report, oldSet, newSet, selected, setSelected, filter, setFilter, query, setQuery, files }: ResultsProps) {
  const { summary } = report;
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return report.changes.filter((c) => (filter === 'all' || tag(c) === filter) && (!q || c.path.toLowerCase().includes(q)));
  }, [report, filter, query]);
  const counts = useMemo(() => {
    const m: Record<string, number> = {};
    for (const c of report.changes) m[tag(c)] = (m[tag(c)] ?? 0) + 1;
    return m;
  }, [report]);
  const impact = impactOf(report, selected);
  const highlight = new Set([selected, ...impact.affected.map((a) => a.path)]);
  const total = report.changes.length || 1;
  const segments: Array<[string, number]> = (['value', 'indirect', 'reference', 'type', 'unresolved', 'added', 'removed'] as const).map((k) => [k, counts[k] ?? 0]);

  return (
    <>
      <div className="summary">
        <div className="stats">
          <Stat n={summary.changed} label="changed" />
          <Stat n={summary.added} label="added" />
          <Stat n={summary.removed} label="removed" />
          <Stat n={summary.unchanged} label="unchanged" quiet />
          <Stat n={summary.errors} label={summary.errors === 1 ? 'error' : 'errors'} alarm={summary.errors > 0} />
        </div>
        <div className="impact-bar" aria-label="Changes by impact">
          {segments.filter(([, n]) => n).map(([k, n]) => (
            <button key={k} className={`seg-${k}${filter === k ? ' on' : ''}`} style={{ flexGrow: n }} title={`${n} ${k}`} onClick={() => setFilter(filter === k ? 'all' : (k as Filter))}>
              <span>
                {n} {k === 'value' ? 'edited' : k === 'indirect' ? 'via alias' : k === 'reference' ? 're-pointed' : k}
              </span>
            </button>
          ))}
          {!report.changes.length && <span className="seg-none">No changes</span>}
        </div>
        <span className="sr-only">{total}</span>
      </div>

      {report.diagnostics.length > 0 && (
        <div className="diagnostics">
          <div className="diag-head">
            <strong>
              {report.diagnostics.length} diagnostic{report.diagnostics.length === 1 ? '' : 's'}
            </strong>
            <span>Broken references are reported at their origin. Everything else is still compared.</span>
          </div>
          <ul>
            {report.diagnostics.map((d, i) => (
              <li key={i} className={d.severity}>
                <span className="diag-code">{d.code}</span>
                <span className="diag-side">{d.side} file</span>
                {d.cycle ? (
                  <span className="cycle">
                    {d.cycle.map((p, j) => (
                      <span key={j}>
                        {j > 0 && <span className="cyc-arrow">→</span>}
                        <button className="link" onClick={() => setSelected(p)}>
                          {p}
                        </button>
                      </span>
                    ))}
                  </span>
                ) : (
                  <span className="diag-msg">
                    <button className="link" onClick={() => setSelected(d.path)}>
                      {d.path || '(document)'}
                    </button>{' '}
                    {d.reference ? (
                      <>
                        references <code className="missing">{`{${d.reference}}`}</code>, which does not exist.
                      </>
                    ) : (
                      d.message
                    )}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="workbench">
        <aside className="changes">
          <div className="changes-tools">
            <input placeholder="Filter by token path…" value={query} onChange={(e) => setQuery(e.target.value)} />
            <div className="filters">
              {(['all', 'value', 'indirect', 'reference', 'type', 'unresolved', 'added', 'removed'] as Filter[]).map((f) =>
                f === 'all' || counts[f] ? (
                  <button key={f} className={`filter f-${f}${filter === f ? ' on' : ''}`} onClick={() => setFilter(f)}>
                    {f === 'all' ? 'All' : f === 'added' ? 'Added' : f === 'removed' ? 'Removed' : IMPACT[f as ChangeImpact].label}
                    <span>{f === 'all' ? report.changes.length : counts[f]}</span>
                  </button>
                ) : null,
              )}
            </div>
          </div>
          <ul>
            {visible.map((c) => (
              <li key={c.path}>
                <button className={`row${c.path === selected ? ' sel' : ''}${highlight.has(c.path) && c.path !== selected ? ' rel' : ''}`} onClick={() => setSelected(c.path)}>
                  <span className={`tag t-${tag(c)}`}>{tagLabel(c)}</span>
                  <span className="row-path">{c.path}</span>
                  <span className="row-vals">
                    {c.kind !== 'added' && <ValuePreview snap={c.old} compact />}
                    {c.kind === 'changed' && <span className="arrow">→</span>}
                    {c.kind !== 'removed' && <ValuePreview snap={c.new} compact />}
                  </span>
                </button>
              </li>
            ))}
            {!visible.length && <li className="empty">Nothing matches this filter.</li>}
          </ul>
        </aside>

        <Detail report={report} oldSet={oldSet} newSet={newSet} selected={selected} setSelected={setSelected} highlight={highlight} />
      </div>

      <section className="outputs-wrap" id="outputs">
        <header className="section-head">
          <span className="kicker">02 · Outputs</span>
          <h2>Take the result wherever you review changes.</h2>
          <p>The same report as Markdown for pull requests, JSON for your own tooling, CSS variables for your app, or a CLI run in CI.</p>
        </header>
        <Outputs report={report} oldSet={oldSet} newSet={newSet} files={files} />
      </section>
    </>
  );
}

function Stat({ n, label, quiet, alarm }: { n: number; label: string; quiet?: boolean; alarm?: boolean }) {
  return (
    <div className={`stat${quiet ? ' quiet' : ''}${alarm ? ' alarm' : ''}`}>
      <strong>{n}</strong>
      <span>{label}</span>
    </div>
  );
}

function Detail({ report, oldSet, newSet, selected, setSelected, highlight }: { report: DiffReport; oldSet: TokenSet; newSet: TokenSet; selected: string; setSelected: (p: string) => void; highlight: Set<string> }) {
  const [mode, setMode] = useState<'side' | 'swipe'>('side');
  const [split, setSplit] = useState(50);
  const impact = impactOf(report, selected);
  const change = impact.change;
  const byPath = useMemo(() => new Map(report.changes.map((c) => [c.path, c])), [report]);
  const oldTok = oldSet.tokens.get(selected);
  const newTok = newSet.tokens.get(selected);
  const snapOf = (t: typeof oldTok) => t && { raw: t.raw, value: t.value, type: t.type, status: t.status };
  const up = upstreamTree(newTok ? newSet : oldSet, selected);
  const down = downstreamTree([oldSet, newSet], selected);
  const oldRoles = useMemo(() => mapRoles(oldSet), [oldSet]);
  const newRoles = useMemo(() => mapRoles(newSet), [newSet]);
  const description = newTok?.description ?? oldTok?.description;

  const Node = ({ node }: { node: TreeNode }) => {
    const c = byPath.get(node.path);
    const tok = newSet.tokens.get(node.path) ?? oldSet.tokens.get(node.path);
    return (
      <li>
        <div className={`node${c ? ' changed' : ''}${node.missing ? ' missing' : ''}`}>
          {node.missing ? (
            <code className="missing">{`{${node.path}}`} missing</code>
          ) : (
            <button className="link" onClick={() => setSelected(node.path)}>
              {node.path}
            </button>
          )}
          {node.repeat && <span className="node-note">{tok?.status === 'error' ? '⟲ loop' : 'shown above'}</span>}
          {c && <span className={`tag t-${tag(c)}`}>{tagLabel(c)}</span>}
          {!node.missing && (
            <span className="node-vals">
              {c && c.kind === 'changed' ? (
                <>
                  <ValuePreview snap={c.old} compact />
                  <span className="arrow">→</span>
                  <ValuePreview snap={c.new} compact />
                </>
              ) : (
                <ValuePreview snap={snapOf(tok)} compact />
              )}
            </span>
          )}
        </div>
        {node.children.length > 0 && (
          <ul>
            {node.children.map((ch) => (
              <Node key={ch.path} node={ch} />
            ))}
          </ul>
        )}
      </li>
    );
  };

  return (
    <article className="detail">
      <div className="detail-head">
        <span className={`tag big t-${change ? tag(change) : 'none'}`}>{change ? tagLabel(change) : 'Unchanged'}</span>
        <h3>{selected}</h3>
        <p className="detail-sub">
          {change?.kind === 'changed' ? IMPACT[change.impact!].hint : change?.kind === 'added' ? 'New in this release.' : change?.kind === 'removed' ? 'Removed in this release.' : 'Identical in both releases.'}
          {(newTok?.type ?? oldTok?.type) && (
            <>
              {' '}
              Type <code>{change?.impact === 'type' ? `${oldTok?.type} → ${newTok?.type}` : (newTok?.type ?? oldTok?.type)}</code>.
            </>
          )}
          {description && <> “{description}”</>}
        </p>
        {change && change.causes.length > 0 && (
          <p className="causes">
            Caused by{' '}
            {change.causes.map((p) => (
              <button key={p} className="pill" onClick={() => setSelected(p)}>
                {p}
              </button>
            ))}
          </p>
        )}
        {change?.kind === 'removed' && change.dependents.length > 0 && (
          <p className="warnline icon-text">
            <TriangleAlert size={15} aria-hidden /> Still referenced by {change.dependents.length} token{change.dependents.length === 1 ? '' : 's'}. Removing it breaks them.</p>
        )}
      </div>

      <div className="chips">
        <Chip snap={snapOf(oldTok)} label="Old" />
        <span className="chips-arrow">→</span>
        <Chip snap={snapOf(newTok)} label="New" />
        <dl className="raw">
          <dt>Raw old</dt>
          <dd>
            <code>{oldTok ? JSON.stringify(oldTok.raw) : '—'}</code>
          </dd>
          <dt>Raw new</dt>
          <dd>
            <code>{newTok ? JSON.stringify(newTok.raw) : '—'}</code>
          </dd>
        </dl>
      </div>

      <div className="graph">
        <div className="graph-col">
          <h4>
            Built from <span className="count">{up.length}</span>
          </h4>
          {up.length ? (
            <ul className="tree">
              {up.map((n) => (
                <Node key={n.path} node={n} />
              ))}
            </ul>
          ) : (
            <p className="muted small">A literal value. It references nothing.</p>
          )}
        </div>
        <div className="graph-col">
          <h4>
            Used by <span className="count">{down.length}</span>
            {impact.affected.length > 0 && <span className="count hot">{impact.affected.length} changed</span>}
          </h4>
          {down.length ? (
            <ul className="tree">
              {down.map((n) => (
                <Node key={n.path} node={n} />
              ))}
            </ul>
          ) : (
            <p className="muted small">No token aliases this one.</p>
          )}
        </div>
      </div>

      <div className="visual">
        <div className="visual-head">
          <h4>Visual impact</h4>
          <div className="seg">
            <button className={mode === 'side' ? 'on' : ''} onClick={() => setMode('side')}>
              Side by side
            </button>
            <button className={mode === 'swipe' ? 'on' : ''} onClick={() => setMode('swipe')}>
              Swipe
            </button>
          </div>
        </div>
        <p className="muted small">Dashed outlines mark elements driven by this token or an affected alias. Hover an element to see its tokens.</p>
        {mode === 'side' ? (
          <div className="samples">
            <SampleUI roles={oldRoles} label="Before" highlight={highlight} />
            <SampleUI roles={newRoles} label="After" highlight={highlight} />
          </div>
        ) : (
          <div className="swipe">
            <SampleUI roles={oldRoles} label="Before" highlight={highlight} />
            <div className="swipe-top" style={{ clipPath: `inset(0 0 0 ${split}%)` }}>
              <SampleUI roles={newRoles} label="After" highlight={highlight} />
            </div>
            <div className="swipe-handle" style={{ left: `${split}%` }} />
            <input type="range" min={0} max={100} value={split} onChange={(e) => setSplit(Number(e.target.value))} aria-label="Swipe between before and after" />
          </div>
        )}
      </div>
    </article>
  );
}
