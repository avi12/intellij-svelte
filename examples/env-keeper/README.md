# Env Keeper

A teammate adds a variable to `.env.example`, and your `.env` silently lacks it. This plugin says so, where you work

| You see                                              | Made by                                  |
| ---------------------------------------------------- | ---------------------------------------- |
| A "2 missing" badge on `.env` in the project view    | `entrypoints/env.tree.ts`                |
| A warning in `.env`, with Alt+Enter to add the lines | `entrypoints/env.diagnostics.ts`         |
| The example's value in grey after `PORT=`            | `entrypoints/env.inline-completion.ts`   |
| A "Variables" tab beside the text, values hidden     | `entrypoints/variables.editor.svelte`    |
| Completion on `process.env.` in code                 | `entrypoints/env.completion.ts`          |
| Hover on `process.env.NAME`                          | `entrypoints/env.hover.ts`               |
| Every documented name, found without opening a file  | `entrypoints/env-keys.index.ts`          |
| Settings > Tools > Env Keeper                        | `entrypoints/env-keeper.settings.svelte` |

The parsing is plain functions in `entrypoints/shared/dotenv.ts`, tested in `dotenv.test.ts`

## Run it

From the repository root. A sandbox IDE opens the sample, whose `.env` is behind its example

```sh
bun run example env-keeper --sandbox --open examples/env-keeper/sample
```
