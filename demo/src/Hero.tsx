import { CopyButton } from './ui';

const ALIASES = [
  ['semantic.color.brand.primary', 0],
  ['button.primary.background', 1],
  ['button.secondary.text', 2],
  ['button.secondary.border', 3],
] as const;

export function Hero() {
  return (
    <section className="hero">
      <div className="hero-copy">
        <span className="eyebrow">Design tokens · alias graph · release review</span>
        <h1>
          See what your token release <em>actually</em> changes.
        </h1>
        <p className="lede">
          token-diff compares two design-token files, follows every alias, and shows which semantic tokens changed, why they changed and how
          they look. Missing and circular references are pinned to their path without hiding anything else.
        </p>
        <div className="hero-cta">
          <a className="btn btn-ink" href="#playground">
            Open the playground
          </a>
          <span className="install">
            <code>npm i -D token-diff</code>
            <CopyButton text="npm i -D token-diff" label="Copy" />
          </span>
        </div>
        <ul className="hero-facts">
          <li>DTCG &amp; Style Dictionary</li>
          <li>CLI · typed API · Markdown</li>
          <li>Zero dependencies</li>
        </ul>
      </div>

      <div className="hero-art" aria-hidden>
        <div className="proof">
          <div className="proof-head">
            <span>Proof · color.blue.600</span>
            <span>v1 → v2</span>
          </div>
          <div className="proof-base">
            <div className="pchip">
              <div className="pchip-face" style={{ background: '#2563eb' }} />
              <div className="pchip-meta">
                <b>v1</b>
                <code>#2563eb</code>
              </div>
            </div>
            <span className="proof-arrow">→</span>
            <div className="pchip">
              <div className="pchip-face" style={{ background: '#4f46e5' }} />
              <div className="pchip-meta">
                <b>v2</b>
                <code>#4f46e5</code>
              </div>
            </div>
          </div>
          <div className="proof-fan">
            {ALIASES.map(([name, i]) => (
              <div className="fan-row" key={name} style={{ animationDelay: `${i * 0.35}s` }}>
                <span className="fan-line" />
                <span className="fan-swatch" style={{ animationDelay: `${i * 0.35}s` }} />
                <code>{name}</code>
                <span className="fan-tag">via alias</span>
              </div>
            ))}
            <div className="fan-row fan-broken">
              <span className="fan-line" />
              <span className="fan-swatch none" />
              <code>surface.overlay ⟲ surface.scrim</code>
              <span className="fan-tag">circular</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
