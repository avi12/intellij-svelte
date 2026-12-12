# Examples

Start with a showcase: a whole plugin that solves one problem, with a README of its own

| Showcase                               | Problem                                     | Shows                                                                                                           |
| -------------------------------------- | ------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| [env-keeper](env-keeper/README.md)     | `.env` drifts from `.env.example`           | custom editor, index, completion, hover, diagnostics, inline completion, project tree, settings                 |
| [script-deck](script-deck/README.md)   | Running `package.json` scripts              | tool window, list with row components, status bar, action and shortcut, run configuration, per-project settings |
| [commit-guard](commit-guard/README.md) | Bad commit messages and leftover `debugger` | commit check, VCS Log column, diagnostics with fixes, components styled with CSS                                |

The small ones each teach one thing

| Example                              | Teaches                                                                                                               |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| [hello](hello)                       | the smallest plugin: one tool window                                                                                  |
| [todo](todo)                         | tool window, settings, actions, top bar, i18n, templates, styling                                                     |
| [csv-table](csv-table)               | a custom editor                                                                                                       |
| [language-mini](language-mini)       | the editor features, one file each, incl. surround with components, symbol docs, editor previews, enriched completion |
| [language-grammar](language-grammar) | a language with its own parser                                                                                        |
| [language-data](language-data)       | a language without code                                                                                               |
| [css-completion](css-completion)     | completion, hover and diagnostics for CSS, value previews and custom cursors                                          |
| [gated-mini](gated-mini)             | `activeWhen: { dependsOn }`, a plugin that only runs in projects that depend on a package                             |
| [icon-preview](icon-preview)         | inlays, hover and completion with pictures                                                                            |
| [cosmetics](cosmetics)               | file icons, tab colours, badges, gutter icons                                                                         |
| [runner-mini](runner-mini)           | run configurations and a debugger                                                                                     |
| [vcs-mini](vcs-mini)                 | a version control                                                                                                     |
| [walkthrough-mini](walkthrough-mini) | embeds in the editor and a web view                                                                                   |
| [theme-mini](theme-mini)             | a theme                                                                                                               |
| [theme-css](theme-css)               | a theme written in CSS                                                                                                |
| [canvas-mini](canvas-mini)           | drawing on a canvas                                                                                                   |
| [gpu-mini](gpu-mini)                 | 3D with WebGPU                                                                                                        |
| [bridge-mini](bridge-mini)           | any IDE class from TypeScript                                                                                         |
| [java-mini](java-mini)               | Java and Kotlin libraries                                                                                             |
| [extensions-mini](extensions-mini)   | any extension point                                                                                                   |
| [greetings](greetings)               | an extension point of your own                                                                                        |
| [terminal-mini](terminal-mini)       | typing into a tab of the Terminal tool window                                                                         |

## Run an example from a clone

In a clone of this repository, one command installs a plugin into your own IDE and keeps it current; it builds the
framework first when `dist/` is missing or out of date, builds the dev server (needs [Rust](https://rustup.rs)), and
finds the installed IDE by itself

```sh
bun install
bun run example todo                # any folder of examples/, or the folder of your own plugin
bun run example todo --sandbox      # in a sandbox IDE, leaving your own untouched
bun run example todo --dry-run      # only print the IDE found and the commands
```

`--ide`, `--sandbox`, `--open` and `--attach` are passed to [`dev`](../docs/guide/workflow.md#dev-server); a relative folder is read from the repository root
Coding agents start at [API.md](../API.md#for-coding-agents)

The folder of each example holds a plugin: `bun run example <name>` runs it in your IDE
