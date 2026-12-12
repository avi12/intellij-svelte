import { z } from "zod";

import { bridgeSchema } from "#src/bridge/config.js";
import { publishSchema } from "#src/cli/release/channel.js";
import { i18nSchema } from "#src/i18n/config.js";
import { javaSchema } from "#src/java/config.js";
import { declarativeSchema, resourcesSchema } from "#src/manifest/declarative.js";
import { viteOptionsSchema } from "#src/pipeline/bundle/aliases.js";
import { projectGateSchema } from "#src/pipeline/checks/project-gate.js";
import { actionGroupSchema } from "#src/pipeline/kinds/actions/action-groups.js";
import { languagesSchema } from "#src/shims/language.js";

const FORBIDDEN_NAME_WORD = /intellij/iu;
const DEFAULT_SINCE_BUILD = "262";
const pluginIdSchema = z
  .string()
  .regex(/^[a-zA-Z][\w-]*(?:\.[\w-]+)+$/u, "a plugin id is dotted, like com.example.todo");
const versionSchema = z.string().regex(/^\d+\.\d+\.\d+(?:[-+][\w.]+)?$/u, "a version is semantic, like 1.2.3");
const sinceBuildSchema = z.string().regex(/^\d{3}(?:\.\d+)*$/u, "a build is a branch number, like 253");

/** The identity of the plugin, as the Marketplace and the IDE show it. */
const manifestSchema = z.object({
  /** The `id` of the plugin, dotted and unique. @see https://plugins.jetbrains.com/docs/intellij/plugin-configuration-file.html */
  id: pluginIdSchema,
  /** The `name` of the plugin, as the Marketplace shows it. @see https://plugins.jetbrains.com/docs/intellij/plugin-configuration-file.html */
  name: z
    .string()
    .min(1)
    .refine(name => !FORBIDDEN_NAME_WORD.test(name), "the Marketplace rejects a plugin name that contains IntelliJ"),
  /** The `vendor` of the plugin: its `name`, and optionally the `url` and `email`. @see https://plugins.jetbrains.com/docs/intellij/plugin-configuration-file.html */
  vendor: z.object({
    name: z.string().min(1),
    url: z.url().optional(),
    email: z.email().optional()
  }),
  /** The `description` of the plugin. @see https://plugins.jetbrains.com/docs/intellij/plugin-configuration-file.html */
  description: z.string().min(1),
  /** The `version` of the plugin, semantic. @see https://plugins.jetbrains.com/docs/intellij/plugin-configuration-file.html */
  version: versionSchema.optional(),
  /** The `since-build` of the plugin: the first IDE build branch it works in. @see https://plugins.jetbrains.com/docs/intellij/plugin-configuration-file.html */
  sinceBuild: sinceBuildSchema.default(DEFAULT_SINCE_BUILD)
});

/** `intellij-svelte.config.ts`: the manifest, and where things are when not in the default place. */
export const configSchema = z.object({
  /** The identity of the plugin. */
  manifest: manifestSchema,
  /** Messages in `chrome.i18n` shape: `_locales/<locale>/messages.json`, `__MSG_name__` in what the manifest shows. */
  i18n: i18nSchema.optional(),
  /** The folder the entrypoints are in. */
  entrypointsDir: z.string().min(1).default("entrypoints"),
  /** Whether `@/` imports resolve from the project folder; `false` for a plugin that maps `@/` itself. */
  rootAlias: z.boolean().default(true),
  /** A command run in the project folder before `prepare`, `build` and `dev` generate anything (web pages, shared bundles); `dev` runs it once, at start. */
  prebuild: z.string().min(1).optional(),
  /** Folders beside the project (relative to it) whose sources the plugin imports, such as a `shared/` folder: `dev` generates the host again when a file in one changes. */
  watch: z.array(z.string().min(1)).readonly().default([]),
  /**
   * Remote development in split mode: the screen runs on the user's machine while the app and the project stay on the
   * host, so typing and clicking in the plugin's UI do not wait for the network. `false` by default.
   *
   * @see https://plugins.jetbrains.com/docs/intellij/split-mode-and-remote-development.html
   */
  splitMode: z.boolean().optional(),
  /**
   * How `dev` holds the plugin's modules: `function` (the default) calls each as a function, so one that was replaced
   * is freed; `esm` imports each by URL, which Node never unloads, so a long session grows with every edit. The
   * environment variable `INTELLIJ_SVELTE_MODULE_FORMAT` wins over this.
   */
  moduleFormat: z.enum(["esm", "function"]).optional(),
  /** The folder the build writes to. */
  outDir: z.string().min(1).default(".intellij-svelte"),
  /** The reflective bridge: whether `@ApiStatus.Internal` members may be called, and classes to write typings for. */
  bridge: bridgeSchema.optional(),
  /** Java and Kotlin code the plugin calls through the bridge: Maven dependencies, jars, its own sources. */
  java: javaSchema.optional(),
  /** What the plugin says in `plugin.xml` with no code: extensions of data-only points, dependencies, listeners... */
  declarative: declarativeSchema.optional(),
  /** Files of the project that go into the plugin's resources: themes, keymaps, templates, bundles. */
  resources: resourcesSchema.optional(),
  /** Languages described by data: file type, comments, brackets, a TextMate grammar, a language server. */
  languages: languagesSchema.optional(),
  /** Rules for `<name>.extension.ts` entrypoints: `allowInternal` admits points marked `@ApiStatus.Internal`, which the verifier rejects. */
  extensions: z.object({ allowInternal: z.boolean().optional() }).optional(),
  /** When the plugin is active: its actions, tool windows and providers are hidden in a project where this does not hold. */
  activeWhen: projectGateSchema.optional(),
  /** Groups of the plugin's own for its actions: each a submenu of `parent` (the Tools menu when left out). */
  actionGroups: z.array(actionGroupSchema).readonly().default([]),
  /** Groups of the IDE or of another plugin that are not in `ActionGroup`, which actions and groups may also be put in. */
  externalActionGroups: z.array(z.string().min(1)).readonly().default([]),
  /** What `intellij-svelte publish` sends with the zip; read on every run. */
  publish: publishSchema.optional(),
  /** What the bundler is told beyond the project's own `tsconfig` `paths`, which it honours already. */
  vite: viteOptionsSchema.optional()
});

/** The manifest once checked, with every default filled in. */
export type Manifest = z.infer<typeof manifestSchema>;
/** The config as `intellij-svelte.config.ts` writes it, before the defaults are filled in. */
export type Config = z.input<typeof configSchema>;
/** The config once checked, with every default filled in; what the build reads. */
export type ResolvedConfig = z.infer<typeof configSchema>;
