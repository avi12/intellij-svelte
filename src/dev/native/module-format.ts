/** The environment variable that picks how the runtime holds the plugin's modules; it wins over the config. */
export const MODULE_FORMAT_ENV = "INTELLIJ_SVELTE_MODULE_FORMAT";

/** How the plugin's modules are served and run. */
export const ModuleFormat = {
  /** Node imports each version by its URL, and never lets one go (`--module-format esm`). */
  ESM: "esm",
  /** Each version is a function that is called, so a replaced one can be freed (`--module-format function`). */
  FUNCTION: "function"
} as const;

/** What a run uses when neither the environment nor the config says. */
export const DEFAULT_MODULE_FORMAT = ModuleFormat.FUNCTION;

/**
 * The format this run uses, for the server's `--module-format` and the runtime's loader alike.
 *
 * @returns `esm` or `function`: the environment's, else the default.
 * @example
 *   const isFunction = moduleFormat() === ModuleFormat.FUNCTION;
 */
export function moduleFormat() {
  const value = process.env[MODULE_FORMAT_ENV];
  const isKnown = value === ModuleFormat.ESM || value === ModuleFormat.FUNCTION;
  if (!isKnown) {
    return DEFAULT_MODULE_FORMAT;
  }

  return value;
}

/**
 * Makes the config's choice the run's, unless the environment already chose.
 *
 * @param configured - The `moduleFormat` of the plugin's config, when it has one.
 * @example
 *   adoptConfiguredModuleFormat(ModuleFormat.ESM);
 */
export function adoptConfiguredModuleFormat(configured: string | undefined) {
  const isChosen = process.env[MODULE_FORMAT_ENV] !== undefined;
  if (configured !== undefined && !isChosen) {
    process.env[MODULE_FORMAT_ENV] = configured;
  }
}
