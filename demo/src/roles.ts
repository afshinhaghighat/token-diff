import type { JsonValue, TokenSet } from 'token-diff';

/**
 * The sample UI is drawn from "roles". Each role is matched to the first token whose
 * path ends with one of its candidate suffixes, so most token naming schemes work
 * without configuration.
 */
export const ROLES = {
  primaryBg: ['button.primary.background', 'button.primary.bg', 'color.brand.primary', 'brand.primary', 'color.primary', 'primary'],
  primaryText: ['button.primary.text', 'button.primary.color', 'text.onBrand', 'text.on-primary', 'on-primary', 'onPrimary'],
  secondaryBg: ['button.secondary.background', 'button.secondary.bg', 'surface.raised'],
  secondaryText: ['button.secondary.text', 'button.secondary.color', 'color.brand.primary', 'brand.primary'],
  secondaryBorder: ['button.secondary.border', 'border.default', 'color.border'],
  dangerBg: ['button.danger.background', 'feedback.danger', 'color.danger', 'danger', 'error'],
  successBg: ['feedback.success', 'color.success', 'success'],
  radius: ['button.primary.radius', 'radius.md', 'border-radius.md', 'radius.medium', 'radius'],
  surface: ['surface.default', 'background.default', 'color.background', 'background'],
  surfaceRaised: ['surface.raised', 'background.raised', 'surface.secondary'],
  surfaceSunken: ['surface.sunken', 'background.sunken', 'surface.tertiary'],
  border: ['border.default', 'color.border', 'border'],
  text: ['text.default', 'text.primary', 'color.text', 'foreground'],
  textMuted: ['text.muted', 'text.secondary', 'text.subtle'],
  overlay: ['surface.overlay', 'overlay'],
  heading: ['typography.heading', 'typography.h1', 'font.heading', 'heading'],
  body: ['typography.body', 'font.body', 'body'],
} as const;

export type Role = keyof typeof ROLES;

export interface RoleValue {
  path?: string;
  value?: JsonValue;
  broken: boolean;
}

export function mapRoles(set: TokenSet | undefined): Record<Role, RoleValue> {
  const paths = set ? [...set.tokens.keys()] : [];
  const out = {} as Record<Role, RoleValue>;
  for (const role of Object.keys(ROLES) as Role[]) {
    let path: string | undefined;
    for (const cand of ROLES[role]) {
      path = paths.find((p) => p === cand || p.endsWith(`.${cand}`));
      if (path) break;
    }
    const token = path ? set!.tokens.get(path) : undefined;
    out[role] = { path, value: token?.value, broken: token?.status === 'error' };
  }
  return out;
}

export function css(v: RoleValue | undefined, fallback: string): string {
  return typeof v?.value === 'string' || typeof v?.value === 'number' ? String(v.value) : fallback;
}

export function typo(v: RoleValue | undefined, fallback: { size: string; weight: number }) {
  const t = v?.value && typeof v.value === 'object' && !Array.isArray(v.value) ? (v.value as Record<string, JsonValue>) : {};
  const px = (x: JsonValue | undefined) => (typeof x === 'number' ? `${x}px` : typeof x === 'string' ? x : undefined);
  return {
    fontFamily: typeof t.fontFamily === 'string' ? t.fontFamily : Array.isArray(t.fontFamily) ? t.fontFamily.join(', ') : undefined,
    fontSize: px(t.fontSize) ?? fallback.size,
    fontWeight: (t.fontWeight as number | string | undefined) ?? fallback.weight,
    lineHeight: (t.lineHeight as number | string | undefined) ?? undefined,
    letterSpacing: px(t.letterSpacing),
  };
}
