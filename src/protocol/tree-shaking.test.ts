import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { rolldown } from "rolldown";

const DIST = new URL("../../dist/", import.meta.url);
const AREAS = "protocol/areas/";

/** The area files a bundle of one `import { name } from entry` keeps, as their paths under `areas/`. */
async function keptAreas({ entry, name }: { entry: string; name: string }) {
  const bundle = await rolldown({
    input: "entry",
    external: [/^svelte/, /^zod/, /\.svelte/],
    logLevel: "silent",
    plugins: [
      {
        name: "entry",
        resolveId: id => (id === "entry" ? "\0entry" : null),
        load: id =>
          id === "\0entry"
            ? `import { ${name} } from ${JSON.stringify(fileURLToPath(new URL(entry, DIST)))}; globalThis.used = ${name};`
            : null
      }
    ]
  });
  const { output } = await bundle.generate({
    format: "esm",
    minify: true
  });
  return Object.keys(output[0].modules)
    .map(id => id.replaceAll("\\", "/"))
    .filter(id => id.includes(AREAS))
    .map(id => id.slice(id.indexOf(AREAS) + AREAS.length))
    .toSorted();
}

// A consumer of one API must pull the message names of the areas it uses, never the whole protocol
// (the aggregate `MessageType` is for the generator and tests; runtime code names its area's object)
const BUDGETS = [
  {
    entry: "web-apis/storage/entry.js",
    name: "loadStorage",
    areas: ["platform/properties.js"]
  },
  {
    entry: "terminal/index.js",
    name: "createTerminal",
    areas: ["language/document/image.js", "ui/actions.js", "ui/terminal.js"]
  },
  {
    entry: "audio/index.js",
    name: "AudioOutput",
    areas: ["platform/audio.js"]
  }
];

for (const { entry, name, areas } of BUDGETS) {
  test(
    `importing ${name} keeps only the protocol areas it uses`,
    { skip: !existsSync(new URL(entry, DIST)) },
    async () => {
      assert.deepEqual(
        await keptAreas({
          entry,
          name
        }),
        areas
      );
    }
  );
}
