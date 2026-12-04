import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";

import { readPublicApi } from "./model.ts";
import { renderApi } from "./render.ts";

// Writes the index and the reference of API.md from the built declarations (their JSDoc is the only source):
//   bun run build && bun run gen:api           regenerate
//   bun run gen:api --check                    fail when API.md is not what dist/ gives

const OUTPUT = "API.md";
const FORMATTER = "node_modules/oxfmt/bin/oxfmt";
const FORMATTED_BYTES = 33_554_432;

function between({ document, marker, content }: { document: string; marker: string; content: string }) {
  const open = `<!-- ${marker} -->`;
  const close = `<!-- /${marker} -->`;
  const start = document.indexOf(open);
  const end = document.indexOf(close);
  const isMarkerMissing = start < 0 || end < start;
  if (isMarkerMissing) {
    throw new Error(`${OUTPUT}: put the markers ${open} and ${close} back`);
  }

  return `${document.slice(0, start)}${open}\n\n${content}\n\n${document.slice(end)}`;
}

const { values } = parseArgs({
  options: {
    check: {
      type: "boolean"
    }
  }
});
const current = readFileSync(OUTPUT, "utf8");
const { index, reference } = renderApi(readPublicApi());
const filled = between({
  document: between({
    document: current,
    marker: "api:index",
    content: index
  }),
  marker: "api:reference",
  content: reference
});
const next = execFileSync("node", [FORMATTER, `--stdin-filepath=${OUTPUT}`], {
  input: filled,
  encoding: "utf8",
  maxBuffer: FORMATTED_BYTES
});
if (!values.check) {
  writeFileSync(OUTPUT, next);
} else if (next !== current) {
  console.error(`${OUTPUT} is out of date: run bun run build && bun run gen:api`);
  process.exitCode = 1;
}
