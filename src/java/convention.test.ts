import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";

import { readDescriptorElements, resolveJava } from "./convention.ts";
import { pluginDependencies } from "./plugin-dependencies.ts";

const root = mkdtempSync(path.join(tmpdir(), "convention-"));
after(() =>
  rmSync(root, {
    recursive: true,
    force: true
  })
);

function write({ file, text }: { file: string; text: string }) {
  mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
  writeFileSync(path.join(root, file), text);
}

const ACTION = '<actions>\n  <action id="a.b" class="com.acme.Hello" text="Hello"/>\n</actions>';

test("a java folder with sources needs no config", () => {
  assert.equal(
    resolveJava({
      root,
      java: undefined
    }),
    undefined
  );
  write({
    file: "java/com/acme/Hello.kt",
    text: "class Hello"
  });

  assert.equal(
    resolveJava({
      root,
      java: undefined
    })?.sources,
    "java"
  );
});

test("java/plugin.xml gives its elements and refuses the rest by name", () => {
  write({
    file: "java/plugin.xml",
    text: `<?xml version="1.0"?>\n<idea-plugin>\n<!-- <depends>x</depends> -->\n${ACTION}\n</idea-plugin>`
  });
  assert.deepEqual(
    readDescriptorElements({
      root,
      java: undefined
    }),
    [ACTION]
  );

  write({
    file: "java/plugin.xml",
    text: "<idea-plugin><depends>Git4Idea</depends></idea-plugin>"
  });
  assert.throws(
    () =>
      readDescriptorElements({
        root,
        java: undefined
      }),
    /declarative\.depends/u
  );
});

test("plugins are compiled against", () => {
  assert.deepEqual(
    pluginDependencies([
      { plugin: "com.intellij.modules.vcs" },
      { plugin: "Git4Idea" },
      {
        plugin: "Pythonid",
        version: "1"
      }
    ]),
    ["Git4Idea", "Pythonid:1"]
  );
});
