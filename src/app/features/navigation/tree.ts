import { z } from "zod";

import type { PluginFeatureContext } from "#src/app/feature.js";
import { createProviderRunner } from "#src/app/features/language/provider-runner.js";
import type { FileDecorationsOptions } from "#src/pipeline/kinds/views/tree.js";
import { ProviderKind } from "#src/protocol/areas/language/document/providers.js";
import {
  treeDecorationSchema,
  TreeDecorationsMessageType,
  treeItemSchema
} from "#src/protocol/areas/navigation/tree-decorations.js";

const decorationSchema = z.preprocess(value => value ?? null, treeDecorationSchema.nullable());
const childrenSchema = z.preprocess(value => value ?? [], z.array(treeItemSchema));

/**
 * Answers the host's `treeDecorations` with how each file and folder looks and which nodes go under it.
 *
 * @example
 * const drafts = { run: () => ({ badge: "draft" }) };
 * runPlugin({ features: [treeFeature({ drafts })] });
 * @param providers - The tree decorators, by entrypoint name.
 * @returns The feature `runPlugin` attaches.
 */
export function treeFeature(providers: Readonly<Record<string, Pick<FileDecorationsOptions, "run" | "children">>>) {
  return ({ link, connected }: PluginFeatureContext) => {
    const answer = createProviderRunner({
      kind: "tree",
      providers,
      media: {
        link,
        refresh: ProviderKind.TREE
      }
    });
    return link.onMessage(TreeDecorationsMessageType.TREE_DECORATIONS, async ({ data: { provider, nodes } }) => {
      await connected;
      return Promise.all(
        nodes.map(async node => {
          const [decoration, children] = await Promise.all([
            answer({
              provider,
              schema: decorationSchema,
              fallback: null,
              subject: node.path,
              call: ({ run }) => run?.(node)
            }),
            answer({
              provider,
              schema: childrenSchema,
              fallback: [],
              subject: `${node.path}#children`,
              call: found => found.children?.(node)
            })
          ]);
          return children.length === 0
            ? decoration
            : {
                ...decoration,
                children
              };
        })
      );
    });
  };
}
