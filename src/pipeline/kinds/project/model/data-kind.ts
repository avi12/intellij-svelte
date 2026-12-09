import { HostPlace } from "#src/manifest/files.js";
import { element } from "#src/pipeline/descriptor/xml.js";
import type { HostFile } from "#src/pipeline/kinds/definition.js";
import { iconHostFiles } from "#src/pipeline/kinds/icon-resource.js";
import { generatedClass, kotlinFile, kotlinString } from "#src/shims/kotlin.js";

// What the kinds the host answers from data alone share (an SDK type, a facet): one generated class per entrypoint that
// only says which it is, and one property holding what every entry says, which the host reads again after an edit.

/** What such a kind keeps of one entrypoint, beside what its options said. */
export interface PlannedModelEntry {
  readonly name: string;
  readonly file: string;
  /** What the IDE keeps in its files to find the type again: `<plugin id>.<entrypoint>`. */
  readonly id: string;
  readonly className: string;
  readonly icon: string | undefined;
  readonly iconFile: string | undefined;
}

/** The class of one entry: it extends a host class, given the id and what else it must be told. */
export function modelClass({
  className,
  base,
  values
}: {
  className: string;
  base: string;
  values: readonly string[];
}) {
  return kotlinFile({
    name: className,
    imports: [base],
    declaration: [
      "/** Generated from an entrypoint of the plugin; do not edit. */",
      `class ${className} : ${base.split(".").at(-1)}(${values.map(kotlinString).join(", ")})`
    ]
  });
}

/** The `<extensions>` line that registers a generated class. */
export function registration({ point, className }: { point: string; className: string }) {
  return element({
    name: point,
    attributes: {
      implementation: generatedClass(className)
    }
  });
}

/** The generated classes and the icons of a kind's entries. */
export function modelHostFiles<Planned extends PlannedModelEntry>({
  planned,
  classesOf
}: {
  planned: readonly Planned[];
  classesOf: (entry: Planned) => readonly ReturnType<typeof modelClass>[];
}) {
  const files: Record<string, HostFile> = Object.assign({}, ...planned.map(iconHostFiles));
  for (const { path, text } of planned.flatMap(classesOf)) {
    files[`${HostPlace.KOTLIN}/${path}`] = { content: text };
  }

  return files;
}

/** The property the host reads, left out for a plugin with no entry of the kind. */
export function modelProperties({ key, entries }: { key: string; entries: readonly object[] }) {
  const properties: Record<string, string> = {};
  if (entries.length > 0) {
    properties[key] = JSON.stringify(entries);
  }

  return properties;
}
