import { spawnSync } from "node:child_process";
import { rmSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";

import { IDE_HOME_VARIABLE, loadModel } from "#src/metadata/loader.js";
import { gradleJavaHome } from "#src/pipeline/environment/java-home.js";
import { GRADLE_WRAPPER } from "#src/pipeline/host/host-project.js";
import { planSample } from "#src/toolchain/extensions.js";

// Proves the generator on shapes: plans a sample of the IDE's own extension
// points, writes the classes, and has the host's Gradle build compile them.
//   bun run test:extensions --ide <IDE folder> [--count 40 | --all] [--internal] [--host <a copy of host/>]
// Every point must compile, or be refused with a reason; the exit code is the compiler's.

const { values } = parseArgs({
  args: process.argv.slice(2).filter(argument => argument !== "--"),
  options: {
    ide: {
      type: "string"
    },
    count: {
      type: "string",
      default: "40"
    },
    all: {
      type: "boolean",
      default: false
    },
    internal: {
      type: "boolean",
      default: false
    },
    host: {
      type: "string",
      default: "host"
    }
  }
});
const ideHome = values.ide ?? process.env[IDE_HOME_VARIABLE];
if (ideHome === undefined) {
  throw new Error(`pass --ide <IDE folder> or set ${IDE_HOME_VARIABLE}`);
}

// A copy keeps a long compile of every point out of the build folder other work uses
const hostDirectory = values.host;
const sampleDirectory = path.join(hostDirectory, "build/extension-sample");
const model = await loadModel({ ideHome });
const results = planSample({
  model,
  count: values.all ? undefined : Number(values.count),
  isInternalAllowed: values.internal
});
rmSync(sampleDirectory, {
  recursive: true,
  force: true
});
await Promise.all(
  results.map(async ({ planned }) => {
    if (planned === undefined) {
      return;
    }

    const file = path.join(sampleDirectory, planned.kotlin.path);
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
  `"${path.resolve(hostDirectory, GRADLE_WRAPPER)}"`,
  [
    "compileKotlin",
    "--offline",
    `-PideHome=${ideHome}`,
    `-PextensionSample=${path.resolve(sampleDirectory)}`,
    `-PbundledPlugins=${bundledPlugins.join(",")}`
  ],
  {
    cwd: hostDirectory,
    // The IDE's own Java, as every other build of it, so this shares their Gradle daemon
    env: {
      ...process.env,
      JAVA_HOME: gradleJavaHome({ ideHome }) ?? process.env["JAVA_HOME"]
    },
    stdio: "inherit",
    shell: true
  }
);
process.exitCode = gradle.status ?? 1;
