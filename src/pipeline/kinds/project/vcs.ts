import { z } from "zod";

import { HostPlace } from "#src/manifest/files.js";
import { element } from "#src/pipeline/descriptor/xml.js";
import { hostClass, VCS_MODULE } from "#src/pipeline/host/host-contract.js";
import type { EntrypointKindDefinition } from "#src/pipeline/kinds/definition.js";
import { providerEntryModule } from "#src/pipeline/kinds/language/language-kind.js";
import type { MaybePromise } from "#src/pipeline/kinds/language/language-kind.js";
import type { VcsStatus } from "#src/protocol/areas/project/vcs.js";
import { generatedClass, kotlinFile, kotlinString, pascalCase } from "#src/shims/kotlin.js";

/** A file that differs from the last commit. Paths are absolute, or relative to the root. */
export interface VcsChange {
  readonly path: string;
  readonly status: VcsStatus;
  /** Where a moved file was. */
  readonly previousPath?: string | undefined;
}

/** A change as `commit` is given it: absolute paths with forward slashes, and the root it belongs to. */
export interface VcsCommitChange extends VcsChange {
  readonly root: string;
}

/** One commit of a file's history. */
export interface VcsRevision {
  readonly revision: string;
  readonly author: string;
  /** When it was committed, in milliseconds since 1970. */
  readonly time: number;
  readonly message: string;
  /** The file as of this commit, for the diff of the history; left out, there is nothing to compare. */
  readonly content?: string | undefined;
}

/** What a `.vcs` entrypoint says. Throwing from any function shows the message in the IDE. */
export interface VcsOptions {
  /** The name the IDE shows and stores in the project's version control settings. */
  readonly name: string;
  /** The file or folder whose presence makes a folder a root, `.snapshots`. */
  readonly rootMarker: string;
  /** What differs under `root` since the last commit. */
  changes(root: string): MaybePromise<readonly VcsChange[]>;
  /** The file's content as of the last commit; null for a file it does not track. */
  contentBefore(path: string, root: string): MaybePromise<string | null | undefined>;
  commit(changes: readonly VcsCommitChange[], message: string): MaybePromise<void>;
  /** Brings `root` up to date and returns the files that changed. Left out, the IDE offers no Update. */
  update?(root: string): MaybePromise<readonly string[] | void>;
  /** The commits of a file, newest first. Left out, the IDE offers no Show History. */
  history?(path: string, root: string): MaybePromise<readonly VcsRevision[]>;
}

function method<Name extends keyof VcsOptions>(name: Name) {
  return z.custom<NonNullable<VcsOptions[Name]>>(
    value => typeof value === "function",
    `${name} is a function of a .vcs entrypoint`
  );
}

export const vcsOptionsSchema = z.strictObject({
  name: z.string().trim().min(1),
  rootMarker: z.string().regex(/^[^\\/]+$/u, "rootMarker is a file or folder name, such as .snapshots, not a path"),
  changes: method("changes"),
  contentBefore: method("contentBefore"),
  commit: method("commit"),
  update: method("update").optional(),
  history: method("history").optional()
});

const BASE_NAME = "HostVcs";
const ROOTS_NAME = "HostVcsRootChecker";

/** The key of `intellij-svelte.properties` the host reads the version controls from. */
export const VCS_PROPERTY = "vcs";
const EXPORT_NAME = "vcs";

interface PlannedVcs {
  readonly name: string;
  readonly file: string;
  readonly title: string;
  readonly rootMarker: string;
  readonly hasUpdate: boolean;
  readonly hasHistory: boolean;
  readonly className: string;
}

// The IDE makes one instance per class, so each version control has two of its own; the rest is read from the
// properties as it runs
function vcsClasses({ name, title, className }: PlannedVcs) {
  const names = `${kotlinString(name)}, ${kotlinString(title)}`;
  return kotlinFile({
    name: className,
    imports: [hostClass(`vcs.${BASE_NAME}`), hostClass(`vcs.${ROOTS_NAME}`), "com.intellij.openapi.project.Project"],
    declaration: [
      "/** A version control of the plugin, generated from its `.vcs` entrypoint; do not edit. */",
      `class ${className}(project: Project) : ${BASE_NAME}(project, ${names})`,
      "",
      "/** Finds the folders it covers. */",
      `class ${className}Roots : ${ROOTS_NAME}(${names})`
    ]
  });
}

function assertDistinctNames(planned: readonly PlannedVcs[]) {
  const files = new Map<string, string>();
  for (const { title, file } of planned) {
    const other = files.get(title);
    if (other !== undefined) {
      throw new Error(`${file}: the name "${title}" is taken by ${other}; give each version control its own`);
    }

    files.set(title, file);
  }
}

/** `<name>.vcs.ts`: a version control system (`vcs` and `vcsRootChecker`). */
export const vcsKind = {
  kind: "vcs",
  pattern: /^(?<name>[\w-]+)\.vcs$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: vcsOptionsSchema,
  async plan({ entrypoint: { name, file }, readOptions }) {
    const { name: title, rootMarker, update, history } = await readOptions();
    return {
      name,
      file,
      title,
      rootMarker,
      hasUpdate: update !== undefined,
      hasHistory: history !== undefined,
      className: `${pascalCase(name)}Vcs`
    };
  },
  pluginXml(planned) {
    if (planned.length === 0) {
      return {};
    }

    assertDistinctNames(planned);
    return {
      dependencies: [VCS_MODULE],
      extensions: planned.flatMap(({ title, rootMarker, className }) => [
        ...element({
          name: "vcs",
          attributes: {
            name: title,
            displayName: title,
            vcsClass: generatedClass(className),
            administrativeAreaName: rootMarker
          }
        }),
        ...element({
          name: "vcsRootChecker",
          attributes: {
            implementation: generatedClass(`${className}Roots`)
          }
        })
      ])
    };
  },
  entryModule: planned =>
    providerEntryModule({
      planned: planned.map(vcs => ({
        ...vcs,
        filePatterns: []
      })),
      exportName: EXPORT_NAME,
      feature: "vcsFeature"
    }),
  hostProperties(planned) {
    const properties: Record<string, string> = {};
    if (planned.length > 0) {
      properties[VCS_PROPERTY] = JSON.stringify(
        planned.map(({ name, title, rootMarker, hasUpdate, hasHistory }) => ({
          provider: name,
          title,
          rootMarker,
          hasUpdate,
          hasHistory
        }))
      );
    }

    return properties;
  },
  hostFiles: planned =>
    Object.fromEntries(
      planned.map(vcs => {
        const { path, text } = vcsClasses(vcs);
        return [`${HostPlace.KOTLIN}/${path}`, { content: text }] as const;
      })
    )
} satisfies EntrypointKindDefinition<typeof vcsOptionsSchema, PlannedVcs>;
