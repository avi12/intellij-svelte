# Changelog

All notable changes to this project are documented in this file. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project follows
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- One build runs in the IDEs of today and in windows with several projects or projects without an index, as JetBrains
  Focus will have. `hasCapability("index" | "browser" | "terminal")` and `onCapabilityChanged` say what a project has now,
  and a call that lacks it rejects with `CapabilityUnavailableError`
  ([docs](docs/capabilities-and-projects.md))
- `queryIndex`, `allIndexKeys` and `resolveReferences` take `{ timeoutMs, signal }`, and an aborted call ends in the IDE
  too
- `defineExtension` takes `needs: ["index"]`, for an extension with nothing to say without one
- `runForPluginLifetime` hands its task a `signal` that aborts when the plugin stops, so a start still under way then can
  end instead of coming up beside the one of the next run

### Changed

- **Breaking:** `resolveReferences` rejects when the project has no index or the search runs out of time; it answered an
  empty list. It waits for the index up to a minute (was 5 seconds) unless `timeoutMs` says otherwise
- **Breaking:** a web view's `onunavailable` gets `missing` (`"browser"` or null) instead of `reason`, and
  `WebViewUnavailableReason` is gone
- **Breaking:** `offscreen.createDocument` and `documentPictureInPicture.requestWindow` reject with
  `CapabilityUnavailableError` in an IDE without a browser; it was a `NotSupportedError`
- Completion, hover, diagnostics, intentions, run configurations and the other features that need no index work while the
  IDE indexes. A class `defineExtension` writes is called then too, unless it says `needs: ["index"]`
- With several projects open, a settings page, a link or an error report goes to the project it is about, or else to the
  one last worked in, never to the first of the list. A settings page and a link ask when nothing tells them apart

### Fixed

- Two editors asked at once no longer swap their quick fixes, and two Settings windows no longer switch each other's
  Apply button
- An extension's cached answer and a log column's commits stay in their own project
- A cancelled build-system sync shows as cancelled
- A `TextField` or `PasswordField` takes the `width` of its style; its count of columns won over it
- In a `Tree`, a click counts on the whole row its highlight covers, not on its text alone, and activates the row that was
  clicked even when the app selects another one meanwhile. A double click below the last row no longer activates the
  selected node
- A `change` listener of `matchMedia(...)` goes on hearing the theme change when nothing else keeps the list; a garbage
  collection silenced it. A device that is listened to with `once` is no longer asked for changes after the event
- In `dev`, code a swap left running still reaches a method of the host that now returns something else; the app's calls
  failed with a `NoSuchMethodError`
- `dev` in your own IDE: the plugin's app comes back by itself after a host swap it did not survive, such as one that
  changes the protocol version, instead of staying on its failure until the IDE starts again; open places are redrawn
  after a swap; and the app's console and problems reach `dev`, which read them from the wrong folder
- `dev` keeps the value a living object holds when an edit changes only the first value of its field; the edit reset it
- `dev` no longer keeps something in memory for each object the plugin ever made
- `intellij-svelte status` says whether the plugin's app runs in each open project, and why not
- `dev` no longer warns that the IDE restarted when only `dev` itself did, nor reports a swap that changed nothing
- `dev` no longer makes the IDE report startup activities of other plugins as errors when it replaces one of the host's

## [0.0.3]

### Added

- `build`, `zip`, `sign` and `submit` work with no IDE installed (a CI runner): when no IDE is given with `--ide` or
  `INTELLIJ_SVELTE_IDE_HOME` and none is installed, the pinned WebStorm is downloaded into `~/.intellij-svelte/ides`
  (`INTELLIJ_SVELTE_IDE_CACHE` moves it), its SHA-256 checked against the one JetBrains publishes. Set
  `INTELLIJ_SVELTE_IDE_DISCOVERY=off` to skip the installed IDEs. macOS has no fetch: its IDE only ships as a disk image

### Changed

- The CLI's options are declared once: `parseArgs` and `--help` read the same table
- Off Windows the Gradle wrapper runs through `sh`; a missing JDK toolchain is fetched through Foojay, and the shell's
  own Javas (`JAVA_HOME`, `JAVA_HOME_21_X64`) are handed to Gradle

### Security

- The `vite` peer range is `^8.4.2` (was `8.x`), so no version open to CVE-2026-140097 (remote code execution through the `__vite-browser-external` virtual module, fixed in 8.3.7) satisfies it

## [0.0.2]

### Changed

- One `intellij-svelte` package on npm, instead of six `intellij-svelte-<platform>` packages: the dev servers and the
  toolchain addon of the machine's platform are downloaded from the GitHub release on their first need, with their
  checksums verified, and no install script runs. `INTELLIJ_SVELTE_BINARY_MIRROR` and `INTELLIJ_SVELTE_BINARIES_DIR`
  point the download elsewhere

### Added

- `intellij-svelte fetch` downloads them now, for a CI cache or before going offline

## [0.0.1]

Initial release.

### Added

- Write IntelliJ Platform plugins in Svelte 5 and TypeScript, shown as native Swing components, with no Kotlin to write
- Components, entrypoints (tool windows, actions, settings pages, editor features, run configurations, themes) and
  extension points, all typed so a wrong prop or attribute fails the type check
- A `dev` command that applies every edit to a running sandbox IDE, without reloading the plugin or restarting the IDE
- Web-shaped APIs (CSS, `fetch`, `localStorage`, canvas, `chrome.i18n`-style localization) for IDE features
- `intellij-svelte init`, `dev`, `zip` and `problems` commands, plus an agent-readable `API.md`
- Showcase and small example plugins under `examples/`

[Unreleased]: https://github.com/avi12/intellij-svelte/compare/v0.0.3...HEAD
[0.0.3]: https://github.com/avi12/intellij-svelte/compare/v0.0.2...v0.0.3
[0.0.2]: https://github.com/avi12/intellij-svelte/compare/v0.0.1...v0.0.2
[0.0.1]: https://github.com/avi12/intellij-svelte/releases/tag/v0.0.1
