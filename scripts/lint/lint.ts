import { spawn } from "node:child_process";
import path from "node:path";

// `bun run lint`: every check, whether or not another failed, so one run lists everything to fix, as in
// winui-svelte. The steps run side by side; each one's output is printed whole when it ends.

const ROOT = path.join(import.meta.dirname, "..", "..");
// `gen:manifest --check` reads a metadata model dumped from a real IDE, which a CI runner does not have.
const IS_CI = process.env["CI"] === "true";
const STEPS = ["check", "lint:rules", "fallow", ...(IS_CI ? [] : ["gen:manifest --check"]), "gen:web-types --check"];

function run(step: string) {
  const { promise, resolve } = Promise.withResolvers<boolean>();
  const child = spawn(`bun run ${step}`, {
    cwd: ROOT,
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

const results = await Promise.all(
  STEPS.map(async step => ({
    step,
    isPassing: await run(step)
  }))
);
const failed = results.filter(({ isPassing }) => !isPassing).map(({ step }) => step);
console.log(failed.length === 0 ? "\nlint: every step passed" : `\nlint: failed steps: ${failed.join(", ")}`);
process.exitCode = failed.length === 0 ? 0 : 1;
