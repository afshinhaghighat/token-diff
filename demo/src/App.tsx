import { useEffect, useState } from 'react';
import { Hero } from './Hero';
import { Playground } from './Playground';
import { Code } from './ui';
import { Columns2, GitPullRequest, GitCompareArrows, Radar, ShieldAlert, Waypoints, Moon, Sun, type LucideIcon } from 'lucide-react';

const REPO = 'https://github.com/afshinhaghighat/token-diff';

type Theme = 'light' | 'dark';

function useTheme(): [Theme, () => void] {
  const initial = (): Theme => {
    try {
      const saved = localStorage.getItem('td-theme');
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      /* storage unavailable */
    }
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  };
  const [theme, setTheme] = useState<Theme>(initial);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('td-theme', theme);
    } catch {
      /* storage unavailable */
    }
  }, [theme]);
  return [theme, () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))];
}

const FEATURES = [
  ['Two dialects, one model', 'W3C DTCG ($value, inherited $type) and legacy Style Dictionary (value) files are detected per file and flattened into the same normalized paths.', Columns2],
  ['Every alias, resolved', 'Whole-value, embedded ("1px solid {color.border}") and composite typography or shadow references resolve through a memoized graph walk.', Waypoints],
  ['Changes with a reason', 'Each change is edited, via alias (with its root cause), re-pointed with the same value, a type change, or unresolved.', GitCompareArrows],
  ['Downstream impact', 'Pick any token to list every alias that depends on it, in both releases, with old and new values side by side.', Radar],
  ['Targeted diagnostics', 'Missing and circular references are reported once, at their origin, with the full loop path. Unrelated changes stay visible.', ShieldAlert],
  ['Built for review', 'Markdown for PRs, JSON for tooling, CSS variables for apps, and CLI exit codes that gate CI on broken aliases.', GitPullRequest],
] as const satisfies readonly (readonly [string, string, LucideIcon])[];

const CLI_SNIPPET = `# What changed between two releases?
npx token-diff tokens@1.4.json tokens@1.5.json

# Everything one base color touched
npx token-diff old.json new.json --token color.blue.600

# Markdown for a PR, and fail on broken aliases
npx token-diff old.json new.json -f markdown -o diff.md --fail-on-error`;

const API_SNIPPET = `import { diffTokens, impactOf, toMarkdown } from 'token-diff';

const report = diffTokens(oldJson, newJson);

report.summary;          // { added, removed, changed, byImpact, errors, … }
report.diagnostics;      // missing + circular references, by path

const { change, affected } = impactOf(report, 'color.blue.600');
affected.map((c) => [c.path, c.old?.value, c.new?.value]);

await postComment(toMarkdown(report));`;

const ACTION_SNIPPET = `# .github/workflows/tokens.yml
- run: git show origin/\${{ github.base_ref }}:tokens.json > /tmp/base.json
- run: npx token-diff /tmp/base.json tokens.json \\
         -f markdown -o token-diff.md --fail-on-error
- run: cat token-diff.md >> "$GITHUB_STEP_SUMMARY"`;

export function App() {
  const [theme, toggle] = useTheme();
  return (
    <>
      <nav className="nav">
        <a className="brand" href="#top">
          <span className="brand-mark" aria-hidden>
            <i />
            <i />
          </span>
          token-diff
        </a>
        <div className="nav-links">
          <a href="#playground">Playground</a>
          <a href="#outputs">Outputs</a>
          <a href="#use">Use it</a>
          <a href={`${REPO}/blob/main/docs/reference.md`}>Docs</a>
          <a href={REPO} className="gh">
            GitHub
          </a>
          <button className="theme" onClick={toggle} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}>
            {theme === 'dark' ? <Sun size={17} aria-hidden /> : <Moon size={17} aria-hidden />}
          </button>
        </div>
      </nav>

      <main id="top">
        <Hero />
        <Playground />

        <section className="features">
          <header className="section-head">
            <span className="kicker">03 · What it does</span>
            <h2>A token diff that understands aliases.</h2>
            <p>A plain JSON diff tells you a line changed. token-diff tells you which components look different, and why.</p>
          </header>
          <div className="feature-grid">
            {FEATURES.map(([title, body, Icon]) => (
              <div className="feature" key={title}>
                <span className="feature-icon">
                  <Icon size={26} strokeWidth={1.75} aria-hidden />
                </span>
                <h3>{title}</h3>
                <p>{body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="use" id="use">
          <header className="section-head">
            <span className="kicker">04 · Use it</span>
            <h2>In your terminal, your code, or your CI.</h2>
            <p>
              <code>npm install --save-dev token-diff</code> · Node 18+ · ESM and CommonJS · TypeScript types included · zero runtime dependencies.
            </p>
          </header>
          <div className="use-grid">
            <div>
              <h3>CLI</h3>
              <Code lang="sh">{CLI_SNIPPET}</Code>
            </div>
            <div>
              <h3>Typed API</h3>
              <Code lang="ts">{API_SNIPPET}</Code>
            </div>
            <div className="span-2">
              <h3>GitHub Actions</h3>
              <Code lang="yaml">{ACTION_SNIPPET}</Code>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div>
          <span className="brand">
            <span className="brand-mark" aria-hidden>
              <i />
              <i />
            </span>
            token-diff
          </span>
          <p>Compare design-token releases and see the visual impact. MIT licensed.</p>
        </div>
        <div className="footer-links">
          <a href={REPO}>GitHub</a>
          <a href={`${REPO}/blob/main/docs/reference.md`}>Reference</a>
          <a href={`${REPO}/blob/main/CHANGELOG.md`}>Changelog</a>
          <a href="https://lucide.dev">Icons by Lucide</a>
          <a href="https://afshin.dev">Made by Afshin Haghighatnia</a>
        </div>
      </footer>
    </>
  );
}
