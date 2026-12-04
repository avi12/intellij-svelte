import { z } from "zod";

/** The variable in which the host tells the app which plugin it runs in: mirrors `RuntimeEnvironment.kt`. */
export const PLUGIN_ENV = "INTELLIJ_SVELTE_PLUGIN";

const pluginInfoSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  version: z.string(),
  description: z.string(),
  vendor: z.string(),
  /** Whether this is a `dev` run. */
  isDevelopment: z.boolean(),
  /** Tells one run of the IDE from the next. */
  ideSession: z.string()
});

/** What the host says about the plugin it started. */
export type PluginInfo = z.infer<typeof pluginInfoSchema>;

interface ReadInfo {
  text: string;
  info: PluginInfo;
}

let read: ReadInfo | undefined;

/** The plugin the app runs in, as the IDE loaded it; parsed once. */
export function pluginInfo() {
  const text = process.env[PLUGIN_ENV];
  if (text === undefined) {
    throw new Error(`${PLUGIN_ENV} is not set: runtime and management.getSelf work in an app the IDE started`);
  }

  if (read?.text !== text) {
    read = {
      text,
      info: pluginInfoSchema.parse(JSON.parse(text))
    };
  }

  return read.info;
}
