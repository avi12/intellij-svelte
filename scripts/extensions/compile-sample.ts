import { spawnSync } from "node:child_process";
import { rmSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";

import { IDE_HOME_VARIABLE, loadModel } from "#src/metadata/loader.js";
import { GRADLE_WRAPPER } from "#src/pipeline/host/host-project.js";
import { planSample } from "#src/toolchain/extensions.js";

// Proves the generator on shapes: plans a sample of the IDE's own extension
// points, writes the classes, and has the host's Gradle build compile them.
//   bun run test:extensions --ide <IDE folder> [--count 40]
// Every point must compile, or be refused with a reason; the exit code is the compiler's.

const SAMPLE_DIRECTORY = "host/build/extension-sample";
const HOST_DIRECTORY = "host";

const { values } = parseArgs({
  args: process.argv.slice(2).filter(argument => argument !== "--"),
  options: {
    ide: {
      type: "string"
    },
    count: {
      type: "string",
      default: "40"
    }
  }
});
const ideHome = values.ide ?? process.env[IDE_HOME_VARIABLE];
if (ideHome === undefined) {
  throw new Error(`pass --ide <IDE folder> or set ${IDE_HOME_VARIABLE}`);
}

const model = await loadModel({ ideHome });
const results = planSample({
  model,
  count: Number(values.count)
});
rmSync(SAMPLE_DIRECTORY, {
  recursive: true,
  force: true
});
await Promise.all(
  results.map(async ({ planned }) => {
    if (planned === undefined) {
      return;
    }

    const file = path.join(SAMPLE_DIRECTORY, planned.kotlin.path);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, planned.kotlin.text);
  })
);

const built = results.filter(result => result.planned !== undefined);
const refused = results.filter(result => result.reason !== undefined);
const reasons = Map.groupBy(refused, result =>
  (result.reason ?? "")
    .replace(/^extension point \S+: /u, "")
    .replaceAll(/[\w.]+\.[\w.]+/gu, "_")
    .slice(0, 70)
);
console.log(`${built.length} classes written, ${refused.length} points refused:`);
for (const [reason, points] of reasons) {
  console.log(`  ${points.length} x ${reason} (${points[0]?.point ?? ""})`);
}

// Points of other bundled plugins compile against them
const bundledPlugins = [...new Set(built.flatMap(({ planned }) => planned?.plugin ?? []))];
const gradle = spawnSync(
  `"${path.resolve(HOST_DIRECTORY, GRADLE_WRAPPER)}"`,
  [
    "compileKotlin",
    "--offline",
    `-PideHome=${ideHome}`,
    `-PextensionSample=${path.resolve(SAMPLE_DIRECTORY)}`,
    `-PbundledPlugins=${bundledPlugins.join(",")}`
  ],
  {
    cwd: HOST_DIRECTORY,
    stdio: "inherit",
    shell: true
  }
);
process.exitCode = gradle.status ?? 1;
