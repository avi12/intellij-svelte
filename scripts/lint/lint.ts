import { spawn } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";

import { javaRelease } from "#src/pipeline/environment/java-home.js";

// `bun run lint`: every check, whether or not another failed, so one run lists everything to fix, as in
// winui-svelte. The steps run side by side; each one's output is printed whole when it ends.

const ROOT = path.join(import.meta.dirname, "..", "..");
/** The Java releases both Gradle and detekt run on. */
const OLDEST_JAVA = 17;
const NEWEST_JAVA = 24;
// `gen:manifest --check` reads a metadata model dumped from a real IDE, which a CI runner does not have.
const IS_CI = process.env["CI"] === "true";
const STEPS = ["check", "lint:rules", "fallow", ...(IS_CI ? [] : ["gen:manifest --check"]), "gen:web-types --check"];

function isUsableJava(home: string) {
  const version = javaRelease(home) ?? 0;
  return version >= OLDEST_JAVA && version <= NEWEST_JAVA;
}

/** `JAVA_HOME` when it will do, else a JDK that Gradle downloaded. */
function javaHome() {
  const downloaded = path.join(homedir(), ".gradle", "jdks");
  const candidates = [
    process.env["JAVA_HOME"] ?? "",
    ...(existsSync(downloaded) ? readdirSync(downloaded).map(name => path.join(downloaded, name)) : [])
  ];
  return candidates.find(isUsableJava);
}

function run({ step, env }: { step: string; env: NodeJS.ProcessEnv }) {
  const { promise, resolve } = Promise.withResolvers<boolean>();
  const child = spawn(`bun run ${step}`, {
    cwd: ROOT,
    env,
    shell: true
  });
  const chunks: Buffer[] = [];
  child.stdout.on("data", (chunk: Buffer) => chunks.push(chunk));
  child.stderr.on("data", (chunk: Buffer) => chunks.push(chunk));
  child.on("close", code => {
    const isPassing = code === 0;
    process.stdout.write(`\n==> ${step}: ${isPassing ? "passed" : "FAILED"}\n${Buffer.concat(chunks).toString()}`);
    resolve(isPassing);
  });
  return promise;
}

const home = javaHome();
if (home === undefined) {
  throw new Error(`the Kotlin checks need Java ${OLDEST_JAVA} to ${NEWEST_JAVA}: set JAVA_HOME to such a JDK`);
}

const pathName = Object.keys(process.env).find(name => name.toUpperCase() === "PATH") ?? "PATH";
const env = {
  ...process.env,
  JAVA_HOME: home,
  [pathName]: `${path.join(home, "bin")}${path.delimiter}${process.env[pathName] ?? ""}`
};
const results = await Promise.all(
  STEPS.map(async step => ({
    step,
    isPassing: await run({
      step,
      env
    })
  }))
);
const failed = results.filter(({ isPassing }) => !isPassing).map(({ step }) => step);
console.log(failed.length === 0 ? "\nlint: every step passed" : `\nlint: failed steps: ${failed.join(", ")}`);
process.exitCode = failed.length === 0 ? 0 : 1;
