import { z } from "zod";

/** Characters a shell reads as more than text, which make an argument need quotes. */
const NEEDS_QUOTES = /[\s"'`$&|;<>()^%!*?[\]{}#~\\]/u;

/** A command and its arguments, as a terminal types them into its shell. */
export const commandSchema = z
  .object({
    /** The program the shell runs (`claude`, `npm`): looked up on the `PATH`, aliases and launchers included. */
    command: z.string().min(1, 'command is the program to run, like "claude"').optional(),
    /** Its arguments; one that holds a space or a sign of the shell is put in double quotes (variables still expand). */
    args: z
      .array(
        z
          .string()
          .refine(
            arg => !arg.includes('"'),
            "an argument holds a double quote, which every shell escapes its own way: write it into command instead"
          )
      )
      .default([])
  })
  .refine(({ command, args }) => command !== undefined || args.length === 0, {
    message: 'args are given to a command: add command ("claude") or drop args',
    path: ["args"]
  });

/**
 * The line a terminal types to run a command: the command as written, then each argument, in double quotes when the
 * shell would read it as more than text (bash, zsh, fish, PowerShell and cmd all take a double-quoted word whole).
 *
 * @example
 *   commandLineOf({ command: "claude", args: ["--model", "opus 4"] }); // 'claude --model "opus 4"'
 *
 * @param options - The command and its arguments, as `commandSchema` parsed them.
 * @returns The line, or `undefined` with no command.
 */
export function commandLineOf({ command, args }: z.output<typeof commandSchema>) {
  if (command === undefined) {
    return undefined;
  }

  const words = args.map(arg => (arg === "" || NEEDS_QUOTES.test(arg) ? `"${arg}"` : arg));
  return [command, ...words].join(" ");
}
