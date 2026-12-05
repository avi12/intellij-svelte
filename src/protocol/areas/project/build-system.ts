import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { templatePathSchema } from "#src/protocol/areas/project/templates.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** External build systems: the host sends `resolveBuildProject` when the IDE imports or reloads a project. */
export const BuildSystemMessageType = {
  RESOLVE_BUILD_PROJECT: "resolveBuildProject"
} as const;

/** Where a dependency is used, as the IDE names it. */
export const BuildDependencyScope = {
  COMPILE: "compile",
  TEST: "test",
  RUNTIME: "runtime",
  PROVIDED: "provided"
} as const;

/** One of `BuildDependencyScope`'s values. */
export type BuildDependencyScope = (typeof BuildDependencyScope)[keyof typeof BuildDependencyScope];

/** The project's folder itself, or a folder in it. */
const folderSchema = z.union([z.literal("."), templatePathSchema]);
const foldersSchema = z.array(folderSchema).readonly().default([]);
const nameSchema = z.string().min(1);

const contentRootSchema = z.strictObject({
  /** The folder the module owns, relative to the project's folder. */
  path: folderSchema,
  sources: foldersSchema,
  tests: foldersSchema,
  resources: foldersSchema,
  testResources: foldersSchema,
  excluded: foldersSchema
});

const scopeSchema = z.enum(BuildDependencyScope).default(BuildDependencyScope.COMPILE);

const dependencySchema = z.union(
  [
    z.strictObject({
      module: nameSchema,
      scope: scopeSchema
    }),
    z.strictObject({
      library: nameSchema,
      scope: scopeSchema
    })
  ],
  { error: 'a dependency is { module: "name" } or { library: "name" }, with an optional scope' }
);

const moduleSchema = z.strictObject({
  name: nameSchema,
  /** The module's folder, relative to the project's; the project's own folder by default. */
  path: folderSchema.default("."),
  /** The module's folders; by default one content root, the module's own folder. */
  contentRoots: z.array(contentRootSchema).readonly().optional(),
  dependencies: z.array(dependencySchema).readonly().default([])
});

const librarySchema = z.strictObject({
  name: nameSchema,
  /** Jars or folders of compiled code, absolute or relative to the project's folder. */
  classes: z.array(nameSchema).readonly().default([]),
  /** Jars or folders of sources, absolute or relative to the project's folder. */
  sources: z.array(nameSchema).readonly().default([])
});

const taskSchema = z.strictObject({
  name: nameSchema,
  description: z.string().optional(),
  group: z.string().optional()
});

function namesOf(items: readonly { name: string }[]) {
  return new Set(items.map(({ name }) => name));
}

/** A project as a build system's `resolve` describes it. */
export const buildProjectSchema = z
  .strictObject({
    name: nameSchema,
    modules: z.array(moduleSchema).min(1, "a project has at least one module").readonly(),
    libraries: z.array(librarySchema).readonly().default([]),
    tasks: z.array(taskSchema).readonly().default([])
  })
  .superRefine(({ modules, libraries }, context) => {
    const declared = {
      module: namesOf(modules),
      library: namesOf(libraries)
    };
    if (declared.module.size < modules.length) {
      context.addIssue({
        code: "custom",
        message: "two modules have the same name"
      });
    }

    for (const { name, dependencies } of modules) {
      for (const dependency of dependencies) {
        const kind = "module" in dependency ? "module" : "library";
        const target = "module" in dependency ? dependency.module : dependency.library;
        if (!declared[kind].has(target)) {
          context.addIssue({
            code: "custom",
            message: `the module "${name}" depends on the ${kind} "${target}", which the project does not list`
          });
        }
      }
    }
  });

/** What `resolve` returns: the project graph the IDE imports. */
export type BuildProject = z.input<typeof buildProjectSchema>;

const resolveRequestSchema = z.object({
  provider: nameSchema,
  /** The folder that holds the project file, with forward slashes. */
  projectPath: nameSchema
});

/** The project, or why it could not be read, which the IDE's sync view shows. */
const buildAnswerSchema = z.union([z.object({ project: buildProjectSchema }), z.object({ error: z.string() })]);

/** What each message of this area carries and what answering it returns. */
export interface BuildSystemProtocolMap {
  [BuildSystemMessageType.RESOLVE_BUILD_PROJECT]: ProtocolWithReturn<
    z.infer<typeof resolveRequestSchema>,
    z.infer<typeof buildAnswerSchema>
  >;
}

export const BUILD_SYSTEM_SCHEMAS = {
  [BuildSystemMessageType.RESOLVE_BUILD_PROJECT]: {
    data: resolveRequestSchema,
    returns: buildAnswerSchema
  }
} as const satisfies Record<keyof BuildSystemProtocolMap, MessageSchemas>;
