// Runs JetBrains' marketplace-zip-signer, downloaded once at a pinned version and checked against its digest.

import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import path from "node:path";

import { tryResolveIdeHome } from "#src/pipeline/environment/ide-home.js";
import { gradleJavaHome } from "#src/pipeline/environment/java-home.js";

import type { Pem, Signing } from "./credentials.ts";

const SIGNER_VERSION = "0.1.45";
const SIGNER_NAME = "marketplace-zip-signer-cli.jar";
const SIGNER_URL = `https://github.com/JetBrains/marketplace-zip-signer/releases/download/${SIGNER_VERSION}/${SIGNER_NAME}`;
const SIGNER_SHA256 = "fc48b8a4165907e8164fc2a1256ed0d0fe6f7b25acb33ac48660ab13e7f64bb8";
const CACHED_SIGNER = path.join(homedir(), ".intellij-svelte", "tools", `${SIGNER_VERSION}-${SIGNER_NAME}`);
/** Only the user may read a key written out for the signer. */
const OWNER_ONLY = 0o600;

async function downloadSigner() {
  if (existsSync(CACHED_SIGNER)) {
    return CACHED_SIGNER;
  }

  console.log(`Downloading ${SIGNER_URL}`);
  const response = await fetch(SIGNER_URL);
  const bytes = response.ok ? Buffer.from(await response.arrayBuffer()) : undefined;
  const digest = bytes === undefined ? undefined : createHash("sha256").update(bytes).digest("hex");
  const isUntrusted = bytes === undefined || digest !== SIGNER_SHA256;
  if (isUntrusted) {
    throw new Error(`Could not download the signer from ${SIGNER_URL}. Download it yourself and pass --signer <jar>.`);
  }

  mkdirSync(path.dirname(CACHED_SIGNER), { recursive: true });
  const partial = `${CACHED_SIGNER}.${process.pid}`;
  writeFileSync(partial, bytes);
  renameSync(partial, CACHED_SIGNER);
  return CACHED_SIGNER;
}

/** `JAVA_HOME` when it is new enough, else the IDE's own Java, else the `java` on the PATH. */
function javaCommand(ide: string | undefined) {
  const current = process.env["JAVA_HOME"];
  const home =
    gradleJavaHome({
      javaHome: current,
      ideHome: tryResolveIdeHome(ide)?.home
    }) ?? current;
  return home === undefined ? "java" : path.join(home, "bin", "java");
}

/**
 * Signs a plugin zip.
 *
 * @param options - The zips, the key and certificate, and optionally a signer jar and an IDE whose Java runs it.
 * @returns A promise that rejects when Java or the signer fails.
 * @example
 *   await signZip({ input: "todo.zip", output: "todo-signed.zip", signing, jar: undefined, ide: undefined });
 */
export async function signZip({
  input,
  output,
  signing,
  jar,
  ide
}: {
  input: string;
  output: string;
  signing: Signing;
  jar: string | undefined;
  ide: string | undefined;
}) {
  const signer = jar ?? (await downloadSigner());
  const folder = mkdtempSync(path.join(tmpdir(), "intellij-svelte-sign-"));
  function pemFile({ pem, name }: { pem: Pem; name: string }) {
    if ("file" in pem) {
      return path.resolve(pem.file);
    }

    const file = path.join(folder, name);
    writeFileSync(file, pem.text, { mode: OWNER_ONLY });
    return file;
  }

  try {
    const keyFile = pemFile({
      pem: signing.privateKey,
      name: "private.pem"
    });
    const certificateFile = pemFile({
      pem: signing.certificateChain,
      name: "chain.crt"
    });
    const password = signing.password === undefined ? [] : ["-key-pass", signing.password];
    const files = ["-in", path.resolve(input), "-out", path.resolve(output)];
    const keys = ["-key-file", keyFile, "-cert-file", certificateFile, ...password];
    // As the IntelliJ Platform Gradle plugin does, the password goes to the signer as an argument.
    const commandLine = ["-jar", path.resolve(signer), "sign", ...files, ...keys];
    const run = spawnSync(javaCommand(ide), commandLine, { stdio: "inherit" });
    if (run.error !== undefined) {
      throw new Error(`Java did not start (${run.error.message}). Install Java 17 or newer and set JAVA_HOME to it.`);
    }

    if (run.status !== 0) {
      throw new Error(
        "The signer failed (see above). Check PRIVATE_KEY_PASSWORD, and that the certificate belongs to the key."
      );
    }
  } finally {
    rmSync(folder, {
      recursive: true,
      force: true
    });
  }
}
