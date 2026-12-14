import { z } from "zod";

import { element } from "#src/pipeline/descriptor/xml.js";
import { hostClass } from "#src/pipeline/host/host-contract.js";
import type { EntrypointKindDefinition } from "#src/pipeline/kinds/definition.js";
import {
  filePatternsSchema,
  providerEntryModule,
  providerProperties,
  runSchema
} from "#src/pipeline/kinds/language/language-kind.js";
import type { MaybePromise, PlannedProvider } from "#src/pipeline/kinds/language/language-kind.js";
import type { TreeDecoration, TreeItem, TreeNode } from "#src/protocol/areas/navigation/tree-decorations.js";

type TreeRun = (node: TreeNode) => MaybePromise<TreeDecoration | null | undefined>;

type TreeChildren = (node: TreeNode) => MaybePromise<readonly TreeItem[] | null | undefined>;

/** What a tree provider says about itself: the files and folders it covers, how one looks and what goes under it. */
const treeOptionsSchema = z
  .object({
    /** Globs on the name of a file or folder, such as `*.md` or `*`. */
    filePatterns: filePatternsSchema,
    run: runSchema<TreeRun>().optional(),
    /** The nodes put under a file or folder: groups, its own files moved into them, or nodes of your own. */
    children: z
      .custom<TreeChildren>(value => typeof value === "function", "children is a function of a node")
      .optional()
  })
  .refine(({ run, children }) => run !== undefined || children !== undefined, "give run, children or both");

/** The options of a tree decorator as an entrypoint writes them. */
export type FileDecorationsOptions = z.input<typeof treeOptionsSchema>;

/** The host's project view decorator, and the structure provider that leaves out hidden nodes. */
const TREE_DECORATOR_CLASS = hostClass("projecttree.HostTreeDecorator");
const TREE_FILTER_CLASS = hostClass("projecttree.HostTreeFilter");

/** The key of `intellij-svelte.properties` the host reads the tree decorators from. */
export const TREE_PROPERTY = "tree";
const EXPORT_NAME = "tree";
const POINTS = [
  {
    name: "projectViewNodeDecorator",
    implementation: TREE_DECORATOR_CLASS
  },
  {
    name: "treeStructureProvider",
    implementation: TREE_FILTER_CLASS
  }
] as const;

/**
 * `<name>.file-decorations.ts`: the badge, icon and tooltip of the project view's files and folders, which are left out, and the
 * nodes put under them (`projectViewNodeDecorator`, `treeStructureProvider`). The IDE never waits for it.
 */
export const treeKind = {
  kind: "file-decorations",
  pattern: /^(?<name>[\w-]+)\.file-decorations$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: treeOptionsSchema,
  async plan({ entrypoint: { name, file }, readOptions }) {
    const { filePatterns } = await readOptions();
    return {
      name,
      file,
      filePatterns
    };
  },
  pluginXml: planned => ({
    extensions:
      planned.length === 0
        ? []
        : POINTS.flatMap(({ name, implementation }) =>
            element({
              name,
              attributes: {
                implementation
              }
            })
          )
  }),
  entryModule: planned =>
    providerEntryModule({
      planned,
      exportName: EXPORT_NAME,
      feature: "treeFeature"
    }),
  hostProperties: planned =>
    providerProperties({
      key: TREE_PROPERTY,
      planned
    })
} satisfies EntrypointKindDefinition<typeof treeOptionsSchema, PlannedProvider>;
