import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { DEV_MANIFEST_ENV, DEV_MANIFEST_FILE, PUBLIC_ENV } from "#src/pipeline/host/host-contract.js";
import { PropertiesMessageType } from "#src/protocol/areas/platform/properties.js";
import { RuntimeMessageType } from "#src/protocol/areas/web/runtime/runtime.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

import {
  ExtensionInstallType,
  OnInstalledReason,
  PluginChange,
  ProxyMode,
  ProxyScheme,
  UserIdleState
} from "./enums.ts";
import { IdleDetector } from "./environment/idle-detector.ts";
import { addEventListener, removeEventListener } from "./environment/page-hide.ts";
import { userAgentData } from "./environment/user-agent-data.ts";
import type { InstalledDetails } from "./lifecycle.ts";
import { management } from "./management.ts";
import { proxy } from "./proxy.ts";
import { runtime } from "./runtime.ts";

test("runtime says which plugin runs and where its public files are", async () => {
  process.env[PUBLIC_ENV] = path.resolve("public");
  const ide = await createFakeIde();
  ide.setPlugin({ version: "2.0.0" });
  assert.equal(runtime.id, "com.example.plugin");
  assert.equal(runtime.getManifest().version, "2.0.0");
  assert.equal(fileURLToPath(runtime.getURL("/page/index.html")), path.resolve("public", "page", "index.html"));
  assert.throws(() => runtime.getURL("../secret"), /outside the public folder/u);
  await runtime.openOptionsPage();
  await runtime.setUninstallURL("https://example.com/bye");
  await runtime.setUninstallURL("");
  await assert.rejects(runtime.setUninstallURL("file:///etc/passwd"), /http or https/u);
  assert.deepEqual(ide.uninstallUrls, ["https://example.com/bye", null]);
  ide.setOptionsPage(false);
  await assert.rejects(runtime.openOptionsPage(), /settings\.svelte/u);
  await ide.stop();
});

test("onInstalled says install, then update, and nothing for the same version", async () => {
  const properties = new Map<string, string>();

  async function run(version: string) {
    const ide = await createFakeIde();
    ide.setPlugin({ version });
    ide.answer(PropertiesMessageType.READ_PROPERTY, ({ data: { key } }) => properties.get(key) ?? null);
    ide.answer(PropertiesMessageType.WRITE_PROPERTY, ({ data: { key, value } }) => {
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

test("onSuspend runs when the IDE closes the plugin, before pagehide, and waits for its promise", async () => {
  const ide = await createFakeIde();
  const ran: string[] = [];
  const saved = Promise.withResolvers<void>();
  runtime.onSuspend.addListener(async () => {
    await saved.promise;
    ran.push("suspend");
  });
  addEventListener("pagehide", () => ran.push("pagehide"));
  await ide.close();
  assert.deepEqual(ran, []);
  saved.resolve();
  await ide.settle();
  await ide.settle();
  assert.deepEqual(ran, ["suspend", "pagehide"]);
});

test("onSuspend does not run when the plugin stops for a re-run", async () => {
  const ide = await createFakeIde();
  const ran: string[] = [];
  runtime.onSuspend.addListener(() => ran.push("suspend"));
  await ide.stop();
  assert.deepEqual(ran, []);
});

test("userAgentData names the system and, when asked, the processor", async () => {
  const values = await userAgentData.getHighEntropyValues(["bitness"]);
  assert.equal(values.platform, userAgentData.platform);
  assert.equal("architecture" in values, false);
});

test("a development run answers with the manifest as last edited", async context => {
  const folder = mkdtempSync(path.join(tmpdir(), "manifest-"));
  const file = path.join(folder, DEV_MANIFEST_FILE);

  function edit(version: string) {
    const manifest = {
      id: "com.example.edited",
      name: "Edited",
      version,
      description: "<p>New words</p>",
      vendor: "Someone"
    };
    writeFileSync(file, JSON.stringify(manifest));
  }

  context.after(() => {
    delete process.env[DEV_MANIFEST_ENV];
    rmSync(folder, {
      recursive: true,
      force: true
    });
  });
  const ide = await createFakeIde();
  edit("3.0.0");
  process.env[DEV_MANIFEST_ENV] = file;
  assert.equal(runtime.id, "com.example.edited");
  assert.deepEqual(runtime.getManifest(), {
    name: "Edited",
    version: "3.0.0",
    description: "New words"
  });
  edit("3.1.0");
  assert.equal(runtime.getManifest().version, "3.1.0");
  const { version, vendor } = await management.getSelf();
  assert.deepEqual([version, vendor], ["3.1.0", "Someone"]);
  await ide.stop();
});

test("management.getSelf is the running plugin", async () => {
  const ide = await createFakeIde();
  ide.setPlugin({ isDevelopment: true });
  const self = await management.getSelf();
  assert.equal(self.id, "com.example.plugin");
  assert.equal(self.installType, ExtensionInstallType.DEVELOPMENT);
  await ide.stop();
});

test("management's events tell what the host saw, and get and getAll say why they cannot", async () => {
  const ide = await createFakeIde();
  const plugin = {
    id: "org.example.other",
    name: "Other",
    version: "1.0",
    description: "",
    vendor: "Example",
    enabled: true,
    installType: ExtensionInstallType.NORMAL
  };
  const seen: string[] = [];
  management.onInstalled.addListener(({ name }) => seen.push(`installed ${name}`));
  management.onUninstalled.addListener(id => seen.push(`uninstalled ${id}`));
  await ide.host.sendMessage(RuntimeMessageType.PLUGIN_CHANGED, {
    change: PluginChange.INSTALLED,
    plugin
  });
  await ide.host.sendMessage(RuntimeMessageType.PLUGIN_CHANGED, {
    change: PluginChange.UNINSTALLED,
    plugin
  });
  assert.deepEqual(seen, ["installed Other", "uninstalled org.example.other"]);
  await assert.rejects(management.getAll(), /keeps its plugin list internal/u);
  await assert.rejects(management.get(plugin.id), /org\.example\.other/u);
  assert.deepEqual(ide.pluginWatches, [true]);
  await ide.stop();
  assert.deepEqual(ide.pluginWatches, [true, false]);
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
