# Changelog

All notable changes to this project are documented in this file. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project follows
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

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

[Unreleased]: https://github.com/avi12/intellij-svelte/compare/v0.0.1...HEAD
[0.0.1]: https://github.com/avi12/intellij-svelte/releases/tag/v0.0.1
