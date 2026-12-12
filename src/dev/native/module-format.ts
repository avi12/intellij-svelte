/** The environment variable that picks how the runtime holds the plugin's modules. */
export const MODULE_FORMAT_ENV = "INTELLIJ_SVELTE_MODULE_FORMAT";

/** How the plugin's modules are served and run. */
export const ModuleFormat = {
  /** Node imports each version by its URL, and never lets one go. */
  ESM: "esm",
  /** Each version is a function that is called, so a replaced one can be freed (`--module-format function`). */
  FUNCTION: "function"
} as const;

/**
 * The format this run uses, for the server's `--module-format` and the runtime's loader alike.
 *
 * @returns `function` when the environment asks for it, else `esm`.
 * @example
 *   const isFunction = moduleFormat() === ModuleFormat.FUNCTION;
 */
export function moduleFormat() {
  return process.env[MODULE_FORMAT_ENV] === ModuleFormat.FUNCTION ? ModuleFormat.FUNCTION : ModuleFormat.ESM;
}
