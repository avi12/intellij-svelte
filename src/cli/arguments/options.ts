/** How `parseArgs` reads an option, and how the usage text describes it: the one place an option is declared. */
export interface OptionSpec {
  type: "boolean" | "string";
  short?: string;
  multiple?: boolean;
  default?: boolean | string;
  /** What a value is called in the usage (`--ide <IDE folder>`); only a string option has one. */
  value?: string;
  /** What the option does, for the usage; left out for an option the dev loop passes itself. */
  description?: string;
}

/**
 * Every option of the command line, by name. `readArguments` reads the command line with it and the usage text is
 * generated from it, so an option has one declaration; `COMMAND_OPTIONS` says which command lists it.
 */
export const OPTIONS = {
  help: {
    type: "boolean",
    short: "h",
    default: false,
    description: "this text"
  },
  root: {
    type: "string",
    default: process.cwd(),
    value: "folder",
    description: "the plugin's folder"
  },
  ide: {
    type: "string",
    value: "IDE folder",
    description: "the IDE to build against and run, instead of the one found"
  },
  attach: {
    type: "string",
    value: "plugins folder",
    description: "the plugins folder to install into, instead of the one found for your own IDE"
  },
  sandbox: {
    type: "boolean",
    default: false,
    description: "run a sandbox IDE with the plugin instead"
  },
  open: {
    type: "string",
    value: "project folder",
    description:
      "the project the sandbox opens (with `dev --sandbox`) or `test` opens, instead of the plugin's own folder"
  },
  "no-hot-fields": {
    type: "boolean",
    default: false,
    description: "leave the host's classes as built; adding a field to one then waits for a restart"
  },
  watch: {
    type: "boolean",
    description: "keep the IDE open and run a file's tests again as it is edited"
  },
  zip: {
    type: "string",
    value: "file",
    description: "the zip to sign or upload, instead of the built one; `submit` uploads it as it is"
  },
  "dry-run": {
    type: "boolean",
    default: false,
    description: "check everything and say what would happen, without running Java or the network"
  },
  channel: {
    type: "string",
    value: "name",
    description: "stable (default), eap, beta, alpha or nightly"
  },
  hidden: {
    type: "boolean",
    description: "keep the update hidden after approval"
  },
  host: {
    type: "string",
    value: "url",
    description: "another Marketplace address"
  },
  signer: {
    type: "string",
    value: "jar",
    description: "a marketplace-zip-signer-cli.jar of your own, instead of the downloaded one"
  },
  target: {
    type: "string",
    multiple: true,
    value: "platform-arch",
    description: "another platform's binaries (repeat it, a comma list, or all); default INTELLIJ_SVELTE_TARGET"
  },
  follow: {
    type: "boolean",
    default: false,
    description: "keep printing new problems"
  },
  json: {
    type: "boolean",
    default: false,
    description: "one JSON line each"
  },
  all: {
    type: "boolean",
    default: false,
    description: "every plugin on this machine"
  },
  since: {
    type: "string",
    value: "time",
    description: "only those raised at or after an ISO time such as 2026-01-31T10:00:00Z"
  },
  // The dev loop's own: it runs `prepare` with these, so they are not in the usage.
  dev: {
    type: "boolean",
    default: false
  },
  report: {
    type: "string"
  }
} as const satisfies Record<string, OptionSpec>;

/** The name of an option. */
export type OptionName = keyof typeof OPTIONS;
