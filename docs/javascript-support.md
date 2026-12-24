# JavaScript support

A plugin's code is written in all of finished JavaScript: 83 finished proposals of
[TC39](https://github.com/tc39/proposals/blob/main/finished-proposals.md) (read 2026-12-23) and the JavaScript of `web-features` 3.51.0. What follows
works in `.ts`, `.js`, `.svelte`, `.svelte.ts` and `.svelte.js` files, in `dev` and after a hot swap, in a built plugin,
where a build reads the entrypoints and the config, in tests and in the type check, unless the table says otherwise.
`dev` and `build` need Node 24.5.0 or newer; so does what follows.

This page is generated: `bun run gen:javascript-support`. The sources it is made of are run on every one of those paths by
`scripts/javascript-support/*.test.ts`.

## Syntax

### Modules

| Syntax                                                                                | To know                                                                                                                           |
| ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `import` and `export`: named, default, namespace, live, renamed by a string, circular |                                                                                                                                   |
| `import()`, with a computed path and with options                                     |                                                                                                                                   |
| Import attributes                                                                     |                                                                                                                                   |
| `import … with { type: "json" }`                                                      |                                                                                                                                   |
| `import … with { type: "text" }`                                                      | the path of an `import()` has to be written out in a built plugin; for a computed one use `import.meta.glob` with `query: "?raw"` |
| The text of a file that is code, JSON or a stylesheet                                 | TypeScript takes it for the module, whatever the attribute says: import it with `?raw`, which means the same                      |
| `import.meta`: `url`, `filename`, `dirname`, `resolve`                                | in a built plugin they name the bundle, which is one file: find a file of the plugin through `assets/`                            |
| Top-level `await`                                                                     | in a module; a component's script cannot wait, which is Svelte's rule: use `{#await}`                                             |
| Automatic semicolon insertion around imports, exports and imported calls              |                                                                                                                                   |
| Hashbang comments                                                                     |                                                                                                                                   |

### Classes

| Syntax                                                            | To know                                                |
| ----------------------------------------------------------------- | ------------------------------------------------------ |
| Classes: `extends`, `super`, `new.target`                         |                                                        |
| Class fields: public, private, computed, static and with no value |                                                        |
| Class fields that use an import, `import()` or `import.meta`      |                                                        |
| Private fields of a frozen instance, and what lists an instance   |                                                        |
| Private methods, getters and setters, their static forms too      |                                                        |
| `?.#field`                                                        | TypeScript refuses it (TS18030): test the object first |
| `#field in object`                                                |                                                        |
| Static initialization blocks                                      |                                                        |
| Accessors, computed, generator and async methods                  |                                                        |
| Class expressions, anonymous default classes and mixins           |                                                        |

### Explicit resource management

| Syntax                                                           | To know                                                                                                      |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `using` in a function, a block, a loop and a method              | at the top of a component's `<script>` it is an error: the value would be disposed as soon as the setup ends |
| `using` in the head of a `for (;;)` loop                         |                                                                                                              |
| `await using`                                                    |                                                                                                              |
| `using` at the top of a module, disposed once the module has run |                                                                                                              |

### Regular expressions

| Syntax                                                 | To know |
| ------------------------------------------------------ | ------- |
| The `v` flag: set operations and properties of strings |         |
| Modifiers: `(?i:…)` and `(?-i:…)`                      |         |
| Named groups, the same name in two alternatives too    |         |
| Lookbehind, `\p{…}`, the `s`, `d`, `u` and `y` flags   |         |

### Operators, literals and patterns

| Syntax                                                | To know |
| ----------------------------------------------------- | ------- |
| `&&=`, `\|\|=`, `??=`                                 |         |
| `?.` and `??`                                         |         |
| `**` and `**=`                                        |         |
| Numeric separators, BigInt, binary and octal literals |         |
| Rest and spread, of arrays, arguments and objects     |         |
| Template literals, tagged ones with any escape too    |         |
| Line and paragraph separators in a string             |         |

### Statements and functions

| Syntax                                                                   | To know                                                                         |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| The first language: literals, operators, `switch`, `do`, labels, `throw` |                                                                                 |
| Async functions, arrows and methods                                      |                                                                                 |
| `for await` and async generators                                         |                                                                                 |
| Generators and `for … of`                                                |                                                                                 |
| `catch` with no binding                                                  |                                                                                 |
| The order of `for … in`                                                  |                                                                                 |
| Trailing commas in parameters and calls                                  |                                                                                 |
| `let` and `const`, one binding per turn of a loop                        |                                                                                 |
| A function's own text                                                    | the text of a function is that of the code that runs, which a build prints anew |

## Built-ins

### Brought along

Node 24.5.0 lacks these. `dev` has them, and a built plugin brings along the ones its code names, a few hundred bytes to
a few kilobytes. A Node that has one keeps its own.

| Built-in                                                  |
| --------------------------------------------------------- |
| `Map` and `WeakMap`: `getOrInsert`, `getOrInsertComputed` |
| `Iterator.concat`                                         |
| `Iterator.zip`, `Iterator.zipKeyed`                       |
| `Iterator.prototype`: `chunks`, `windows`                 |
| `Iterator.prototype.includes`                             |
| `Iterator.prototype.join`                                 |
| `Math.sumPrecise`                                         |
| `Uint8Array` to and from base64 and hexadecimal text      |

### Not on every Node

| Built-in   | Instead                                                                                                                               |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `Temporal` | Node 26 has it. It is far too large to bring along: with Node 24 use `Date` and `Intl.DateTimeFormat`, or install `temporal-polyfill` |

### In Node

Node 24.5.0 and every newer one has these.

| Built-in                                                                              |
| ------------------------------------------------------------------------------------- |
| `DisposableStack`, `AsyncDisposableStack`, `SuppressedError`                          |
| `JSON.parse` with the source text, `JSON.rawJSON`                                     |
| `Error.isError`                                                                       |
| An error's `cause`                                                                    |
| `Array.fromAsync`                                                                     |
| `RegExp.escape`                                                                       |
| `Float16Array`, `Math.f16round`, `DataView` with half floats                          |
| `Promise`: `try`, `withResolvers`, `any`, `allSettled`, `finally`                     |
| Iterator helpers                                                                      |
| `Set`: `union`, `intersection`, `difference`, `isSubsetOf` and the others             |
| `ArrayBuffer`: `transfer`, resizable buffers                                          |
| Arrays: `Object.groupBy`, `toSorted`, `with`, `findLast`, `at`, `flatMap`, `includes` |
| Strings: `isWellFormed`, `replaceAll`, `matchAll`, `padStart`, `trimEnd`              |
| Objects: `hasOwn`, `fromEntries`, `entries`, `getOwnPropertyDescriptors`              |
| Symbols: `description`, as keys of a `WeakMap`                                        |
| `WeakRef`, `FinalizationRegistry`, `globalThis`                                       |
| `SharedArrayBuffer` and `Atomics`, with `waitAsync` and `pause`                       |
| `JSON.stringify` of half a surrogate pair                                             |

And the older ones: Accessor methods, Array at(), Array by copy, Array copyWithin(), Array fill(), Array find() and findIndex(), Array findLast() and findLastIndex(), Array flat() and flatMap(), Array.from(), Array grouping, Array includes(), Array.isArray(), Array iteration methods, Array iterators, Array.of(), Array splice(), Atomics.pause(), Atomics.waitAsync(), BigInt64Array, Date, getYear() and setYear(), toGMTString(), escape() and unescape(), globalThis, HTML wrapper methods, Intl, Intl.DisplayNames, Intl.DurationFormat, Intl.ListFormat, Intl.Locale, Intl.Locale info, Intl.PluralRules, Intl.RelativeTimeFormat, Intl.Segmenter, JSON, Map (initial support), Object.hasOwn(), Promise (initial support), Promise.allSettled(), Promise.any(), Promise finally(), Promise.try(), Promise.withResolvers(), `__proto__`, Proxy and Reflect, RegExp compile(), RegExp static properties, Resizable buffers, Serializable errors, Set (initial support), Set methods, SharedArrayBuffer and Atomics, Stable array sort, String at(), String codePointAt() and fromCodePoint(), String includes(), String matchAll(), String normalize(), String padStart() and padEnd(), String raw(), String repeat(), String replaceAll(), String startsWith() and endsWith(), String substr(), String trimLeft() and trimRight(), String trimStart() and trimEnd(), String isWellFormed() and toWellFormed(), Symbol, Transferable ArrayBuffer, Typed array iteration methods, Typed array iterators, Typed arrays (initial support), Weak references, WeakMap, WeakSet.

## Not finished

Decorators and the `accessor` keyword (stage 2.7), `import defer`, `import source` and `import … with { type: "bytes" }`
are not finished, so nothing here promises them: they can still change.

## Not for a plugin

| Feature                                  | Why                                                                                                      |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Dynamic Code Brand Checks                | about pages with Trusted Types; a plugin's Node has none                                                 |
| Redeclarable global eval-introduced vars | about scripts; a plugin is made of modules, which declare nothing global                                 |
| with                                     | modules are strict code, which has no `with`                                                             |
| arguments-callee                         | modules are strict code, where `arguments.callee` throws                                                 |
| functions-caller-arguments               | modules are strict code, where `caller` and `arguments` of a function throw                              |
| import-assertions                        | the form before import attributes, which engines took out: write `with` instead of `assert`              |
| import-defer                             | not finished: stage 3 of TC39, and no engine has it                                                      |
| bigint-math                              | not finished: a proposal no engine has                                                                   |
| css-modules                              | not finished in browsers, and no part of JavaScript: an import of a `.css` file registers its stylesheet |
| retriable-module-loading                 | about modules that come over the network                                                                 |
| js-modules-workers                       | about a browser's workers: a plugin's are those of `node:worker_threads`                                 |
| js-modules-service-workers               | about a browser's service workers                                                                        |

## Web pages

A page of a web view runs in the IDE's browser, and is built by the Vite project it is in: what it can use is what that
browser and that build have. The dev server of pages answers `with { type: "text" }` as `dev` does, `"json"` with the
default export alone, and `"css"` with a `CSSStyleSheet` that an edit of the file changes in place.
