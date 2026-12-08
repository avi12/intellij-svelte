// `bun run verify:examples [name...] [--changed | --since <ref>] [--jobs <n>] [--ide <folder>]`: builds every example's
// zip and runs the Plugin Verifier on it, several at a time. Each example builds into its own host folder, and each
// verifier run has its own home and report folder under `.verify/examples/<name>/`, beside its two logs.
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { existsSync, globSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { availableParallelism, freemem, homedir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { resolveIdeHome } from "#src/pipeline/environment/ide-home.js";

import { affectedExamples } from "./affected.ts";
import { exampleNames, preparationSteps } from "./plan.ts";

const REPOSITORY = fileURLToPath(new URL("../..", import.meta.url));
const OUTPUT = path.join(REPOSITORY, ".verify", "examples");
const BASE_BRANCH = "main";
/** What one build and verification at a time takes: Gradle's heap, then the verifier's, and the cores they use. */
const JOB_BYTES = 4 * 1024 ** 3;
const JOB_CORES = 4;
const VERIFIER_HEAP = "-Xmx2g";
/** Compiles Kotlin in each build's own Gradle: the one daemon every build shares runs out of memory under several. */
const BUILD_ENVIRONMENT = {
  "ORG_GRADLE_PROJECT_kotlin.compiler.execution.strategy": "in-process"
};
const FAILURE_LINES = 40;
const MS_PER_SECOND = 1000;
const VERDICT = /^Plugin \S+ against \S+: (.+)$/mu;

function git(args: string[]) {
  return execFileSync("git", args, {
    cwd: REPOSITORY,
    encoding: "utf8"
  })
    .split("\n")
    .filter(Boolean);
}

/** The files that differ from where this branch left `since`, the untracked ones among them. */
function changedSince(since: string) {
  const [base = since] = git(["merge-base", "HEAD", since]);
  return [...git(["diff", "--name-only", base]), ...git(["ls-files", "--others", "--exclude-standard"])];
}

function verifierJar() {
  const cache = path.join(
    process.env["GRADLE_USER_HOME"] ?? path.join(homedir(), ".gradle"),
    "caches/modules-2/files-2.1/org.jetbrains.intellij.plugins/verifier-cli"
  );
  const jars = globSync("*/*/*-all.jar", { cwd: cache }).toSorted((one, two) =>
    one.localeCompare(two, undefined, { numeric: true })
  );
  const newest = jars.at(-1);
  if (newest === undefined) {
    throw new Error(`no Plugin Verifier in ${cache}: run "./gradlew.bat verifyPlugin -PideHome=<IDE>" in host/ once`);
  }

  return path.join(cache, newest);
}

function logged({
  command,
  args,
  log,
  environment = {}
}: {
  command: string;
  args: string[];
  log: string;
  environment?: Record<string, string>;
}) {
  const { promise, resolve } = Promise.withResolvers<boolean>();
  const child = spawn(command, args, {
    cwd: REPOSITORY,
    env: {
      ...process.env,
      ...environment
    }
  });
  const chunks: Buffer[] = [];
  child.stdout.on("data", (chunk: Buffer) => chunks.push(chunk));
  child.stderr.on("data", (chunk: Buffer) => chunks.push(chunk));
  child.on("error", error => chunks.push(Buffer.from(error.message)));
  child.on("close", code => {
    writeFileSync(log, Buffer.concat(chunks));
    resolve(code === 0);
  });
  return promise;
}

interface Tools {
  ide: string;
  java: string;
  jar: string;
}

/** Why the example fails, or undefined when its zip built and the verifier accepts it. */
async function check({ name, tools }: { name: string; tools: Tools }) {
  const root = path.join(REPOSITORY, "examples", name);
  const folder = path.join(OUTPUT, name);
  const distributions = path.join(root, ".intellij-svelte", "host", "build", "distributions");
  mkdirSync(folder, { recursive: true });
  // An earlier build's zip, perhaps under another plugin id, must not be the one verified
  rmSync(distributions, {
    recursive: true,
    force: true
  });

  const buildLog = path.join(folder, "build.log");
  const isBuilt = await logged({
    command: process.execPath,
    args: [path.join("dist", "cli", "main.js"), "build", "--root", root, "--ide", tools.ide],
    log: buildLog,
    environment: BUILD_ENVIRONMENT
  });
  const [zip] = existsSync(distributions) ? globSync("*.zip", { cwd: distributions }) : [];
  const isZipMissing = !isBuilt || zip === undefined;
  if (isZipMissing) {
    return {
      reason: "build failed",
      log: buildLog
    };
  }

  const verifyLog = path.join(folder, "verify.log");
  const isRun = await logged({
    command: tools.java,
    args: [
      VERIFIER_HEAP,
      `-Dplugin.verifier.home.dir=${path.join(folder, "verifier-home")}`,
      "-jar",
      tools.jar,
      "check-plugin",
      path.join(distributions, zip),
      tools.ide,
      "-offline",
      "-verification-reports-dir",
      path.join(folder, "report")
    ],
    log: verifyLog
  });
  // The verifier exits with 0 whatever it finds: its verdict line is what says
  const verdict = VERDICT.exec(readFileSync(verifyLog, "utf8").replaceAll("\r", ""))?.[1];
  const isAccepted = isRun && verdict?.startsWith("Compatible") === true && !verdict.includes("internal API");
  return isAccepted
    ? undefined
    : {
        reason: verdict ?? "the verifier gave no verdict",
        log: verifyLog
      };
}

function seconds(since: number) {
  return `${Math.round((Date.now() - since) / MS_PER_SECOND)}s`;
}

function jobCount({ requested, examples }: { requested: string | undefined; examples: number }) {
  const fitting = Math.min(Math.floor(availableParallelism() / JOB_CORES), Math.floor(freemem() / JOB_BYTES));
  const wanted = requested === undefined ? fitting : Number(requested);
  return Math.max(1, Math.min(wanted || 1, examples));
}

function selected({ names, since }: { names: string[]; since: string | undefined }) {
  const examples = exampleNames(REPOSITORY);
  const unknown = names.filter(name => !examples.includes(name));
  if (unknown.length > 0) {
    throw new Error(`no example ${unknown.join(", ")}: pass some of ${examples.join(", ")}`);
  }

  if (names.length > 0) {
    return names;
  }

  return since === undefined
    ? examples
    : affectedExamples({
        files: changedSince(since),
        examples
      });
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      changed: {
        type: "boolean"
      },
      since: {
        type: "string"
      },
      jobs: {
        type: "string"
      },
      ide: {
        type: "string"
      }
    }
  });
  const queue = selected({
    names: positionals,
    since: values.since ?? (values.changed ? BASE_BRANCH : undefined)
  });
  if (queue.length === 0) {
    console.log("verify:examples: no example is affected");
    return;
  }

  const { home } = resolveIdeHome({ flag: values.ide });
  const tools = {
    ide: home,
    java: path.join(home, "jbr", "bin", "java"),
    jar: verifierJar()
  };
  const started = Date.now();
  for (const { label, command, args, cwd } of preparationSteps({ repository: REPOSITORY })) {
    console.log(`> ${label}`);
    const { status } = spawnSync(command, args, {
      cwd,
      stdio: "inherit"
    });
    if (status !== 0) {
      throw new Error(`cannot ${label}`);
    }
  }

  const total = queue.length;
  const jobs = jobCount({
    requested: values.jobs,
    examples: total
  });
  console.log(`verify:examples: ${total} examples, ${jobs} at a time`);
  const failed: string[] = [];
  async function work() {
    for (let name = queue.shift(); name !== undefined; name = queue.shift()) {
      const from = Date.now();
      const failure = await check({
        name,
        tools
      });
      console.log(`${failure === undefined ? "passed" : "FAILED"} ${name} ${seconds(from)}`);

      if (failure !== undefined) {
        failed.push(name);
        const tail = readFileSync(failure.log, "utf8").trimEnd().split("\n").slice(-FAILURE_LINES).join("\n");
        console.log(`${failure.reason}; the whole log is ${failure.log}\n${tail}`);
      }
    }
  }

  await Promise.all(Array.from({ length: jobs }, work));
  const summary = failed.length === 0 ? "every one passed" : `failed: ${failed.join(", ")}`;
  console.log(`verify:examples: ${total} examples in ${seconds(started)}, ${summary}`);
  process.exitCode = failed.length === 0 ? 0 : 1;
}

await main();
