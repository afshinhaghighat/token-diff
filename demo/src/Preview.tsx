import type { CSSProperties } from 'react';
import { formatValue, type JsonValue, type TokenSnapshot } from 'token-diff';
import { css, typo, type Role, type RoleValue } from './roles';
import { TriangleAlert } from 'lucide-react';

const COLORISH = /^(#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(|oklch\(|oklab\(|lab\(|lch\(|color\()/i;

export function isColor(v: JsonValue | undefined): v is string {
  return typeof v === 'string' && COLORISH.test(v.trim());
}

/** Pantone-style chip for the detail view. */
export function Chip({ snap, label }: { snap?: TokenSnapshot; label: string }) {
  const v = snap?.value;
  const broken = snap?.status === 'error';
  const color = isColor(v) ? v : undefined;
  return (
    <div className={`chip-card${broken ? ' is-broken' : ''}${!snap ? ' is-empty' : ''}`}>
      <div className="chip-face" style={color ? { background: color } : undefined}>
        {!color && snap && !broken && <ValuePreview snap={snap} />}
        {broken && (
          <span className="icon-text">
            <TriangleAlert size={14} aria-hidden /> unresolved
          </span>
        )}
        {!snap && <span>not in this release</span>}
      </div>
      <div className="chip-label">
        <span>{label}</span>
        <code>{snap ? formatValue(broken ? snap.raw : v) : '—'}</code>
      </div>
    </div>
  );
}

/** Small type-aware rendering of one resolved value. */
export function ValuePreview({ snap, compact }: { snap?: TokenSnapshot; compact?: boolean }) {
  if (!snap) return <span className="muted">—</span>;
  if (snap.status === 'error') return <span className="broken">unresolved</span>;
  const v = snap.value;
  const type = snap.type;
  if (isColor(v) || type === 'color') {
    return (
      <span className="vp">
        <span className="swatch" style={{ background: String(v) }} />
        <code>{formatValue(v)}</code>
      </span>
    );
  }
  if (typeof v === 'string' && /\bsolid\b|\bdashed\b/.test(v)) {
    return (
      <span className="vp">
        <span className="swatch" style={{ border: v, background: 'transparent' }} />
        <code>{v}</code>
      </span>
    );
  }
  if (type === 'typography' && v && typeof v === 'object') {
    const t = typo({ value: v, broken: false }, { size: '16px', weight: 400 });
    if (compact) {
      return (
        <span className="vp">
          <span style={{ fontFamily: t.fontFamily, fontWeight: t.fontWeight, fontSize: 15 }}>Aa</span>
          <code>
            {t.fontSize} / {String(t.fontWeight)}
          </code>
        </span>
      );
    }
    return (
      <span className="vp col">
        <span style={{ ...t, lineHeight: 1.1 }}>Aa Quick fox</span>
        <code className="small">{formatValue(v)}</code>
      </span>
    );
  }
  if (typeof v === 'string' && /^-?\d*\.?\d+(px|rem|em)$/.test(v)) {
    return (
      <span className="vp">
        <span className="bar" style={{ width: `min(${v}, 120px)` }} />
        <code>{v}</code>
      </span>
    );
  }
  return <code>{formatValue(v)}</code>;
}

type Roles = Record<Role, RoleValue>;

/** A small product UI drawn from one release's semantic tokens. */
export function SampleUI({ roles, label, highlight }: { roles: Roles; label: string; highlight: Set<string> }) {
  const hl = (...rs: Role[]) => (rs.some((r) => roles[r].path && highlight.has(roles[r].path!)) ? ' hl' : '');
  const radius = css(roles.radius, '8px');
  const text = css(roles.text, '#111827');
  const muted = css(roles.textMuted, '#6b7280');
  const border = css(roles.border, '#e5e7eb');
  const secondaryBorder = css(roles.secondaryBorder, border);
  const btn: CSSProperties = { borderRadius: radius };
  const tip = (...rs: Role[]) => rs.map((r) => `${r}: ${roles[r].path ?? '(no token, default)'}`).join('\n');

  return (
    <figure className="sample" style={{ background: css(roles.surface, '#ffffff'), color: text }}>
      <figcaption>{label}</figcaption>
      <h3 className={`sample-h${hl('heading', 'text')}`} style={{ ...typo(roles.heading, { size: '28px', weight: 700 }), margin: 0 }} title={tip('heading', 'text')}>
        Release notes
      </h3>
      <p className={`sample-p${hl('body', 'textMuted')}`} style={{ ...typo(roles.body, { size: '16px', weight: 400 }), color: muted, margin: '6px 0 14px' }} title={tip('body', 'textMuted')}>
        Body copy rendered with the body type style and muted text color.
      </p>
      <div className="s-row">
        <button className={`sbtn${hl('primaryBg', 'primaryText', 'radius')}`} style={{ ...btn, background: css(roles.primaryBg, '#2563eb'), color: css(roles.primaryText, '#fff') }} title={tip('primaryBg', 'primaryText', 'radius')}>
          Primary
        </button>
        <button
          className={`sbtn${hl('secondaryBg', 'secondaryText', 'secondaryBorder', 'radius')}`}
          style={{ ...btn, background: css(roles.secondaryBg, '#f9fafb'), color: css(roles.secondaryText, '#2563eb'), border: secondaryBorder.includes(' ') ? secondaryBorder : `1px solid ${secondaryBorder}` }}
          title={tip('secondaryBg', 'secondaryText', 'secondaryBorder', 'radius')}
        >
          Secondary
        </button>
        <button className={`sbtn${hl('dangerBg', 'radius')}`} style={{ ...btn, background: css(roles.dangerBg, '#dc2626'), color: '#fff' }} title={tip('dangerBg', 'radius')}>
          Delete
        </button>
      </div>
      <div className="s-row surfaces">
        {(['surface', 'surfaceRaised', 'surfaceSunken'] as const).map((r) => (
          <div key={r} className={`surf${hl(r, 'border')}`} style={{ background: css(roles[r], '#fff'), borderColor: border, borderRadius: radius }} title={tip(r, 'border')}>
            {r === 'surface' ? 'Default' : r === 'surfaceRaised' ? 'Raised' : 'Sunken'}
          </div>
        ))}
        <div className={`surf${hl('successBg')}`} style={{ borderRadius: radius, borderColor: border }} title={tip('successBg')}>
          <span className="dot" style={{ background: roles.successBg.broken ? 'transparent' : css(roles.successBg, '#16a34a') }} />
          {roles.successBg.broken ? <span className="broken">Success</span> : 'Success'}
        </div>
      </div>
    </figure>
  );
}
