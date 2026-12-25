import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

import { withResources } from "./svelte-syntax.mjs";

/** A project without a Svelte config: the one of this repository refuses `using` before the compiler is asked. */
const ROOT = import.meta.dirname;

function script(name) {
  return readFileSync(path.join(import.meta.dirname, name), "utf8");
}

/** What `web-hot`'s compiler process, started as the server starts it, answers about one file. */
async function answerAbout({ name, source }) {
  const compiler = spawn(
    process.execPath,
    ["--input-type=module", "--eval", script("compiler.mjs"), "--", ROOT, ROOT],
    {
      cwd: ROOT,
      stdio: ["pipe", "pipe", "ignore"],
      env: {
        ...process.env,
        WEB_HOT_SETTINGS: script("svelte-settings.mjs"),
        WEB_HOT_SETTINGS_WORKER: script("settings-worker.mjs"),
        WEB_HOT_STRIP_TYPES: script("strip-types.mjs"),
        WEB_HOT_SYNTAX: script("svelte-syntax.mjs")
      }
    }
  );
  const request = {
    requestId: 1,
    id: path.join(ROOT, name),
    kind: "svelte",
    source
  };
  compiler.stdin.write(`${JSON.stringify(request)}\n`);
  let text = "";
  for await (const chunk of compiler.stdout) {
    text += chunk;

    if (text.endsWith("\n")) {
      break;
    }
  }

  const ended = once(compiler, "exit");
  compiler.stdin.end();
  compiler.kill();
  await ended;
  return JSON.parse(text);
}

test("an older version of the parser is raised, and a newer one stays", () => {
  assert.equal(withResources("{ecmaVersion:16},{ecmaVersion:null}"), "{ecmaVersion:17},{ecmaVersion:null}");
  assert.equal(withResources("{ ecmaVersion: 18 }"), "{ ecmaVersion: 18 }");
});

test("a page's rune module opens resources, in the head of a loop too", async () => {
  const { code, error } = await answerAbout({
    name: "files.svelte.ts",
    source: `export const seen: string[] = $state([]);
export async function read(open: () => any) {
  using file = open();
  for (using step: any = open(); step.isOpen; step.next()) seen.push(step.name);
  for (await using step = open(); step.isOpen; ) seen.push(file.name);
}`
  });
  assert.equal(error, undefined);
  for (const kept of ["using file", "for (using step", "for (await using step"]) {
    assert.ok(code.includes(kept), `${kept} in:\n${code}`);
  }
});

test("a page's component opens resources in its functions, and not at the top of its script", async () => {
  const inside = await answerAbout({
    name: "Panel.svelte",
    source: "<script>function save() { using file = open(); return file; }</script><button onclick={save}>a</button>"
  });
  assert.equal(inside.error, undefined);
  assert.ok(inside.code.includes("using file"));

  const top = await answerAbout({
    name: "Panel.svelte",
    source: "<script>\n  using file = open();\n</script>"
  });
  assert.match(top.error, /line 2: `using` at the top of a component's <script>/u);
  assert.equal(top.position, "2:2");
  assert.ok(top.error.endsWith("\n2:   using file = open();\n     ^"), top.error);
});

function answerAboutStyle(css) {
  return answerAbout({
    name: "Panel.svelte",
    source: `<div class="a"><p>a</p></div>\n<style>\n${css}\n</style>`
  });
}

test("CSS that is right and that Svelte refuses in a component is refused with what to write instead", async () => {
  const relative = await answerAboutStyle("@scope (.a) { > p { color: red } }");
  assert.match(relative.error, /^Invalid selector\n[^]*`:global\(:scope\) > p`[^]*\.css file/u);
  assert.equal(relative.position, "3:14");

  for (const css of ["p { --x: { a: b } }", "p{--x:{}}", "p { --x: one { a: b } }"]) {
    const { error } = await answerAboutStyle(css);
    assert.match(error, /^Expected a valid CSS identifier\n[^]*custom property[^]*\.css file/u, css);
  }
});

test("the advised selector compiles, with the class of the component", async () => {
  const { css, error } = await answerAboutStyle("@scope (.a) { :global(:scope) > p { color: red } }");
  assert.equal(error, undefined);
  assert.match(css, /@scope \(\.a\) \{ :scope > p\.svelte-\w+ \{ color: red \} \}/u);
});

test("CSS that is wrong keeps Svelte's words alone", async () => {
  for (const css of [
    "> p { color: red }",
    "@scope (.a) { p { color: red } } > p { color: red }",
    "p { color: { a: b } }",
    ".3b { color: red }"
  ]) {
    const { error } = await answerAboutStyle(css);
    assert.ok(error && !error.includes(".css file"), `${css}: ${error}`);
  }
});
