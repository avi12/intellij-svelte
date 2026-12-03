import { z } from "zod";

/** `i18n` in the config: where the `chrome.i18n`-style catalogs are and what the IDE's bundle is called. */
export const i18nSchema = z.strictObject({
  /** The `default_locale`: the folder under `dir` every other locale falls back to. */
  defaultLocale: z.string().min(1).default("en"),
  /** The folder of `<locale>/messages.json` files, relative to the project. */
  dir: z.string().min(1).default("_locales"),
  /** The IDE message bundle the build writes (`messages/PluginBundle.properties`, `_he`...), as a resource name. */
  bundle: z.string().min(1).default("messages.PluginBundle")
});

/** The `i18n` option once checked. */
export type I18nConfig = z.infer<typeof i18nSchema>;
