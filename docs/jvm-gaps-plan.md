# JVM gaps plan

What a Kotlin plugin can do and this framework cannot yet, and how each gap closes. Delete this file once the work
lands; the README, the code and `intellij-coverage.md` are the record.

## Features

Every row is an entrypoint kind or an extension of one, built as `capabilities-plan.md` "Rules that hold for every
capability" says. "Live" is how an edit applies under `dev`.

| Id  | Gap                     | Author writes                                                                                           | Host (Kotlin)                                                                                                                       | Live                                                                                                     |
| --- | ----------------------- | ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| A   | Custom editor tab       | `<name>.editor.svelte`: `defineEditor({ title, filePatterns, placement })`; props carry the document    | one generic `FileEditorProvider` + `FileEditor` holding a surface, as settings pages and tool windows do                            | Svelte/CSS hot swap in the open tab, state kept; a new or edited definition registers the provider again |
| B   | Inline ghost text       | `<name>.inline-completion.ts`: `defineInlineCompletion({ filePatterns, run(request, signal) })`         | `InlineCompletionProvider` with a suspend request to Node; cancelled on the next keystroke; stale versions dropped                  | provider code swaps in Node; patterns and registration through the dev contributions                     |
| C   | Other plugins' points   | `defineExtension("JavaScript.…", …)` plus an inferred `depends`                                         | the generator accepts points of any bundled plugin, compiled against it, behind an optional descriptor per dependency               | as other extension shims; a new dependency updates the classpath and descriptor without a restart        |
| D   | Own indexes             | `<name>.index.ts`: `defineIndex({ filePatterns, entries: [{ pattern }] })`, `queryIndex(name, key)`     | one generic `FileBasedIndexExtension` per definition running the declared patterns on indexing threads, no Node there               | version = hash of the definition, so an edit re-indexes that index only                                  |
| E   | Project view, injection | `<name>.tree.ts`: `defineTreeDecorator`; `<name>.injection.ts`: `defineInjection({ into, language })`   | `ProjectViewNodeDecorator`/`TreeStructureProvider` over a cache Node fills; `MultiHostInjector` over declared patterns              | caches invalidate and the tree and highlighting refresh                                                  |
| F   | Keystroke and paint     | `<name>.typing.ts`: `defineTypingRules`; `<name>.icons.ts`: `defineIconProvider`; completion `priority` | rules run in the JVM (no wait on typing), optional async `onTyped` in Node; `IconProvider` over a cache; `PrioritizedLookupElement` | rules and caches are data, read again on change                                                          |
| G   | API for other plugins   | `<name>.point.ts`: `defineExtensionPoint({ name, methods })`, `point.extensions()`                      | generated interface, declared in `plugin.xml` with `dynamic="true"`; calls to implementations go through the bridge                 | a new or reshaped point registers live through `dev/internal` under a new class name                     |
| H   | New VCS                 | `<name>.vcs.ts`: `defineVcs({ name, changes, contentBefore, commit, update })`                          | generic `AbstractVcs`, `ChangeProvider`, `DiffProvider`, `CheckinEnvironment` calling Node off the UI thread                        | provider code swaps in Node; the vcs registers and unregisters as a dynamic extension                    |
| I   | Split mode              | `splitMode: true`; no author code                                                                       | content modules (frontend, backend, shared), UI host on the frontend, Node on the backend, `@Rpc` between                           | designed after A to H; needs a research spike, since content modules are experimental                    |
| J   | Known swap failures     | nothing                                                                                                 | the open cases of `HANDOFF-hot-swap.md`                                                                                             | each case gets a test                                                                                    |

## Waves

Agents share one checkout (no worktrees). A wave starts when the one before passed every gate.

1. A, B, C, D, J
2. E, F, G (they reuse the surface of A, the dependency work of C and the cache of D)
3. H, then I

## Limits stated up front

- Stub indexes stay out: the platform keeps a stub serializer registry it cannot take back. D covers lookup by key
- The JVM without enhanced class redefinition (which has crashed the IDE) cannot add a field to a living object
- A feature is "verified live" only once it ran in a sandbox IDE; unit and verifier results are reported as such

## Rules for every agent

- Token efficiency: grep and targeted line ranges, no re-reading edited files, filter long output, batch independent
  calls, one scripted pass for mechanical moves, affected tests while iterating, no narration, report only facts
- Shared checkout: edit only your feature's files and your own lines in aggregators, with targeted `Edit`s (re-read and
  retry when a file moved under you). Never `git` (no add, commit, stash, checkout, reset), never format or fix the
  whole repository, never delete what you did not create, leave `HANDOFF-hot-swap.md` and
  `examples/cosmetics/fileTemplates/` alone
- Do not run `bun run build`, `bun run lint:fix`, `gen:api` or `gen:manifest`: the coordinator runs them between waves.
  Gradle and cargo may be run; an error in a file you do not own is another agent's unfinished work
- Never launch an IDE, never close or kill a process you did not start
- `PROTOCOL_VERSION` is already 31 for this work: do not bump it
- House rules: both `CLAUDE.md` files. DRY and SoC (extend what exists), early returns, tree shaking (no work at import
  time), files under about 150 lines of Kotlin and 400 elsewhere, JSDoc with a 3-line example on exports, zod on
  loose data, no suppressions
- Performance: never block the UI thread or typing on Node; cache per document version; cancel superseded work; no
  copies in hot paths
- Hot swap: every kind of edit of your feature (Svelte, CSS, TS, definition options, config, added, renamed and removed
  files, Kotlin host code) applies live, each path covered by a test. A path the platform makes impossible is reported
  with the reason, never papered over
- Done means: pure logic unit tested on both sides, an example under `examples/`, README and `intellij-coverage.md`
  rows, verified against the API in the IDE's jars (public API only outside `dev/internal`)
