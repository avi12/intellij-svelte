import assert from "node:assert/strict";
import { test } from "node:test";

import { declarationWarning } from "intellij-svelte/css";
import { runProvider } from "intellij-svelte/testing";

import completion from "./css.completion.ts";
import diagnostics from "./css.diagnostics.ts";
import hover from "./css.hover.ts";

const PATH = "/project/src/Bar.svelte";
const answers = {
  readProjectInfo: () => ({
    name: "demo",
    basePath: "/project"
  })
};

const STYLE_END = "\n</style>\n";

function svelte(style: string) {
  return `<progress-bar />\n<style>\n${style}${STYLE_END}`;
}

async function complete(marked: string) {
  const [before = "", after = ""] = marked.split("|");
  const { items } = await runProvider({
    kind: "completion",
    provider: completion,
    document: {
      text: svelte(before + after),
      path: PATH,
      offset: svelte(before).length - STYLE_END.length
    }
  });
  return items.map(({ label }) => label);
}

test("a tag selector is offered at the start of a rule", async () => {
  const labels = await complete("pro|");
  assert.ok(labels.includes("progress-bar"));
  assert.ok(labels.includes("button"));
});

test("only the parts and states of the tag are offered", async () => {
  const parts = await complete("progress-bar::|");
  assert.ok(parts.includes("-webkit-progress-value"));
  assert.ok(!parts.includes("placeholder"));
  const states = await complete("progress-bar:|");
  assert.ok(states.includes("indeterminate"));
  assert.ok(!states.includes("checked"));
  assert.ok((await complete("check-box:|")).includes("checked"));
});

test("a property is offered when the tag reads it, and a part reads only its own", async () => {
  const labels = await complete("progress-bar { |");
  assert.ok(labels.includes("display"));
  assert.ok(!labels.includes("scrollbar-width"));
  const part = await complete("progress-bar::-webkit-progress-value { |");
  assert.ok(part.includes("background-color"));
  assert.ok(!part.includes("display"));
});

test("a value is offered for a supported property, with var()", async () => {
  const labels = await complete("div { display: |");
  for (const label of ["block", "flex", "grid", "none", "inline-block"]) {
    assert.ok(labels.includes(label), label);
  }

  assert.ok(labels.includes("var()"));
  assert.deepEqual(await complete("div { --gap: |"), []);
});

test("nothing is offered outside a stylesheet", async () => {
  const { items } = await runProvider({
    kind: "completion",
    provider: completion,
    document: {
      text: "<progress-bar />",
      path: PATH
    }
  });
  assert.deepEqual(items, []);
});

test("a css file is one stylesheet", async () => {
  const { items } = await runProvider({
    kind: "completion",
    provider: completion,
    document: {
      text: "button { disp",
      path: "/project/a.css"
    }
  });
  assert.ok(items.some(({ label, replaceStart }) => label === "display" && replaceStart === 9));
});

test("hover explains a property, a value and a selector part", async () => {
  const text = svelte("progress-bar::-webkit-progress-value { background-color: red; -webkit-box-reflect: below }");
  function offsetIn({ needle, shift = 1 }: { needle: string; shift?: number }) {
    return text.indexOf(needle) + shift;
  }

  const property = await runProvider({
    kind: "hover",
    provider: hover,
    document: {
      text,
      path: PATH,
      offset: offsetIn({ needle: "background-color" })
    }
  });
  assert.match(property?.html ?? "", /Read by/u);
  const unsupported = await runProvider({
    kind: "hover",
    provider: hover,
    document: {
      text,
      path: PATH,
      offset: offsetIn({ needle: "-webkit-box-reflect" })
    }
  });
  assert.match(unsupported?.html ?? "", /is not supported/u);
  const part = await runProvider({
    kind: "hover",
    provider: hover,
    document: {
      text,
      path: PATH,
      offset: offsetIn({
        needle: "-webkit-progress-value",
        shift: 4
      })
    }
  });
  assert.match(part?.html ?? "", /::-webkit-progress-value/u);
});

test("an unsupported property is flagged with the build's message, and the fix removes its line", async () => {
  const style = "progress-bar {\n  display: flex;\n  -webkit-box-reflect: below;\n  color: wibble;\n}";
  const text = svelte(style);
  const problems = await runProvider({
    kind: "diagnostics",
    provider: diagnostics,
    document: {
      text,
      path: PATH
    },
    answers
  });
  assert.equal(problems.length, 2);
  assert.equal(
    problems[0]?.message,
    declarationWarning({
      file: "src/Bar.svelte",
      selector: "progress-bar",
      property: "-webkit-box-reflect",
      value: "below"
    })
  );
  const [edit] = problems[0]?.fixes?.[0]?.edits ?? [];
  assert.ok(edit);
  const fixed = text.slice(0, edit.start) + edit.text + text.slice(edit.end);
  assert.ok(!fixed.includes("-webkit-box-reflect"));
  assert.ok(fixed.includes("display: flex;\n  color: wibble;"));
});

test("a supported declaration and a custom property are not flagged", async () => {
  const problems = await runProvider({
    kind: "diagnostics",
    provider: diagnostics,
    document: {
      text: "button { display: flex; --x: 1; color: var(--x) }",
      path: "/project/a.css"
    },
    answers
  });
  assert.deepEqual(problems, []);
});
