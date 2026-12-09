import { z } from "zod";

import { BEAN_POINT_SHAPE, MODEL_BUILD } from "./generated/extension-points.ts";
import { ExtensionOs, unknownKeyError } from "./point-schema.ts";

// The part of plugin.xml that needs no code, as `declarative` in
// intellij-svelte.config.ts. The elements are the documented ones (the
// descriptor has no machine-readable schema inside an IDE, so they are
// written here once); the extension points come from the generated file.
// Actions, groups and shortcuts belong to the `action` entrypoints.

const CONFIG_FILE = /^[\w.-]+\.xml$/u;

/** Extensions of the points that need no class, by the point's qualified name; the editor lists them. */
const extensionsSchema = z.strictObject(BEAN_POINT_SHAPE, {
  error: unknownKeyError({
    subject: `an extension point of ${MODEL_BUILD} that needs no class (one that takes a class is not declarative)`,
    known: Object.keys(BEAN_POINT_SHAPE)
  })
});

const dependencySchema = z
  .strictObject({
    /** The id of the plugin or module, like `com.intellij.css` or `com.intellij.modules.lsp`. */
    plugin: z.string().min(1),
    /** The Marketplace version to compile and develop against; without it, the newest one the IDE accepts. */
    version: z.string().min(1).optional(),
    /** The plugin still loads where the dependency is absent; what needs it goes in `extensions` or `configFile`. */
    isOptional: z.boolean().default(false),
    /** Extensions registered only where the dependency is present; the build writes their descriptor. */
    extensions: extensionsSchema.optional(),
    /** A descriptor of your own for an optional dependency: a file name in `META-INF`, copied there by `resources`. */
    configFile: z
      .string()
      .regex(CONFIG_FILE, "a config file is a file name in META-INF, like css-support.xml")
      .optional()
  })
  .refine(dependency => dependency.isOptional || (dependency.extensions ?? dependency.configFile) === undefined, {
    error: "extensions and configFile belong to an optional dependency: add isOptional: true"
  })
  .refine(dependency => dependency.extensions === undefined || dependency.configFile === undefined, {
    error: "an optional dependency has one descriptor: give extensions (the build writes it) or configFile, not both"
  });

/** A required dependency that needs nothing said but its id. */
const plainDependencySchema = z
  .string()
  .min(1)
  .transform(plugin => dependencySchema.parse({ plugin }));

const listenerSchema = z.strictObject({
  /** The listener interface, which names the topic: `com.intellij.openapi.vfs.newvfs.BulkFileListener`. */
  topic: z.string().min(1),
  /** The class that implements it. */
  class: z.string().min(1),
  os: z.enum(ExtensionOs).optional(),
  activeInTestMode: z.boolean().optional(),
  activeInHeadlessMode: z.boolean().optional()
});

/**
 * Where the extensions of a plugin's own extension point live: the `area` attribute of `<extensionPoint>`.
 *
 * @see https://plugins.jetbrains.com/docs/intellij/plugin-extension-points.html
 */
export const ExtensionPointArea = {
  /** One set of extensions for the whole IDE (the default). */
  APPLICATION: "IDEA_APPLICATION",
  /** A set of extensions per open project. */
  PROJECT: "IDEA_PROJECT"
} as const;

/** One of `ExtensionPointArea`'s values. */
export type ExtensionPointArea = (typeof ExtensionPointArea)[keyof typeof ExtensionPointArea];

const extensionPointSchema = z
  .strictObject({
    /** The short name; extensions register under `<plugin id>.<name>`. */
    name: z.string().min(1),
    /** The interface or class an extension implements. Give this or `beanClass`. */
    interface: z.string().min(1).optional(),
    /** The bean class that reads an extension's attributes. Give this or `interface`. */
    beanClass: z.string().min(1).optional(),
    /** Extensions can come and go without a restart; a point that is not dynamic stops plugins from loading live. */
    isDynamic: z.boolean().default(true),
    area: z.enum(ExtensionPointArea).optional(),
    /** The type the class named by an attribute or a tag must have. */
    with: z
      .array(
        z.strictObject({
          attribute: z.string().min(1).optional(),
          tag: z.string().min(1).optional(),
          implements: z.string().min(1)
        })
      )
      .optional()
  })
  .refine(point => (point.interface === undefined) !== (point.beanClass === undefined), {
    error: "an extension point has either interface or beanClass"
  });

/** One entry of `declarative.extensionPoints`, as the build keeps it. */
export type ExtensionPointDeclaration = z.output<typeof extensionPointSchema>;

/** `declarative` in the config: what the plugin says in `plugin.xml` beside its identity and its entrypoints. */
export const declarativeSchema = z.strictObject({
  /** Extensions of the points that need no class (themes, keymaps, live templates, registry keys...). */
  extensions: extensionsSchema.optional(),
  /** Dependencies with more to say than an id; a plain required one is just its id, like `"com.intellij.modules.json"`. The IDE's browser a `WebView` needs is declared for you. */
  depends: z.array(z.union([plainDependencySchema, dependencySchema])).optional(),
  /** Ids of plugins this one cannot be loaded with. */
  incompatibleWith: z.array(z.string().min(1)).optional(),
  /** The message bundle of the plugin, as a resource name: `messages.TodoBundle`. */
  resourceBundle: z.string().min(1).optional(),
  /** What changed in this version, as the HTML the Marketplace shows. */
  changeNotes: z.string().min(1).optional(),
  /** A link to the plugin's page, shown beside its name. */
  url: z.url().optional(),
  /** The plugin cannot load or unload without a restart. */
  isRestartRequired: z.boolean().optional(),
  /** What a paid or freemium plugin tells the Marketplace. */
  productDescriptor: z
    .strictObject({
      code: z.string().min(1),
      /** `YYYYMMDD`. */
      releaseDate: z.string().regex(/^\d{8}$/u, "a release date is YYYYMMDD, like 20260131"),
      /** The major version as a number string, like `20261`. */
      releaseVersion: z.string().regex(/^\d+$/u, "a release version is digits, like 20261"),
      /** Freemium: the plugin works without a licence. */
      isOptional: z.boolean().optional(),
      isEap: z.boolean().optional()
    })
    .optional(),
  applicationListeners: z.array(listenerSchema).optional(),
  projectListeners: z.array(listenerSchema).optional(),
  /** Extension points this plugin declares for others to extend. */
  extensionPoints: z.array(extensionPointSchema).optional()
});

/** `resources` in the config: files of the project that go into the plugin's resources. */
export const resourcesSchema = z.array(
  z.union([
    z.string().min(1),
    z.strictObject({
      /** A file or a folder, relative to the project. */
      from: z.string().min(1),
      /** Where it goes in the plugin's resources; left out, the same path as `from`. */
      to: z.string().min(1).optional()
    })
  ])
);

/** `declarative` once checked. */
export type Declarative = z.infer<typeof declarativeSchema>;
/** `resources` once checked. */
export type Resources = z.infer<typeof resourcesSchema>;
