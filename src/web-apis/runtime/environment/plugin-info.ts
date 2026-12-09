import { readFileSync } from "node:fs";

import { z } from "zod";

import { i18n } from "#src/i18n/global.js";
import { DEV_MANIFEST_ENV } from "#src/pipeline/host/host-contract.js";

/** The variable in which the host tells the app which plugin it runs in: mirrors `RuntimeEnvironment.kt`. */
export const PLUGIN_ENV = "INTELLIJ_SVELTE_PLUGIN";

const pluginInfoSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  version: z.string(),
  description: z.string(),
  vendor: z.string(),
  /** Where the plugin keeps its data: a folder under the IDE's system directory. */
  dataPath: z.string().min(1),
  /** Whether this is a `dev` run. */
  isDevelopment: z.boolean(),
  /** Tells one run of the IDE from the next. */
  ideSession: z.string()
});

const manifestSchema = pluginInfoSchema.pick({
  id: true,
  name: true,
  version: true,
  description: true,
  vendor: true
});

/** The part of the plugin's description a development run reads from the project instead of the IDE. */
export type DevelopmentManifest = z.infer<typeof manifestSchema>;

/** The manifest as edited, in the words the IDE shows: messages resolved and the description without its tags. */
function editedManifest(text: string) {
  const { id, name, version, description, vendor } = manifestSchema.parse(JSON.parse(text));

  function localized(value: string) {
    return value.replaceAll(/__MSG_(\w+?)__/gu, (_, key: string) => i18n.getMessage(key));
  }

  return {
    id,
    name: localized(name),
    version,
    description: localized(description)
      .replaceAll(/<[^>]*>/gu, "")
      .trim(),
    vendor
  };
}

/** What the host says about the plugin it started. */
export type PluginInfo = z.infer<typeof pluginInfoSchema>;

interface ReadInfo {
  text: string;
  manifest: string | undefined;
  info: PluginInfo;
}

let read: ReadInfo | undefined;

/**
 * The plugin the app runs in, as the IDE loaded it; a development run puts the manifest as last edited over it.
 *
 * @example
 *   const { version } = pluginInfo();
 */
export function pluginInfo() {
  const text = process.env[PLUGIN_ENV];
  if (text === undefined) {
    throw new Error(`${PLUGIN_ENV} is not set: runtime and management.getSelf work in an app the IDE started`);
  }

  const file = process.env[DEV_MANIFEST_ENV];
  const manifest = file === undefined ? undefined : readFileSync(file, "utf8");
  const isSameText = read?.text === text;
  const isSameManifest = read?.manifest === manifest;
  const isCurrent = isSameText && isSameManifest;
  const current = isCurrent ? read : undefined;
  if (current) {
    return current.info;
  }

  const loaded = pluginInfoSchema.parse(JSON.parse(text));
  const info =
    manifest === undefined
      ? loaded
      : {
          ...loaded,
          ...editedManifest(manifest)
        };
  read = {
    text,
    manifest,
    info
  };
  return info;
}
