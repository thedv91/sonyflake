import typescript from '@rollup/plugin-typescript';
import { defineConfig } from 'rollup';
import dts from 'rollup-plugin-dts';

export default defineConfig([
  {
    input: 'src/index.ts',
    // Both consumers need their own declaration file: `.d.ts` is resolved for
    // the `import` condition, `.d.cts` for `require`. Emitting only `.d.ts`
    // leaves CJS consumers untyped under node16/bundler resolution.
    output: [
      { file: 'lib/index.d.ts', format: 'es' },
      { file: 'lib/index.d.cts', format: 'es' },
    ],
    plugins: [dts({ tsconfig: 'tsconfig.build.json' })],
  },
  {
    input: 'src/index.ts',
    output: [
      {
        // `.cjs` extension is mandatory: package.json declares `type: module`,
        // so a `.js` file is parsed as ESM by Node regardless of its content.
        file: 'lib/index.cjs',
        format: 'cjs',
        exports: 'named',
      },
      {
        file: 'lib/index.js',
        format: 'esm',
      },
    ],
    onwarn(warning, warn) {
      if (
        warning.code &&
        ['MIXED_EXPORTS', 'PREFER_NAMED_EXPORTS'].includes(warning.code)
      )
        return;
      warn(warning);
    },
    plugins: [
      typescript({
        // tsconfig.json covers `test/**` and pulls in the node and jest types
        // for the editor, oxlint and ts-jest; the bundle is built against
        // tsconfig.build.json, which has neither and so keeps host-specific
        // APIs out of what ships.
        tsconfig: 'tsconfig.build.json',
        incremental: true,
        outputToFilesystem: false,
      }),
    ],
  },
]);
