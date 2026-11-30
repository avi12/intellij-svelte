import { spawnSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

import { planSample } from "#src/extensions/typings/sample.js";
import { IDE_HOME_VARIABLE, loadModel } from "#src/metadata/loader.js";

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
for (const result of results) {
  if ("planned" in result) {
    const file = path.join(SAMPLE_DIRECTORY, result.planned.kotlin.path);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, result.planned.kotlin.text);
  }
}

const built = results.filter(result => "planned" in result);
const refused = results.filter(result => "reason" in result);
const reasons = Map.groupBy(refused, result =>
  ("reason" in result ? result.reason : "")
    .replace(/^extension point \S+: /u, "")
    .replaceAll(/[\w.]+\.[\w.]+/gu, "_")
    .slice(0, 70)
);
console.log(`${built.length} classes written, ${refused.length} points refused:`);
for (const [reason, points] of reasons) {
  console.log(`  ${points.length} x ${reason} (${points[0]?.point ?? ""})`);
}

const gradle = spawnSync(
  `"${path.resolve(HOST_DIRECTORY, process.platform === "win32" ? "gradlew.bat" : "gradlew")}"`,
  ["compileKotlin", "--offline", `-PideHome=${ideHome}`, `-PextensionSample=${path.resolve(SAMPLE_DIRECTORY)}`],
  {
    cwd: HOST_DIRECTORY,
    stdio: "inherit",
    shell: true
  }
);
process.exitCode = gradle.status ?? 1;
