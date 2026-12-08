import { configSchema } from "#src/entrypoints/options.js";
import type { EntrypointKind } from "#src/pipeline/kinds/definition.js";
import { z } from "zod";

const CONFIG = configSchema.parse({
  manifest: {
    id: "com.example.notes",
    name: "Notes",
    vendor: {
      name: "Example"
    },
    description: "Helps with notes."
  }
});

/** A function an entrypoint option can name. */
export function run() {
  return null;
}

export const FILES = ["*.md"];

/** One postfix template with the example. */
export function template(example: string) {
  return {
    example,
    run
  };
}

/** The options of a postfix entrypoint. */
export function postfix({ languages = ["TEXT"], example = "<expr>" } = {}) {
  return {
    filePatterns: FILES,
    languages,
    templates: {
      tag: template(example)
    }
  };
}

/** Plans a kind with one entrypoint, or none without options. */
export function plan({ kind, options }: { kind: EntrypointKind; options?: Readonly<Record<string, unknown>> }) {
  const file = `/app/entrypoints/notes.${kind.kind}.ts`;
  return kind.plan({
    entrypoints:
      options === undefined
        ? []
        : [
            {
              kind: kind.kind,
              name: "notes",
              file
            }
          ],
    config: CONFIG,
    exportsOf: async () => ({ [kind.kind]: options })
  });
}

/** A host property of a plan, parsed from JSON. */
export function property({ planned, key }: { planned: Awaited<ReturnType<typeof plan>>; key: string }) {
  const value = planned.hostProperties[key];
  return value === undefined ? undefined : z.unknown().parse(JSON.parse(value));
}
