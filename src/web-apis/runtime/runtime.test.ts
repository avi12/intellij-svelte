import assert from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { PUBLIC_ENV } from "#src/pipeline/host/host-contract.js";
import { MessageType } from "#src/protocol/names/message-type.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

import { ExtensionInstallType, OnInstalledReason, ProxyMode, ProxyScheme, UserIdleState } from "./enums.ts";
import { IdleDetector } from "./idle-detector.ts";
import type { InstalledDetails } from "./lifecycle.ts";
import { management } from "./management.ts";
import { addEventListener, removeEventListener } from "./page-hide.ts";
import { proxy } from "./proxy.ts";
import { runtime } from "./runtime.ts";
import { userAgentData } from "./user-agent-data.ts";

test("runtime says which plugin runs and where its public files are", async () => {
  process.env[PUBLIC_ENV] = path.resolve("public");
  const ide = await createFakeIde();
  ide.setPlugin({ version: "2.0.0" });
  assert.equal(runtime.id, "com.example.plugin");
  assert.equal(runtime.getManifest().version, "2.0.0");
  assert.equal(fileURLToPath(runtime.getURL("/page/index.html")), path.resolve("public", "page", "index.html"));
  assert.throws(() => runtime.getURL("../secret"), /outside the public folder/u);
  await runtime.openOptionsPage();
  ide.setOptionsPage(false);
  await assert.rejects(runtime.openOptionsPage(), /settings\.svelte/u);
  await ide.stop();
});

test("onInstalled says install, then update, and nothing for the same version", async () => {
  const properties = new Map<string, string>();

  async function run(version: string) {
    const ide = await createFakeIde();
    ide.setPlugin({ version });
    ide.answer(MessageType.READ_PROPERTY, ({ data: { key } }) => properties.get(key) ?? null);
    ide.answer(MessageType.WRITE_PROPERTY, ({ data: { key, value } }) => {
      properties.set(key, value);
    });
    const seen: InstalledDetails[] = [];
    let startups = 0;
    runtime.onInstalled.addListener(details => seen.push(details));
    runtime.onStartup.addListener(() => startups++);
    await new Promise(resolve => setTimeout(resolve, 20));
    await ide.stop();
    return {
      seen,
      startups
    };
  }

  assert.deepEqual(await run("1.0.0"), {
    seen: [{ reason: OnInstalledReason.INSTALL }],
    startups: 1
  });
  assert.deepEqual(await run("1.0.0"), {
    seen: [],
    startups: 0
  });
  assert.deepEqual((await run("1.1.0")).seen, [
    {
      reason: OnInstalledReason.UPDATE,
      previousVersion: "1.0.0"
    }
  ]);
});

test("pagehide runs when the plugin stops, unless the listener was removed", async () => {
  const ide = await createFakeIde();
  const ran: string[] = [];
  function removed() {
    ran.push("removed");
  }

  addEventListener("pagehide", ({ type }) => ran.push(type));
  addEventListener("pagehide", removed);
  removeEventListener("pagehide", removed);
  await ide.stop();
  assert.deepEqual(ran, ["pagehide"]);
});

test("userAgentData names the system and, when asked, the processor", async () => {
  const values = await userAgentData.getHighEntropyValues(["bitness"]);
  assert.equal(values.platform, userAgentData.platform);
  assert.equal("architecture" in values, false);
});

test("management.getSelf is the running plugin", async () => {
  const ide = await createFakeIde();
  ide.setPlugin({ isDevelopment: true });
  const self = await management.getSelf();
  assert.equal(self.id, "com.example.plugin");
  assert.equal(self.installType, ExtensionInstallType.DEVELOPMENT);
  await ide.stop();
});

test("IdleDetector reports changes until its signal aborts", async () => {
  const ide = await createFakeIde();
  const detector = new IdleDetector();
  const states: (UserIdleState | null)[] = [];
  detector.addEventListener("change", () => states.push(detector.userState));
  await assert.rejects(detector.start({ threshold: 1 }), TypeError);

  const controller = new AbortController();
  await detector.start({ signal: controller.signal });
  await assert.rejects(detector.start(), { name: "InvalidStateError" });
  await ide.changeIdleState(UserIdleState.IDLE);
  controller.abort();
  await new Promise(resolve => setTimeout(resolve, 20));
  assert.equal(detector.userState, null);
  assert.deepEqual(states, [UserIdleState.ACTIVE, UserIdleState.IDLE]);
  assert.deepEqual(
    ide.idleWatches.map(({ threshold }) => threshold),
    [60_000, null]
  );
  await ide.stop();
});

test("proxy.settings.get answers in Chrome's shape", async () => {
  const ide = await createFakeIde();
  assert.deepEqual((await proxy.settings.get()).value, { mode: ProxyMode.DIRECT });
  ide.setProxy({
    mode: ProxyMode.FIXED_SERVERS,
    pacUrl: null,
    server: {
      scheme: ProxyScheme.HTTP,
      host: "proxy.local",
      port: 8080,
      bypassList: ["localhost"]
    }
  });
  assert.deepEqual((await proxy.settings.get()).value.rules, {
    singleProxy: {
      scheme: ProxyScheme.HTTP,
      host: "proxy.local",
      port: 8080
    },
    bypassList: ["localhost"]
  });
  await ide.stop();
});
