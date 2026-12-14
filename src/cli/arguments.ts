import { parseArgs } from "node:util";

import { isNodeError } from "#src/lib/errors.js";

/** What the CLI does: each command prepares the host project, and all but `prepare` hand it to Gradle. */
export const Command = {
  INIT: "init",
  /** Before the rename to `init`; still runs, and says so. */
  CREATE: "create",
  PREPARE: "prepare",
  BUILD: "build",
  ZIP: "zip",
  CHECK: "check",
  DEV: "dev",
  TEST: "test",
  METADATA: "metadata",
  PROBLEMS: "problems",
  STATUS: "status",
  FETCH: "fetch",
  SIGN: "sign",
  SUBMIT: "submit",
  /** Before the rename to `submit`; still runs, and says so. */
  PUBLISH: "publish"
} as const;

export const USAGE = [
  "intellij-svelte init <name>     a new plugin in ./<name>, then `cd <name>` and install",
  "intellij-svelte --help          this text",
  "intellij-svelte <command> [--root <folder>] [--ide <IDE folder>]",
  "  dev      keep the plugin installed in your own IDE current; edits to its source show without a restart",
  "           --attach <plugins folder>: the plugins folder to install into, instead of the one found",
  "           --sandbox: run a sandbox IDE with the plugin instead",
  "           --open <project folder>: with --sandbox, the project it opens, instead of the plugin's own folder",
  "           --no-hot-fields: leave the host's classes as built; adding a field to one then waits for a restart",
  "  test     run the plugin's .ide-test.ts files in a sandbox IDE (--open <project folder>: the project it opens)",
  "           --watch: keep the IDE open and run a file's tests again as it is edited",
  "  build    build the plugin as the IDE loads it, without a zip",
  "  zip      build the plugin zip (in <outDir>/host/build/distributions)",
  "  check    build the plugin and verify it against the IDEs it supports",
  "  prepare  only generate the host project and the bundle",
  "  sign     sign the built zip into <name>-signed.zip, with CERTIFICATE_CHAIN and PRIVATE_KEY (or *_FILE), PRIVATE_KEY_PASSWORD",
  "  submit   upload the zip to JetBrains Marketplace with PUBLISH_TOKEN, signing it first when the signing variables are set",
  "           --zip <file>: the zip to sign or upload, instead of the built one; submit uploads it as it is",
  "           --dry-run: check everything and say what would happen, without running Java or the network",
  "           --channel <name>: stable (default), eap, beta, alpha or nightly",
  "           --hidden: keep the update hidden after approval",
  "           --host <url>: another Marketplace address",
  "           --signer <jar>: a marketplace-zip-signer-cli.jar of your own, instead of the downloaded one",
  "  problems print what `dev` could not apply (build errors, held swaps, crashes) and still stands, for a coding agent to read",
  "           --follow: keep printing new problems; --json: one JSON line each; --all: every plugin on this machine;",
  "           --since <time>: only those raised at or after an ISO time such as 2026-01-31T10:00:00Z",
  "  status   print whether `dev` is alive, what the host and agent are, the last swap and what waits (--json, --all)",
  "  fetch    download this machine's dev servers now (they are otherwise fetched on first need), for a CI cache",
  "           --target <platform-arch>: another platform's (repeat it, a comma list, or all); default INTELLIJ_SVELTE_TARGET",
  "  metadata read the IDE's extension points and types into its model, and print the census",
  "The IDE to build against and run is found for you (WebStorm or IntelliJ IDEA, newest); pin one with --ide or INTELLIJ_SVELTE_IDE_HOME"
].join("\n");

/** The start of the `code` `parseArgs` throws with for an option it does not know or a value it lacks. */
const ARGUMENT_ERROR = "ERR_PARSE_ARGS_";

/** The command line, or nothing after printing what was wrong with it and the usage. */
export function readArguments() {
  try {
    return parseArgs({
      allowPositionals: true,
      options: {
        help: {
          type: "boolean",
          short: "h",
          default: false
        },
        root: {
          type: "string",
          default: process.cwd()
        },
        ide: {
          type: "string"
        },
        // The plugins folder `dev` installs into, in place of the one found for the developer's own IDE.
        attach: {
          type: "string"
        },
        // Runs `dev` in a sandbox IDE instead of the developer's own.
        sandbox: {
          type: "boolean",
          default: false
        },
        // Turns off the rewrite of the host's classes that lets `dev` add fields to living objects.
        "no-hot-fields": {
          type: "boolean",
          default: false
        },
        // Keeps the IDE of `test` open and reruns tests as they are edited.
        watch: {
          type: "boolean"
        },
        // The project the sandbox of `dev` opens, to try the plugin on.
        open: {
          type: "string"
        },
        // What the dev loop runs `prepare` with to generate the host again: the plugin runs from source, no bundle is written.
        dev: {
          type: "boolean",
          default: false
        },
        zip: {
          type: "string"
        },
        "dry-run": {
          type: "boolean",
          default: false
        },
        channel: {
          type: "string"
        },
        hidden: {
          type: "boolean"
        },
        host: {
          type: "string"
        },
        // `fetch`: the platforms whose binaries to download (`linux-x64`, a comma list, or `all`)
        target: {
          type: "string",
          multiple: true
        },
        signer: {
          type: "string"
        },
        // `problems`: keep printing, print JSON lines, read the machine's feed, and from when.
        follow: {
          type: "boolean",
          default: false
        },
        json: {
          type: "boolean",
          default: false
        },
        all: {
          type: "boolean",
          default: false
        },
        since: {
          type: "string"
        },
        // The dev loop's own: the file to write what was prepared into (`dev-report.ts`).
        report: {
          type: "string"
        }
      }
    });
  } catch (error) {
    const isArgumentError = isNodeError(error) && error.code.startsWith(ARGUMENT_ERROR);
    if (!isArgumentError) {
      throw error;
    }

    console.error(`${error.message}\n\n${USAGE}`);
    process.exitCode = 1;
    return undefined;
  }
}

/** A command line that parsed. */
export type Arguments = NonNullable<ReturnType<typeof readArguments>>;
