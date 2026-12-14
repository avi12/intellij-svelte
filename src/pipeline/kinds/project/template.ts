import { z } from "zod";

import type { MaybePromise } from "#src/pipeline/kinds/language/language-kind.js";

/** The files a template creates: each key is a path relative to the folder, each value the text of the file. */
export type TemplateFiles = Readonly<Record<string, string>>;

/** What `generate` is given: what the user chose in the step, and the folder the files go into. */
export interface TemplateContext<Values> {
  readonly values: Values;
  readonly directory: string;
}

/** What every template says: its name in the wizard, the values its step starts with and what it creates. */
export interface TemplateOptions<Values extends object = Record<string, unknown>> {
  /** The name the wizard lists the template under. */
  title: string;
  /** The line under the name. */
  description?: string;
  /** An icon of the IDE (`"AllIcons.Nodes.Module"`) or an `.svg`/`.png` file of the project. */
  icon?: string;
  /** What the step starts with; the component gets a reactive copy as its `values` prop and binds to it. */
  values: Values;
  /** Why the user cannot continue yet, or nothing when the values are fine. */
  validate?(values: Values): string | null | undefined;
  /** The files to create; may be asynchronous. */
  generate(context: TemplateContext<Values>): MaybePromise<TemplateFiles>;
}

/**
 * The props of a template's step component.
 *
 * @example
 * export default defineFileTemplate({ title: "Store", values: { name: "" }, generate: () => ({}) });
 * let { values }: TemplateProps<typeof fileTemplate> = $props();
 */
export interface TemplateProps<Template extends { values: object }> {
  values: Template["values"];
}

// The names of the two template kinds, in their file names too (`<name>.file-template.svelte`, or a folder of that name)
export const TemplateKind = {
  PROJECT: "projecttemplate",
  FILE: "filetemplate"
} as const;

// The file suffix is the kind's name in kebab-case; a file with the suffix of before the rename is read too
const TEMPLATE_SUFFIXES = Object.values(TemplateKind).flatMap(kind => [kind, kind.replace("template", "-template")]);
const TEMPLATE_MODULE = new RegExp(`\\.(?:${TEMPLATE_SUFFIXES.join("|")})(?:/index)?\\.svelte$`, "u");

/**
 * Whether a file is a template's component. Its module script is part of the running plugin (`generate`, `values`),
 * so a development run must not swap the component alone, which would keep the old export.
 *
 * @example
 * isTemplateModule("C:/app/entrypoints/store.file-template.svelte"); // true
 */
export function isTemplateModule(file: string) {
  return TEMPLATE_MODULE.test(file);
}

function isFunction(value: unknown) {
  return typeof value === "function";
}

/** What the build checks of a template's module-script export. */
export const templateSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  icon: z.string().min(1).optional(),
  values: z.record(z.string(), z.unknown()),
  validate: z.custom<(values: never) => unknown>(isFunction, "validate is a function of the values").optional(),
  generate: z.custom<(context: never) => unknown>(isFunction, "generate is the function that returns the files")
});
