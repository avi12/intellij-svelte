# Universal plan: any type of plugin

How the framework reaches every extension point of the IntelliJ Platform, the
way winui-svelte reaches every WinUI class: read the platform's own metadata,
generate typings from it, and bridge generically
The facts behind it (the census of 2,262 extension points, the threading
limits, what cannot cross a process) are in `docs/intellij-surface.md`
Delete both files once the work lands; the README and the code are the record

## Layers

| Layer             | What it covers                                                                                                                                                                                 | Mechanism                                                                                                                                                                          |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1 Declarative     | Everything `plugin.xml` can say with no code: the 65 pure-bean extension points (themes, colour schemes, keymaps, live templates, registry keys...), listeners, dependencies, resource bundles | A typed manifest generated from the metadata model; the build copies resources and writes the descriptor                                                                           |
| 1b Data shims     | Extension points whose class only carries data: `FileType`, `Language`, `Commenter`, brace and quote pairs, a TextMate bundle, an LSP server descriptor                                        | The build generates a small Kotlin class from manifest values into the host project                                                                                                |
| 2 Curated areas   | Per-keystroke features and UI: the 13 areas of `capabilities-plan.md`                                                                                                                          | Text and offsets, asynchronous, cached in the host                                                                                                                                 |
| 3 Bridge          | Calling any IDE API from Node                                                                                                                                                                  | Object handles, reflective `invoke` by JVM descriptor, batching, thread directives, generic listeners; typed by generated declarations                                             |
| 4 Extension shims | Implementing any extension point in TypeScript                                                                                                                                                 | `<name>.extension.ts` with `defineExtension(point, implementation)`; the build generates a Kotlin class per extension whose methods forward to Node under a per-method wait policy |

What stays out of reach of layers 3 and 4, and its substitute, is the list at
the end of `intellij-surface.md` (lexers and parsers -> TextMate or LSP;
indexers -> a declarative spec; paint callbacks -> widgets, SVG or a web view)

## The metadata model (the "winmd")

- A JVM dumper, run by Gradle against the IDE the plugin builds for, reads
  every plugin descriptor and class file of that IDE and writes one JSON model:
  extension points (name, area, dynamic, bean attributes or base type), the
  classes they reach (members with JVM descriptors, generics, nullability,
  `@ApiStatus`, Kotlin `suspend`), listener topics
- The model is cached per IDE build number; the TypeScript generator reads it
  and emits declarations; nothing about the platform is hand-written twice
- `@Internal` members are hidden by default, `@Experimental` marked,
  `@NonExtendable` refused for implementation

## Order

1. Dumper, model and typed declarative manifest (layer 1)
2. Data shims, TextMate and LSP from the manifest (layer 1b)
3. Bridge runtime: handles, invoke, batch, re-entrant dispatch, thread
   directives, generic listeners (layer 3)
4. Generated typings for the bridge from the model
5. Extension shims with the wait-policy table (layer 4)
6. Declarative-spec shims for what cannot cross (indexes, structure view)
