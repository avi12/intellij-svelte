import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { superviseBinary } from "./supervise.ts";

const WAIT_FOR_INPUT_END = "process.stdin.resume()";

test("an edit of a crate starts a new program and ends the one that runs", async () => {
  const workspace = mkdtempSync(path.join(tmpdir(), "supervise-"));
  const binary = path.join(workspace, "target", "release", "program");
  const crates = path.join(workspace, "tooling", "crates");
  mkdirSync(path.dirname(binary), { recursive: true });
  mkdirSync(crates, { recursive: true });
  writeFileSync(binary, "");

  const events: string[] = [];
  const retired = Promise.withResolvers<undefined>();
  const replaced = Promise.withResolvers<undefined>();
  const programs = superviseBinary({
    name: "program",
    binary,
    start({ isReplacement }) {
      events.push(isReplacement ? "start replacement" : "start");
      const program = spawn(process.execPath, ["-e", WAIT_FOR_INPUT_END], { stdio: ["pipe", "ignore", "ignore"] });
      if (!isReplacement) {
        program.on("exit", () => {
          events.push("exit");
          retired.resolve(undefined);
        });
      }

      return program;
    },
    retire: program => program.stdin?.end(),
    onReplaced: () => replaced.resolve(undefined),
    onExit: () => events.push("ended on its own"),
    isWatched: true,
    workspace,
    async build() {
      const later = new Date(Date.now() + 60_000);
      utimesSync(binary, later, later);
      return true;
    }
  });
  writeFileSync(path.join(crates, "lib.rs"), "");
  await Promise.all([replaced.promise, retired.promise]);
  assert.deepEqual(events, ["start", "start replacement", "exit"]);
  programs.stop();
});

test("a program that ends on its own is started again in its place, taking over", async () => {
  const workspace = mkdtempSync(path.join(tmpdir(), "supervise-"));
  const binary = path.join(workspace, "target", "release", "program");
  mkdirSync(path.dirname(binary), { recursive: true });
  writeFileSync(binary, "");

  const events: string[] = [];
  const replaced = Promise.withResolvers<undefined>();
  const programs = superviseBinary({
    name: "program",
    binary,
    start({ isReplacement }) {
      events.push(isReplacement ? "start replacement" : "start");
      const script = isReplacement ? WAIT_FOR_INPUT_END : "process.exit(3)";
      return spawn(process.execPath, ["-e", script], { stdio: ["pipe", "ignore", "ignore"] });
    },
    retire: program => program.stdin?.end(),
    onReplaced: () => replaced.resolve(undefined),
    onExit: code => events.push(`ended on its own (${code})`),
    isWatched: false,
    workspace
  });
  await replaced.promise;
  assert.deepEqual(events, ["start", "ended on its own (3)", "start replacement"]);
  programs.stop();
});
