# Commit Guard

Stops the two commits a team regrets: a message nobody can search, and a `debugger` that reaches `main`

| You see                                                  | Made by                                |
| -------------------------------------------------------- | -------------------------------------- |
| The Commit button waiting, with the reason               | `entrypoints/guard.checkin.ts`         |
| A "Type" column in the Git Log                           | `entrypoints/type.column.ts`           |
| `debugger` and `.only` underlined, with Alt+Enter to fix | `entrypoints/leftovers.diagnostics.ts` |
| A tool window that composes a message                    | `entrypoints/guard.toolwindow.svelte`  |
| Settings > Tools > Commit Guard, per project             | `entrypoints/guard.settings.svelte`    |

The rules are plain functions in `entrypoints/shared/rules.ts`, tested in `rules.test.ts`

## Run it

From the repository root

```sh
bun run example commit-guard --sandbox --open examples/commit-guard/sample
```

The commit check and the Log column need a Git repository: open one of your own, or copy `sample` out and `git init` it
