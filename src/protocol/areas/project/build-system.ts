import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { templatePathSchema } from "#src/protocol/areas/project/templates.js";
import { nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/**
 * External build systems: the host sends `resolveBuildProject` when the IDE imports or reloads a project,
 * `runBuildTasks` when it runs tasks and `cancelBuildTasks` when it stops them; the app streams their output with
 * `buildTaskOutput`.
 */
export const BuildSystemMessageType = {
  RESOLVE_BUILD_PROJECT: "resolveBuildProject",
  RUN_BUILD_TASKS: "runBuildTasks",
  CANCEL_BUILD_TASKS: "cancelBuildTasks",
  BUILD_TASK_OUTPUT: "buildTaskOutput",
  BUILD_TASK_STEP: "buildTaskStep",
  BUILD_TASK_PROBLEM: "buildTaskProblem"
} as const;

/**
 * The group of the tasks the IDE's Build Project (Ctrl+F9) runs: give a task `group: "build"` and the Build menu runs
 * it.
 */
export const BUILD_TASK_GROUP = "build";

/** Where a step of a build is, as the Build tool window's tree shows it. */
export const BuildStepStatus = {
  RUNNING: "running",
  SUCCESS: "success",
  FAILURE: "failure",
  SKIPPED: "skipped"
} as const;

/** One of `BuildStepStatus`'s values. */
export type BuildStepStatus = (typeof BuildStepStatus)[keyof typeof BuildStepStatus];

/** How bad a problem of a build is. */
export const BuildProblemSeverity = {
  ERROR: "error",
  WARNING: "warning",
  INFO: "info"
} as const;

/** One of `BuildProblemSeverity`'s values. */
export type BuildProblemSeverity = (typeof BuildProblemSeverity)[keyof typeof BuildProblemSeverity];

/** What a build system's entrypoint exports. */
export const BUILD_SYSTEM_EXPORT = "buildSystem";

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

/** A compiler error or warning: the Build tool window lists it under its file, and a click opens the line. */
export interface BuildProblem {
  /** One line that says what is wrong. */
  readonly message: string;
  /** The file, absolute or relative to the project's folder. */
  readonly path: string;
  /** The line and column, from zero. */
  readonly line?: number;
  readonly column?: number;
  /** An error when left out. */
  readonly severity?: BuildProblemSeverity;
  /** The whole text of the problem, shown beside the tree. */
  readonly detail?: string;
}

/** How far a step is: `done` of `total` units. */
export interface BuildStepProgress {
  readonly done: number;
  readonly total: number;
}

/** One node of the Build tool window's tree: write to it, report its progress, and open steps under it. */
export interface BuildStep {
  /** The text the tree shows for the step. */
  readonly title: string;
  /** Aborted when the user stops the run. */
  readonly signal: AbortSignal;
  /** Adds text to the output of this step, as it comes; end a line with `\n`. */
  write(text: string): void;
  /** Adds text to the error output of this step. */
  writeError(text: string): void;
  /** Lists a problem under this step. */
  problem(problem: BuildProblem): void;
  /** Moves the step's progress bar. */
  progress(progress: BuildStepProgress): void;
  /** Ends the step as skipped, not as done, when its work returns. */
  skip(): void;
  /**
   * Opens a step under this one. It ends as done when `work` returns, and as failed when it throws, so start
   * independent steps together with `Promise.all` to run them in parallel.
   */
  step<Result>(options: BuildStepOptions<Result>): Promise<Result>;
}

/** What `step` is given. */
export interface BuildStepOptions<Result = void> {
  /** The text the tree shows. */
  readonly title: string;
  /** The step's work. */
  readonly work: (step: BuildStep) => Result | PromiseLike<Result>;
}

/** What a build system's `run` is given for one task. */
export interface BuildTaskRun {
  /** The task's name, as `resolve` listed it. */
  readonly task: string;
  /** The script parameters of the run configuration. */
  readonly args: readonly string[];
  /** The environment variables of the run configuration, to add to `process.env`. */
  readonly env: Readonly<Record<string, string>>;
  /** The folder that holds the project file, with forward slashes. */
  readonly projectPath: string;
  /** Aborted when the user stops the run; pass it to `spawn`, `fetch` and the like. */
  readonly signal: AbortSignal;
  /** Adds text to the run's output as it comes; end a line with `\n`. */
  write(text: string): void;
  /** Adds text to the run's error output. */
  writeError(text: string): void;
  /**
   * Lists an error or warning that opens its file and line.
   *
   * @example
   * problem({ message: "Unknown name", path: "src/main.notes", line: 2 });
   */
  problem(problem: BuildProblem): void;
  /**
   * Opens a step under the task in the Build tool window's tree. It ends as done when `work` returns, and as failed
   * when it throws.
   *
   * @example
   * await step({ title: "Compile", work: async compile => { compile.write("ok\n"); } });
   */
  step<Result>(options: BuildStepOptions<Result>): Promise<Result>;
}

const runIdSchema = z.object({ runId: nameSchema });

const runTasksRequestSchema = runIdSchema.extend({
  provider: nameSchema,
  projectPath: nameSchema,
  tasks: z.array(nameSchema),
  args: z.array(z.string()),
  env: z.record(z.string(), z.string())
});

/** Why the run failed, or null when every task finished. */
const runTasksAnswerSchema = z.object({ error: z.string().nullable() });

const taskOutputSchema = runIdSchema.extend({
  text: z.string(),
  isError: z.boolean(),
  /** The step the text belongs to; null for the run itself. */
  stepId: z.string().nullable()
});

const taskStepSchema = runIdSchema.extend({
  stepId: nameSchema,
  /** The step it is under; null for a task. */
  parentId: z.string().nullable(),
  title: nameSchema,
  status: z.enum(BuildStepStatus),
  /** Why it failed or was skipped. */
  message: z.string().nullable(),
  progress: z
    .strictObject({
      done: z.number().nonnegative(),
      total: z.number().positive()
    })
    .nullable()
});

const taskProblemSchema = runIdSchema.extend({
  stepId: z.string().nullable(),
  message: nameSchema,
  path: nameSchema,
  line: z.int().nonnegative(),
  column: z.int().nonnegative(),
  severity: z.enum(BuildProblemSeverity),
  detail: z.string().nullable()
});

/** What each message of this area carries and what answering it returns. */
export interface BuildSystemProtocolMap {
  [BuildSystemMessageType.RESOLVE_BUILD_PROJECT]: ProtocolWithReturn<
    z.infer<typeof resolveRequestSchema>,
    z.infer<typeof buildAnswerSchema>
  >;
  [BuildSystemMessageType.RUN_BUILD_TASKS]: ProtocolWithReturn<
    z.infer<typeof runTasksRequestSchema>,
    z.infer<typeof runTasksAnswerSchema>
  >;
  [BuildSystemMessageType.CANCEL_BUILD_TASKS]: ProtocolWithReturn<z.infer<typeof runIdSchema>, void>;
  [BuildSystemMessageType.BUILD_TASK_OUTPUT]: ProtocolWithReturn<z.infer<typeof taskOutputSchema>, void>;
  [BuildSystemMessageType.BUILD_TASK_STEP]: ProtocolWithReturn<z.infer<typeof taskStepSchema>, void>;
  [BuildSystemMessageType.BUILD_TASK_PROBLEM]: ProtocolWithReturn<z.infer<typeof taskProblemSchema>, void>;
}

export const BUILD_SYSTEM_SCHEMAS = {
  [BuildSystemMessageType.RESOLVE_BUILD_PROJECT]: {
    data: resolveRequestSchema,
    returns: buildAnswerSchema
  },
  [BuildSystemMessageType.RUN_BUILD_TASKS]: {
    data: runTasksRequestSchema,
    returns: runTasksAnswerSchema
  },
  [BuildSystemMessageType.CANCEL_BUILD_TASKS]: {
    data: runIdSchema,
    returns: nothingSchema
  },
  [BuildSystemMessageType.BUILD_TASK_OUTPUT]: {
    data: taskOutputSchema,
    returns: nothingSchema
  },
  [BuildSystemMessageType.BUILD_TASK_STEP]: {
    data: taskStepSchema,
    returns: nothingSchema
  },
  [BuildSystemMessageType.BUILD_TASK_PROBLEM]: {
    data: taskProblemSchema,
    returns: nothingSchema
  }
} as const satisfies Record<keyof BuildSystemProtocolMap, MessageSchemas>;
