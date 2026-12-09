// What a `<name>.run.ts` file exports, as types an author is checked against and as the schema the build and the
// running plugin check it with.

import type { Component } from "svelte";
import type { Writable } from "svelte/store";
import { z } from "zod";

import { filePatternsSchema } from "#src/pipeline/kinds/language/language-kind.js";
import type { runCommandSchema } from "#src/protocol/areas/execution/run.js";

import type { DebugConfiguration } from "./debug-definition.ts";

type MaybePromise<Value> = Value | Promise<Value>;

/** What a run starts: the program, its arguments, its working directory (the project's) and extra environment. */
export type RunCommand = z.input<typeof runCommandSchema>;

/** What `run` and `debug` are given: the configuration's options, checked, and the folder of the project. */
export interface RunContext<Options> {
  readonly options: Options;
  readonly projectPath: string | null;
}

/** The file a producer is asked about. */
export interface ProducerFile {
  readonly path: string;
  readonly projectPath: string | null;
}

/** The configuration a producer offers for a file; options left out take their defaults. */
export interface ProducedConfiguration<Input> {
  readonly name: string;
  readonly options?: Input;
}

/** Offers a configuration for a file: "Run 'x'" in its context menu and gutter. */
export interface RunProducer<Input> {
  /** Globs on the file's name (`package.json`, `*.todo`); the IDE asks only about files one of them matches. */
  readonly filePatterns: readonly string[];

  /** What to offer for the file, or `null` for nothing. */
  produce(file: ProducerFile): MaybePromise<ProducedConfiguration<Input> | null>;
}

/** The file a gutter provider looks at. */
export interface GutterFile extends ProducerFile {
  readonly text: string;
}

/** A run icon beside the line of `offset`, and the configuration a click runs. */
export interface GutterRun<Input> extends ProducedConfiguration<Input> {
  readonly offset: number;
}

/** Puts run icons in the gutter, as the IDE does beside a `main` or a test. */
export interface RunGutter<Input> {
  /** Globs on the file's name. */
  readonly filePatterns: readonly string[];

  /** The icons of a file. */
  run(file: GutterFile): MaybePromise<readonly GutterRun<Input>[]>;
}

/** Debugs configurations with a Debug Adapter Protocol adapter: breakpoints, stepping, frames and variables. */
export interface RunDebugger<Options> {
  /** Globs on the names of the files a breakpoint can be set in (`*.py`). */
  readonly filePatterns: readonly string[];

  /** The adapter to start or join for a configuration, and the arguments of its `launch` or `attach`. */
  start(context: RunContext<Options>): MaybePromise<DebugConfiguration>;
}

/** The props of a run configuration's editor component. */
export interface RunEditorProps<Options> {
  /** The options as a store: bind a field to `$options.name`, and the dialog hears every change. */
  readonly options: Writable<Options>;
}

/** A run configuration as `<name>.run.ts` writes it; only `run` is required. */
export interface RunConfigurationDefinition<Schema extends z.ZodObject = z.ZodObject> {
  /** The name of the type in the Run/Debug Configurations dialog; the file's name when left out. */
  readonly name?: string;
  /** The description of the type. */
  readonly description?: string;
  /** An icon of the IDE (`"AllIcons.Actions.Execute"`) or an `.svg`/`.png` file, relative to the project. */
  readonly icon?: string;
  /** The persisted options of a configuration, as a zod object in which every option has a default. */
  readonly options?: Schema;
  /** The settings editor of a configuration; its props are `RunEditorProps`. */
  readonly editor?: Component<RunEditorProps<z.output<Schema>>>;
  /** Why the configuration cannot run, shown in the dialog; `undefined` when it can. */
  validate?(options: z.output<Schema>): string | undefined;
  /** What the Run button starts, with its output in the Run tool window. */
  run(context: RunContext<z.output<Schema>>): MaybePromise<RunCommand>;
  /** Offers configurations for files. */
  readonly producer?: RunProducer<Partial<z.input<Schema>>>;
  /** Run icons beside lines of files. */
  readonly gutter?: RunGutter<Partial<z.input<Schema>>>;
  /** What the Debug button does; without it the type cannot be debugged. */
  readonly debug?: RunDebugger<z.output<Schema>>;
}

function functionSchema<Type>(message: string) {
  return z.custom<Type>(value => typeof value === "function", message);
}

function isObjectSchema(value: unknown) {
  return value instanceof Object && "shape" in value && "safeParse" in value;
}

/** An erased definition: what every `<name>.run.ts` is once checked, whatever its options are. */
type AnyDefinition = RunConfigurationDefinition;

const optionsSchema = z
  .custom<z.ZodObject>(isObjectSchema, "options is a zod object: z.object({ script: z.string().default('dev') })")
  .refine(
    schema => !isObjectSchema(schema) || schema.safeParse({}).success,
    "every option needs a default, like z.string().default(''): a new configuration starts with them"
  );

const producerOptionsSchema = z.object({
  /** Globs on the file's name. */
  filePatterns: filePatternsSchema,
  /** What to offer for a file. */
  produce: functionSchema<NonNullable<AnyDefinition["producer"]>["produce"]>("produce is a function")
});

const gutterOptionsSchema = z.object({
  /** Globs on the file's name. */
  filePatterns: filePatternsSchema,
  /** The icons of a file. */
  run: functionSchema<NonNullable<AnyDefinition["gutter"]>["run"]>("run returns the icons: ({ text }) => []")
});

const debuggerOptionsSchema = z.object({
  /** Globs on the names of the files a breakpoint can be set in. */
  filePatterns: filePatternsSchema,
  /** The adapter and what to ask of it. */
  start: functionSchema<NonNullable<AnyDefinition["debug"]>["start"]>(
    "start returns the adapter: () => ({ adapter: { command: 'my-adapter' } })"
  )
});

const NO_OPTIONS = z.object({});

/** What a `<name>.run.ts` file must export. */
export const runConfigurationSchema = z.object(
  {
    /** The name of the type; the file's name when left out. */
    name: z.string().min(1).optional(),
    /** The description of the type. */
    description: z.string().optional(),
    /** An icon of the IDE or an `.svg`/`.png` file of the project. */
    icon: z.string().min(1).optional(),
    /** The persisted options, a zod object with a default for each. */
    options: optionsSchema.default(NO_OPTIONS),
    /** The settings editor component. */
    editor: functionSchema<NonNullable<AnyDefinition["editor"]>>("editor is a Svelte component").optional(),
    /** Why the configuration cannot run. */
    validate: functionSchema<NonNullable<AnyDefinition["validate"]>>("validate is a function").optional(),
    /** What the Run button starts. */
    run: functionSchema<AnyDefinition["run"]>("run returns what to start: ({ options }) => ({ command: 'node' })"),
    /** Offers configurations for files. */
    producer: producerOptionsSchema.optional(),
    /** Run icons beside lines. */
    gutter: gutterOptionsSchema.optional(),
    /** What the Debug button does. */
    debug: debuggerOptionsSchema.optional()
  },
  { error: "export the configuration: export const runConfiguration = defineRunConfiguration({ run: ... })" }
);

/** A checked run configuration. */
export type RunConfiguration = z.output<typeof runConfigurationSchema>;
