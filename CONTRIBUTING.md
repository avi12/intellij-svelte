# Contributing to intellij-svelte

Thanks for helping. This file is the short path from a fresh clone to a pull request.

## Set up

- Node 24 or newer, [Bun](https://bun.sh), a stable Rust toolchain (`cargo`) and an IDE of build 262 or newer (WebStorm or IntelliJ IDEA)
- `bun install`, then `bun run build` (it builds the native addons with cargo the first time)
- The build vendors one sibling package, `pade-ide-bridge`, from [avi12/pade](https://github.com/avi12/pade): clone it next to this repository (`../pade`), as `package.json` expects

## Change something

- Every change that touches an export needs `bun run build && bun run gen:api`, so `API.md` stays what the package gives
- Gates before a pull request: `bun run check`, `bun run lint`, `bun run test`, `bunx fallow dead-code --root .`, and `bun run verify:examples --changed`. `CLAUDE.md` lists the rest, including the Kotlin host's Gradle gates
- Fix the code to pass a lint rule; a rule that is wrong is fixed in [lint-config](https://github.com/avi12/lint-config), never switched off at the line
- One logical change per commit, with a message saying what and why
- Wire strings are generated (`bun run gen:wire`); never edit the generated Kotlin by hand

## Licence

By contributing you agree that your work is under the Apache License 2.0, as the rest of the project.
