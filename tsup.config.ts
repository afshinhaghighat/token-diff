import { readFileSync } from 'node:fs';
import { defineConfig } from 'tsup';

const { version } = JSON.parse(readFileSync('./package.json', 'utf8')) as { version: string };

export default defineConfig([
  {
    entry: ['src/index.ts'],
    format: ['esm', 'cjs'],
    dts: true,
    sourcemap: true,
    target: 'node18',
  },
  {
    entry: ['src/cli.ts'],
    format: ['esm'],
    target: 'node18',
    define: { __VERSION__: JSON.stringify(version) },
  },
]);
