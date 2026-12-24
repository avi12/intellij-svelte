import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

import { BUILT_INS } from "#scripts/javascript-support/built-ins/table.ts";

import { FEATURES_FILE, featuresSchema, installedWebFeatures, readFeatures } from "./features.ts";

// Reads what the language has: the finished proposals from tc39's page, and the JavaScript of `web-features`. What is new
// has no decision yet, so `features.test.ts` fails until the tables have it.
//   bun run gen:javascript-features                       read the lists again
//   bun run gen:javascript-features --node <node.exe>     and ask the oldest supported Node what it lacks

const PROPOSALS = "https://github.com/tc39/proposals/blob/main/finished-proposals.md";
const PROPOSALS_TEXT = "https://raw.githubusercontent.com/tc39/proposals/main/finished-proposals.md";
/** A row of the page's table, with its first cell: the name, as links and code. */
const ROW = /^\| (?<name>\[[^|]+?)\s*\|.*$/gmu;
const LINK = /\[(?<text>[^\]]+)\]\[[^\]]*\]/gu;
const MARKS = /[`\\]/gu;
const EDITION = /\|\s*(?<year>20\d\d)\s*\|\s*$/u;
const DATE_LENGTH = "2026-01-01".length;

const { values } = parseArgs({
  options: {
    node: {
      type: "string"
    }
  }
});

async function readProposals() {
  const response = await fetch(PROPOSALS_TEXT);
  if (!response.ok) {
    throw new Error(`${PROPOSALS_TEXT} answered ${response.status}`);
  }

  return [...(await response.text()).matchAll(ROW)].map(({ 0: row, groups }) => {
    const year = EDITION.exec(row)?.groups?.["year"];
    return {
      name: (groups?.["name"] ?? "").replaceAll(LINK, "$<text>").replaceAll(MARKS, "").trim(),
      edition: year === undefined ? null : Number(year)
    };
  });
}

/** What the Node at `node` has nothing for. */
function missingIn({ node, keys }: { node: string; keys: readonly string[] }) {
  const { stdout, stderr } = spawnSync(node, [path.join(import.meta.dirname, "probe-keys.mjs")], {
    input: JSON.stringify(keys),
    encoding: "utf8"
  });
  if (stdout === "") {
    throw new Error(`${node} did not run the probe: ${stderr}`);
  }

  return featuresSchema.shape.node.parse(JSON.parse(stdout));
}

const { version, features } = installedWebFeatures();
const keys = [...features.flatMap(feature => feature.keys), ...BUILT_INS.flatMap(builtIn => builtIn.keys ?? [])];
const list = featuresSchema.parse({
  date: new Date().toISOString().slice(0, DATE_LENGTH),
  sources: {
    proposals: PROPOSALS,
    webFeatures: version
  },
  proposals: await readProposals(),
  webFeatures: features.map(({ id, name }) => ({
    id,
    name
  })),
  node:
    values.node === undefined
      ? readFeatures().node
      : missingIn({
          node: values.node,
          keys
        })
});
writeFileSync(FEATURES_FILE, `${JSON.stringify(list, null, 2)}\n`);
console.log(
  `${list.proposals.length} proposals, ${list.webFeatures.length} web features; Node ${list.node.version} lacks ${list.node.missing.length} keys`
);
