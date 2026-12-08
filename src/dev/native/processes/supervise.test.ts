import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { superviseBinary } from "./supervise.ts";

const WAIT_FOR_INPUT_END = "process.stdin.resume()";

test("an edit of a crate replaces the program once the one that runs is gone", async () => {
  const workspace = mkdtempSync(path.join(tmpdir(), "supervise-"));
  const binary = path.join(workspace, "target", "release", "program");
  const crates = path.join(workspace, "tooling", "crates");
  mkdirSync(path.dirname(binary), { recursive: true });
  mkdirSync(crates, { recursive: true });
  writeFileSync(binary, "");

  const events: string[] = [];
  const replaced = Promise.withResolvers<undefined>();
  const programs = superviseBinary({
    name: "program",
    binary,
    start({ isReplacement }) {
      events.push(isReplacement ? "start replacement" : "start");
      const program = spawn(process.execPath, ["-e", WAIT_FOR_INPUT_END], { stdio: ["pipe", "ignore", "ignore"] });
      program.on("exit", () => events.push("exit"));
      return program;
    },
    retire: program => program.stdin?.end(),
    isExclusive: true,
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
  await replaced.promise;
  assert.deepEqual(events, ["start", "exit", "start replacement"]);
  programs.stop();
});
