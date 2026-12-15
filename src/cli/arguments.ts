import { parseArgs } from "node:util";

import { isNodeError } from "#src/lib/errors.js";

import { Command } from "./arguments/command.ts";
import { OPTIONS } from "./arguments/options.ts";
import { USAGE } from "./arguments/usage.ts";

export { Command, USAGE };

/** The start of the `code` `parseArgs` throws with for an option it does not know or a value it lacks. */
const ARGUMENT_ERROR = "ERR_PARSE_ARGS_";

/** The command line, or nothing after printing what was wrong with it and the usage. */
export function readArguments() {
  try {
    return parseArgs({
      allowPositionals: true,
      options: OPTIONS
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
