import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";

import { HOST_PACKAGE, hostClass } from "./host-contract.ts";
import { writeHostProject } from "./host-project.ts";

const folder = mkdtempSync(path.join(tmpdir(), "host-namespace-"));
after(() =>
  rmSync(folder, {
    recursive: true,
    force: true
  })
);

const SERVICE = hostClass("process.HostService");

function writeHost(pluginId: string) {
  const hostDirectory = path.join(folder, pluginId);
  writeHostProject({
    hostDirectory,
    pluginId,
    pluginXml: `<idea-plugin><projectService serviceImplementation="${SERVICE}"/></idea-plugin>`,
    properties: {},
    root: folder,
    files: {},
    declared: {
      lines: [],
      files: [
        {
          to: "src/main/resources/themes/a.theme.json",
          text: JSON.stringify({ border: hostClass("themes.BevelBorder") })
        }
      ],
      bundledPlugins: [],
      rootAttributes: {}
    }
  });
  const files = readdirSync(path.join(hostDirectory, "src", "main"), {
    recursive: true,
    withFileTypes: true
  }).filter(entry => entry.isFile());
  return files.map(entry => readFileSync(path.join(entry.parentPath, entry.name), "utf8"));
}

/** The full names of the classes the platform could be asked for. */
function classNames(texts: readonly string[]) {
  return texts.flatMap(text => {
    const packageName = /^package (?<name>[\w.]+)/mu.exec(text)?.groups?.["name"];
    const classes = text.matchAll(/^(?:internal |open |abstract |data |sealed )*(?:class|object) (?<name>\w+)/gmu);
    return packageName === undefined ? [] : Array.from(classes, match => `${packageName}.${match.groups?.["name"]}`);
  });
}

test("two plugins' hosts share no class name", () => {
  const todo = writeHost("com.example.todo");
  const other = writeHost("org.example.todo");
  const todoClasses = classNames(todo).filter(name => !name.startsWith(`${HOST_PACKAGE}.dev.hot.`));
  const otherClasses = new Set(classNames(other));

  assert.ok(todoClasses.some(name => name.endsWith(".process.HostService")));
  assert.deepEqual(
    todoClasses.filter(name => otherClasses.has(name)),
    []
  );
});

test("every name of the shared package moves, in code, descriptor and resources", () => {
  const texts = writeHost("com.example.moved");
  const shared = /com[./]avi12[./]intellijsvelte(?![./](?:p_moved_|dev[./]hot\b))/u;
  assert.deepEqual(
    texts.filter(text => shared.test(text)).map(text => text.slice(0, 200)),
    []
  );
  const service = texts.map(text => /serviceImplementation="(?<name>[^"]+)"/u.exec(text)?.groups?.["name"]);
  const descriptorName = service.find(name => name !== undefined);
  assert.ok(classNames(texts).includes(descriptorName ?? ""));
});

test("a regeneration leaves the files that did not change as they are, and drops the ones gone", () => {
  const first = writeHost("com.example.again");
  const hostDirectory = path.join(folder, "com.example.again");
  const kept = path.join(hostDirectory, "src", "main", "kotlin", "com", "avi12", "intellijsvelte", "wire");
  const file = path.join(kept, "MessageType.kt");
  const written = statSync(file).mtimeMs;
  const gone = path.join(kept, "Gone.kt");
  writeFileSync(gone, "package gone");

  const second = writeHost("com.example.again");

  assert.deepEqual(second, first);
  assert.equal(statSync(file).mtimeMs, written);
  assert.equal(existsSync(gone), false);
});
