import type { Component } from "svelte";
import { z } from "zod";

import type { TemplateOptions } from "#src/pipeline/kinds/project/template.js";
import { templatePathSchema } from "#src/protocol/areas/project/templates.js";
import type { TemplateFileList } from "#src/protocol/areas/project/templates.js";

/** One template as the generated entry hands it over: its step component and its module-script export. */
export interface TemplateEntry {
  // The step's props are checked where the author writes them (`TemplateProps`); here every template is alike.
  readonly component: Component<{ values: never }> | Component<Record<string, never>> | Component<never>;
  readonly options: TemplateOptions<never> | TemplateOptions;
}

// The component and the options of one entry were written for the same values, which no type here can name
const stepSchema = z.custom<Component<{ values: Record<string, unknown> }>>(value => typeof value === "function");
const optionsSchema = z.custom<TemplateOptions>(value => typeof value === "object" && value !== null);

/** A template with its types erased to what the feature does with them. */
export function erased({ component, options }: TemplateEntry) {
  const step = stepSchema.parse(component);
  const template = optionsSchema.parse(options);
  return {
    component: step,
    options: template,
    errorOf: (values: Record<string, unknown>) => template.validate?.(values) || null
  };
}

/** What `generate` returned, as the list the host writes; throws, naming the file, for a path outside the folder. */
export async function generateFiles({
  options,
  values,
  directory
}: {
  options: TemplateOptions;
  values: Record<string, unknown>;
  directory: string;
}) {
  const generated = await options.generate({
    values,
    directory
  });
  const files: TemplateFileList = Object.entries(generated).map(([path, content]) => {
    const parsed = templatePathSchema.safeParse(path);
    if (!parsed.success) {
      throw new Error(`the template "${options.title}" cannot write "${path}": ${parsed.error.issues[0]?.message}`);
    }

    return {
      path,
      content
    };
  });
  return files;
}
