import { useEffect, useState } from 'react';
import { Hero } from './Hero';
import { Playground } from './Playground';
import { Code } from './ui';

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
  ['Two dialects, one model', 'W3C DTCG ($value, inherited $type) and legacy Style Dictionary (value) files are detected per file and flattened into the same normalized paths.', 'formats'],
  ['Every alias, resolved', 'Whole-value, embedded ("1px solid {color.border}") and composite typography or shadow references resolve through a memoized graph walk.', 'graph'],
  ['Changes with a reason', 'Each change is edited, via alias (with its root cause), re-pointed with the same value, a type change, or unresolved.', 'reason'],
  ['Downstream impact', 'Pick any token to list every alias that depends on it, in both releases, with old and new values side by side.', 'impact'],
  ['Targeted diagnostics', 'Missing and circular references are reported once, at their origin, with the full loop path. Unrelated changes stay visible.', 'diag'],
  ['Built for review', 'Markdown for PRs, JSON for tooling, CSS variables for apps, and CLI exit codes that gate CI on broken aliases.', 'ship'],
] as const;

function Icon({ name }: { name: string }) {
  const common = { width: 28, height: 28, viewBox: '0 0 28 28', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  switch (name) {
    case 'formats':
      return (
        <svg {...common}>
          <rect x="3" y="5" width="10" height="18" rx="2" />
          <rect x="15" y="5" width="10" height="18" rx="2" />
          <path d="M6 10h4M6 14h4M18 10h4M18 14h4" />
        </svg>
      );
    case 'graph':
      return (
        <svg {...common}>
          <circle cx="6" cy="14" r="3" />
          <circle cx="22" cy="6" r="3" />
          <circle cx="22" cy="22" r="3" />
          <path d="M9 13l10-6M9 15l10 6" />
        </svg>
      );
    case 'reason':
      return (
        <svg {...common}>
          <rect x="3" y="8" width="9" height="12" rx="2" />
          <rect x="16" y="8" width="9" height="12" rx="2" />
          <path d="M12 14h4M14 12l2 2-2 2" />
        </svg>
      );
    case 'impact':
      return (
        <svg {...common}>
          <circle cx="14" cy="14" r="3" />
          <circle cx="14" cy="14" r="7" opacity=".6" />
          <circle cx="14" cy="14" r="11" opacity=".3" />
        </svg>
      );
    case 'diag':
      return (
        <svg {...common}>
          <path d="M8 9a6 6 0 1 1 0 10" />
          <path d="M8 5v4h4" />
          <path d="M14 12v4M14 19v.01" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <path d="M5 21l4-1 12-12-3-3L6 17l-1 4z" />
          <path d="M15 6l3 3" />
        </svg>
      );
  }
}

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
            {theme === 'dark' ? '☀' : '☾'}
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
            {FEATURES.map(([title, body, icon]) => (
              <div className="feature" key={title}>
                <span className="feature-icon">
                  <Icon name={icon} />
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
          <a href="https://afshin.dev">Made by Afshin Haghighatnia</a>
        </div>
      </footer>
    </>
  );
}
