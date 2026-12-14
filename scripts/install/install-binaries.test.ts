import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";

import { binariesDirectory, BinaryVariable, installBinaries, parseTargets, selectTarget } from "./install-binaries.mjs";

const VERSION = "1.2.3";
const TARGET = "linux-x64";
const FILE = `intellij-svelte-${TARGET}-${VERSION}.tgz`;
const NOT_FOUND = 404;
const folder = mkdtempSync(path.join(tmpdir(), "install-binaries-"));
after(() =>
  rmSync(folder, {
    recursive: true,
    force: true
  })
);

const assets = path.join(folder, "assets");
mkdirSync(path.join(folder, "staging"), { recursive: true });
writeFileSync(path.join(folder, "staging", "svelte-hot"), "server");
mkdirSync(assets);
execFileSync("tar", ["-czf", path.join("..", "assets", FILE), "svelte-hot"], { cwd: path.join(folder, "staging") });
const archive = readFileSync(path.join(assets, FILE));
const SHA256 = createHash("sha256").update(archive).digest("hex");

function packageWith(sha256 = SHA256) {
  const directory = mkdtempSync(path.join(folder, "package-"));
  writeFileSync(
    path.join(directory, "binaries.json"),
    JSON.stringify({
      version: VERSION,
      assets: {
        [TARGET]: {
          file: FILE,
          sha256,
          size: archive.length
        }
      }
    })
  );
  return directory;
}

function install({ packageDirectory, env }: { packageDirectory: string; env: NodeJS.ProcessEnv }) {
  return installBinaries({
    packageDirectory,
    env,
    platform: "linux",
    arch: "x64",
    isMusl: false,
    log: () => undefined
  });
}

test("picks the machine's target, and refuses musl and a target the release lacks", () => {
  assert.equal(
    selectTarget({
      platform: "darwin",
      arch: "arm64",
      targets: ["darwin-arm64"]
    }),
    "darwin-arm64"
  );
  assert.throws(
    () =>
      selectTarget({
        platform: "linux",
        arch: "x64",
        isMusl: true,
        targets: [TARGET]
      }),
    /musl/u
  );
  assert.throws(
    () =>
      selectTarget({
        platform: "freebsd",
        arch: "x64",
        targets: [TARGET]
      }),
    /freebsd-x64/u
  );
});

test("installs from a folder of prefetched archives, then skips what is installed", async () => {
  const packageDirectory = packageWith();
  const env = { [BinaryVariable.DIRECTORY]: assets };
  assert.deepEqual(
    await install({
      packageDirectory,
      env
    }),
    {
      target: TARGET,
      isInstalled: true,
      directory: path.join(packageDirectory, "bin", TARGET)
    }
  );
  assert.equal(readFileSync(path.join(packageDirectory, "bin", TARGET, "svelte-hot"), "utf8"), "server");
  assert.deepEqual(
    await install({
      packageDirectory,
      env: {}
    }),
    {
      target: TARGET,
      isInstalled: false,
      directory: path.join(packageDirectory, "bin", TARGET)
    }
  );
});

test("downloads from the mirror", async () => {
  const server = createServer((request, response) => {
    if (request.url !== `/v/${FILE}`) {
      response.writeHead(NOT_FOUND).end();
      return;
    }

    response.end(archive);
  });
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  after(() => server.close());
  const address = server.address();
  assert.ok(typeof address === "object" && address !== null);
  const { port } = address;
  const packageDirectory = packageWith();
  const env = { [BinaryVariable.MIRROR]: `http://127.0.0.1:${port}/v/` };
  assert.deepEqual(
    await install({
      packageDirectory,
      env
    }),
    {
      target: TARGET,
      isInstalled: true,
      directory: path.join(packageDirectory, "bin", TARGET)
    }
  );
  assert.ok(existsSync(path.join(packageDirectory, "bin", TARGET, "svelte-hot")));
});

test("refuses an archive whose checksum differs and leaves nothing behind", async () => {
  const packageDirectory = packageWith("0".repeat(SHA256.length));
  await assert.rejects(
    install({
      packageDirectory,
      env: {
        [BinaryVariable.DIRECTORY]: assets
      }
    }),
    /checksum/u
  );
  assert.deepEqual(readdirSync(path.join(packageDirectory, "bin")), []);
});

test("does nothing in a clone, which has no binaries.json", async () => {
  assert.equal(
    await install({
      packageDirectory: mkdtempSync(path.join(folder, "clone-")),
      env: {}
    }),
    undefined
  );
});

test("keeps the binaries in the home folder when the package's folder cannot be written", () => {
  const packageDirectory = path.join(folder, "a-file");
  writeFileSync(packageDirectory, "");
  assert.equal(
    binariesDirectory({
      packageDirectory,
      version: VERSION,
      target: TARGET,
      home: folder
    }),
    path.join(folder, ".intellij-svelte", "bin", VERSION, TARGET)
  );
});

test("reads --target as repeated values, comma lists or all, and refuses an unknown one", () => {
  const targets = ["linux-x64", "darwin-arm64", "win32-x64"];
  assert.deepEqual(
    parseTargets({
      values: ["linux-x64", "darwin-arm64,win32-x64", "linux-x64"],
      targets
    }),
    targets
  );
  assert.deepEqual(
    parseTargets({
      values: ["all"],
      targets
    }),
    targets
  );
  assert.throws(
    () =>
      parseTargets({
        values: ["linux-ia32"],
        targets
      }),
    /linux-ia32.*linux-x64, darwin-arm64, win32-x64/u
  );
});

test("INTELLIJ_SVELTE_TARGET installs another platform's binaries into their own folder", async () => {
  const packageDirectory = packageWith();
  const installed = await installBinaries({
    packageDirectory,
    env: {
      [BinaryVariable.DIRECTORY]: assets,
      [BinaryVariable.TARGET]: TARGET
    },
    platform: "win32",
    arch: "arm64",
    log: () => undefined
  });
  assert.equal(installed?.directory, path.join(packageDirectory, "bin", TARGET));
});
