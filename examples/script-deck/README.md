# Script Deck

The scripts of `package.json`, one double-click away, with their output beside your code

| You see                                              | Made by                              |
| ---------------------------------------------------- | ------------------------------------ |
| A tool window with a filter, the scripts, the output | `entrypoints/deck.toolwindow.svelte` |
| The last run in the status bar; click it to open     | `entrypoints/deck.statusbar.ts`      |
| "Run Last Script", Ctrl+Alt+Shift+R                  | `entrypoints/run-last.action.ts`     |
| Settings > Tools > Script Deck, per project          | `entrypoints/deck.settings.svelte`   |
| A "Package Script" run configuration                 | `entrypoints/script.run.ts`          |

One Svelte store in `entrypoints/shared/runner.ts` feeds the tool window and the status bar

## Run it

From the repository root; the sample folder has three scripts, one of which fails

```sh
bun run example script-deck --sandbox --open examples/script-deck/sample
```
