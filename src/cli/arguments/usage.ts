import { Command } from "./command.ts";
import { type OptionName, OPTIONS, type OptionSpec } from "./options.ts";

/** What each command is called in the usage, what it does and which options it takes (the options say the rest). */
const COMMAND_HELP = [
  {
    command: Command.DEV,
    summary: "keep the plugin installed in your own IDE current; edits to its source show without a restart",
    options: ["attach", "sandbox", "open", "no-hot-fields"]
  },
  {
    command: Command.TEST,
    summary: "run the plugin's .ide-test.ts files in a sandbox IDE",
    options: ["open", "watch"]
  },
  {
    command: Command.BUILD,
    summary: "build the plugin as the IDE loads it, without a zip",
    options: []
  },
  {
    command: Command.ZIP,
    summary: "build the plugin zip (in <outDir>/host/build/distributions)",
    options: []
  },
  {
    command: Command.CHECK,
    summary: "build the plugin and verify it against the IDEs it supports",
    options: []
  },
  {
    command: Command.PREPARE,
    summary: "only generate the host project and the bundle",
    options: []
  },
  {
    command: Command.SIGN,
    summary:
      "sign the built zip into <name>-signed.zip, with CERTIFICATE_CHAIN and PRIVATE_KEY (or *_FILE), PRIVATE_KEY_PASSWORD",
    options: ["zip", "dry-run", "signer"]
  },
  {
    command: Command.SUBMIT,
    summary:
      "upload the zip to JetBrains Marketplace with PUBLISH_TOKEN, signing it first when the signing variables are set",
    options: ["zip", "dry-run", "channel", "hidden", "host", "signer"]
  },
  {
    command: Command.PROBLEMS,
    summary:
      "print what `dev` could not apply (build errors, held swaps, crashes) and still stands, for a coding agent to read",
    options: ["follow", "json", "all", "since"]
  },
  {
    command: Command.STATUS,
    summary: "print whether `dev` is alive, what the host and agent are, the last swap and what waits",
    options: ["json", "all"]
  },
  {
    command: Command.FETCH,
    summary: "download this machine's dev servers now (they are otherwise fetched on first need), for a CI cache",
    options: ["target"]
  },
  {
    command: Command.METADATA,
    summary: "read the IDE's extension points and types into its model, and print the census",
    options: []
  }
] as const satisfies readonly {
  command: string;
  summary: string;
  options: readonly OptionName[];
}[];

/** The options every command takes. */
const EVERY_COMMAND = ["help", "root", "ide"] as const satisfies readonly OptionName[];

const NAME_WIDTH = 8;
const INDENT = " ".repeat(NAME_WIDTH + 3);

/** `--ide <IDE folder>: what it does`, from the option's declaration. */
function optionLine(name: OptionName) {
  const { description = "", value }: OptionSpec = OPTIONS[name];
  const placeholder = value === undefined ? "" : ` <${value}>`;
  return `${INDENT}--${name}${placeholder}: ${description}`;
}

/** The usage text: generated from the commands above and the options' own declarations. */
export const USAGE = [
  "intellij-svelte init <name>     a new plugin in ./<name>, then `cd <name>` and install",
  "intellij-svelte <command> [--root <folder>] [--ide <IDE folder>]",
  ...EVERY_COMMAND.map(optionLine),
  ...COMMAND_HELP.flatMap(({ command, summary, options }) => [
    `  ${command.padEnd(NAME_WIDTH)} ${summary}`,
    ...options.map(optionLine)
  ]),
  "The IDE to build against and run is found for you (WebStorm or IntelliJ IDEA, newest); pin one with --ide or INTELLIJ_SVELTE_IDE_HOME; with none installed, the pinned WebStorm is downloaded (INTELLIJ_SVELTE_IDE_CACHE moves it, INTELLIJ_SVELTE_IDE_DISCOVERY=off skips the installed ones)"
].join("\n");
