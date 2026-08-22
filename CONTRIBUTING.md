# Contributing

Thanks for taking the time to help. This is a small, single-package library, so
the process is short.

## Getting started

The repo uses [pnpm](https://pnpm.io). Node 24 is what CI runs and what
`@changesets/cli` requires locally; the published package itself supports Node
20.19 and newer.

```sh
pnpm install
```

Everything CI does, in one pass:

```sh
pnpm typecheck && pnpm lint && pnpm test:jest && pnpm build && pnpm smoke
```

| Command                              | What it does                                                                          |
| ------------------------------------ | ------------------------------------------------------------------------------------- |
| `pnpm typecheck`                     | Compiles `src` twice — once with the editor's config, once with `tsconfig.build.json` |
| `pnpm lint` / `pnpm lint:fix`        | oxlint over `src` and `test`                                                          |
| `pnpm format` / `pnpm format:check`  | oxfmt over the tree                                                                   |
| `pnpm test:jest`                     | Jest, `test/*.test.ts`                                                                |
| `pnpm build`                         | Rollup — ESM, CommonJS and the `.d.ts` bundles into `lib/`                            |
| `pnpm smoke`                         | Runs the built package through its `exports` map on Node                              |
| `pnpm smoke:bun` / `pnpm smoke:deno` | The same smoke test on Bun, and its ESM half on Deno                                  |

`pnpm test` is `test:jest` plus `lint`. The smoke tests need `pnpm build` to
have run first — they import from `lib/`, not `src/`.

## The one constraint that is easy to break

The package is universal: it runs on Node, Bun, Deno, browsers and edge
runtimes, and that is checked rather than claimed. Two mechanisms enforce it,
and both are worth knowing before you write code:

- **`tsconfig.build.json` compiles `src` with no `@types/node` and no DOM lib.**
  Reaching for `process`, `Buffer`, `window` or `crypto` fails `pnpm typecheck`
  instead of failing at a user's runtime. The root `tsconfig.json` keeps those
  ambient types, because the tests and the editor need them — so a host API can
  look fine in your editor and still break the build.
- **CI runs the smoke test on Node, Bun and Deno** against the same build —
  both entry points on Node and Bun, the ESM one on Deno.

Adding a runtime dependency, or anything outside the language itself, is a
change to what this package is. Open an issue first.

## Behaviour is pinned to the Go package

This is a port of [sony/sonyflake](https://github.com/sony/sonyflake) v2.2.0.
Where the two can agree they should: bit layout, validation bounds, error
messages. The deliberate divergences are listed under _Differences from the Go
implementation_ in the [README](README.md) — if you find yourself adding a
third one, say why in the PR.

## Tests

`test/sonyflake.test.ts` is the whole suite. A bug fix should come with a test
that fails before it, and anything touching the sequence, the clock or the bit
layout needs one — those are the parts where an off-by-one produces duplicate
ids rather than an exception.

## Changesets

User-facing changes need a changeset. Merging to `main` lets
[changesets](https://github.com/changesets/changesets) open a version PR that
bumps `package.json` and writes `CHANGELOG.md`; merging that PR does **not**
publish. npm publishing happens only when a GitHub Release is published, and
its tag must match the version in `package.json` (`v2.1.0` for `2.1.0`).

```sh
pnpm changeset
```

Pick `patch`, `minor` or `major`, then write the entry for someone upgrading —
what changed, and what they have to do about it. Purely internal work (CI,
tooling, refactors with no visible effect) does not need one.

## Pull requests

- One concern per PR.
- Run the full command above before pushing; CI runs exactly the same steps.
- Say what you did not do — a case you left unhandled, a runtime you could not
  test on.

Commit messages are not linted, so anything readable is fine.

## Reporting a bug

Open an [issue](https://github.com/thedv91/sonyflake/issues) with the
`Sonyflake` options you constructed, the runtime and its version, and the ids
involved if the problem is about their contents. A duplicate or non-monotonic
id is the most serious kind of bug this library can have — please include how
fast you were generating them.
