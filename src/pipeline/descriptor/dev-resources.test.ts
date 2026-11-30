import assert from "node:assert/strict";
import { test } from "node:test";

import { HostPlace } from "#src/manifest/files.js";

import { resourceDigests, resourcesNamed } from "./dev-resources.ts";

const RESOURCES = [
  "keymaps/Toy.xml",
  "liveTemplates/Toy.xml",
  "messages/Toy.properties",
  "messages/Toy_pt_BR.properties",
  "messages/ToyExtra.properties"
];

function named(value: string) {
  return resourcesNamed({
    values: [value],
    resources: RESOURCES
  });
}

test("a path names its file, with or without the leading slash and the extension", () => {
  assert.deepEqual(named("/liveTemplates/Toy.xml"), ["liveTemplates/Toy.xml"]);
  assert.deepEqual(named("liveTemplates/Toy"), ["liveTemplates/Toy.xml"]);
});

test("a bare file name names it in any folder", () => {
  assert.deepEqual(named("Toy.xml"), ["keymaps/Toy.xml", "liveTemplates/Toy.xml"]);
});

test("a bundle names every language of it and nothing that only starts the same", () => {
  assert.deepEqual(named("messages.Toy"), ["messages/Toy_pt_BR.properties", "messages/Toy.properties"]);
});

test("a value that names no file names nothing", () => {
  assert.deepEqual(named("Toy"), []);
  assert.deepEqual(named(""), []);
});

test("the digests leave out descriptors and files outside the resources, and follow the content", () => {
  function digests(text: string) {
    return resourceDigests([
      {
        to: `${HostPlace.RESOURCES}/liveTemplates/Toy.xml`,
        text
      },
      {
        to: `${HostPlace.RESOURCES}/META-INF/extra.xml`,
        text
      },
      {
        to: "app/server.js",
        text
      }
    ]);
  }

  assert.deepEqual([...digests("a").keys()], ["liveTemplates/Toy.xml"]);
  assert.notDeepEqual(digests("a"), digests("b"));
});
