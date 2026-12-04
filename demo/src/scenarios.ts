import rebrandOld from '../../examples/tokens-v1.json?raw';
import rebrandNew from '../../examples/tokens-v2.json?raw';
import brokenOld from '../../examples/broken-v1.json?raw';
import brokenNew from '../../examples/broken-v2.json?raw';
import refactorOld from '../../examples/refactor-v1.json?raw';
import refactorNew from '../../examples/refactor-v2.json?raw';
import legacyOld from '../../examples/legacy-v1.json?raw';
import legacyNew from '../../examples/legacy-v2.json?raw';

export interface Scenario {
  id: string;
  title: string;
  blurb: string;
  focus: string;
  files: [string, string];
  old: string;
  new: string;
}

export const SCENARIOS: Scenario[] = [
  {
    id: 'rebrand',
    title: 'Rebrand',
    blurb: 'One base blue moves to indigo. Follow it into buttons, borders and links, plus a removed green that is still referenced.',
    focus: 'color.blue.600',
    files: ['tokens-v1.json', 'tokens-v2.json'],
    old: rebrandOld,
    new: rebrandNew,
  },
  {
    id: 'broken',
    title: 'Broken aliases',
    blurb: 'A self-reference, a three-token loop and a typo. Each is pinned to its path while the real color changes stay visible.',
    focus: 'color.red.600',
    files: ['broken-v1.json', 'broken-v2.json'],
    old: brokenOld,
    new: brokenNew,
  },
  {
    id: 'refactor',
    title: 'Safe refactor',
    blurb: 'A new alias layer re-points semantic tokens without changing a pixel. token-diff tells refactors apart from visual changes.',
    focus: 'semantic.color.brand.primary',
    files: ['refactor-v1.json', 'refactor-v2.json'],
    old: refactorOld,
    new: refactorNew,
  },
  {
    id: 'legacy',
    title: 'Style Dictionary',
    blurb: 'Legacy "value" files with {color.base.orange.value} references are detected automatically. Pills get very round.',
    focus: 'color.base.orange',
    files: ['legacy-v1.json', 'legacy-v2.json'],
    old: legacyOld,
    new: legacyNew,
  },
];
