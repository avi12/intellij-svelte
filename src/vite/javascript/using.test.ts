import assert from "node:assert/strict";
import { test } from "node:test";

import { compileSvelte } from "#src/vite/compile.js";

function compiled({ filename, source }: { filename: string; source: string }) {
  return compileSvelte({
    filename,
    source
  });
}

test("a component opens a resource in a function, in its markup and in its module script", () => {
  const code = compiled({
    filename: "Panel.svelte",
    source: `<script module lang="ts">
  using shared = open();
</script>
<script lang="ts">
  function save() {
    using file = open();
    return file;
  }
  for (using each of [open()]) save(each);
  { using once = open(); }
</script>
<button onclick={async () => { await using later = open(); }}>{save}</button>`
  });
  for (const kept of ["using shared", "using file", "using each of", "using once", "await using later"]) {
    assert.ok(code.includes(kept), `${kept} in:\n${code}`);
  }
});

test("one at the top of a component's script is refused, with what to write instead", () => {
  for (const kind of ["using", "await using"]) {
    assert.throws(
      () =>
        compiled({
          filename: "Panel.svelte",
          source: `<script>\n  let count = 0;\n  ${kind} file = open();\n</script>\n{count}`
        }),
      error =>
        error instanceof Error &&
        error.message.startsWith(`line 3: \`${kind}\``) &&
        error.message.includes("$effect(() => () => value[Symbol.dispose]())")
    );
  }
});

test("`using` stays a name where it is one", () => {
  const code = compiled({
    filename: "names.svelte.js",
    source: "export const using = 1; export const twice = using * 2; export const list = [using, using\n.toString()];"
  });
  assert.match(code, /using \* 2/u);
});

test("a rune module keeps both forms, its types gone", () => {
  const code = compiled({
    filename: "files.svelte.ts",
    source: `export async function read(name: string) {
  for (using file: Disposable = open(name); ; ) {
    await using later = open(name) as AsyncDisposable;
    return file;
  }
}`
  });
  assert.match(code, /for \(using file\s*= open\(name\)/u);
  assert.match(code, /await using later = open\(name\)/u);
});
