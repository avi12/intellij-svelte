import { writeFileSync } from "node:fs";
import path from "node:path";

import {
  EDITED_WORD,
  FIRST_WORD,
  LIVING_CLASSES,
  type LivingClass
} from "#scripts/javascript-support/syntax/living.ts";
import { MODULE_FORMAT_ENV, type ModuleFormat } from "#src/dev/native/module-format.js";

import { DEVELOPMENT_CHILD, UPDATE_FAILED } from "./development.ts";
import { EDITED_VERSION, FIRST_VERSION } from "./failures.ts";
import { ENTRY, writeProject } from "./project.ts";
import { startReporter } from "./reports.ts";
import { DONE_KEY } from "./wire.ts";

const START_MS = 60_000;
const EDIT_MS = 30_000;
/** Longer than an object takes to be brought up to date once its module has run. */
const SETTLE_MS = 100;

/** A module that keeps the object its first version made, and asks it again in every later one. */
function moduleText({ living, word, version }: { living: LivingClass; word: string; version: number }) {
  const key = JSON.stringify(living.title);
  return [
    living.text(word),
    "const objects = (globalThis.living ??= new Map());",
    `objects.set(${key}, objects.get(${key}) ?? new Kept());`,
    `globalThis.report(${key}, ${version}, async () => {`,
    `  await new Promise(resolve => setTimeout(resolve, ${SETTLE_MS}));`,
    `  return [await objects.get(${key}).read(), await new Kept().read()];`,
    "});",
    "import.meta.hot?.accept();",
    "export {};",
    ""
  ].join("\n");
}

/**
 * Edits every class of the table in a development run, with an object made before the edit.
 *
 * @returns By the class's title, what the object and a new one answered in each version.
 */
export async function runLiving({
  format,
  extension
}: {
  format: (typeof ModuleFormat)[keyof typeof ModuleFormat];
  extension: string;
}) {
  const { root, remove } = writeProject({ files: [] });
  const names = LIVING_CLASSES.map((_, index) => `living${index}${extension}`);
  function write({ word, version }: { word: string; version: number }) {
    for (const [index, living] of LIVING_CLASSES.entries()) {
      writeFileSync(
        path.join(root, names[index] ?? ""),
        moduleText({
          living,
          word,
          version
        })
      );
    }
  }

  write({
    word: FIRST_WORD,
    version: FIRST_VERSION
  });
  writeFileSync(
    path.join(root, ENTRY),
    [...names.map(name => `import "./${name}";`), "globalThis.finish();", ""].join("\n")
  );
  const run = startReporter({
    args: [DEVELOPMENT_CHILD, root, path.join(root, ENTRY)],
    env: {
      [MODULE_FORMAT_ENV]: format
    }
  });
  try {
    await run.until({
      isEnough: () =>
        run.reports.some(({ key }) => key === DONE_KEY) || run.log.some(line => line.includes(UPDATE_FAILED)),
      timeout: START_MS
    });
    write({
      word: EDITED_WORD,
      version: EDITED_VERSION
    });
    await run.until({
      isEnough: () => run.reports.filter(({ version }) => version === EDITED_VERSION).length >= names.length,
      timeout: EDIT_MS
    });
    return Object.fromEntries(
      LIVING_CLASSES.map(({ title }) => [
        title,
        [FIRST_VERSION, EDITED_VERSION].map(
          version => run.reports.findLast(report => report.key === title && report.version === version)?.value
        )
      ])
    );
  } finally {
    await run.stop();
    remove();
  }
}
