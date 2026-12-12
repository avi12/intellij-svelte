import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

/** The properties that decide which Gradle daemon serves a build. */
const DAEMON_KEYS = ["org.gradle.jvmargs", "org.gradle.daemon.idletimeout", "kotlin.compiler.execution.strategy"];

function daemonLines(file: string) {
  const lines = readFileSync(new URL(file, import.meta.url), "utf8").split(/\r?\n/u);
  return DAEMON_KEYS.map(key => lines.find(line => line.startsWith(`${key}=`)));
}

test("the host and the metadata dumper define one Gradle daemon, so one daemon per Java serves both", () => {
  const host = daemonLines("../../../host/gradle.properties");
  const dumper = daemonLines("../../../tooling/metadata/gradle.properties");
  assert.ok(host.every(line => line !== undefined));
  assert.deepEqual(dumper, host);
});
