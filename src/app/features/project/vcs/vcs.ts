import { resolve } from "node:path";

import { z } from "zod";

import type { PluginFeatureContext } from "#src/app/feature.js";
import { errorText } from "#src/lib/errors.js";
import type { SourceControlOptions } from "#src/pipeline/kinds/project/vcs.js";
import { VcsMessageType, VcsRefKind, VcsStatus } from "#src/protocol/areas/project/vcs.js";

const changesSchema = z.array(
  z.object({
    path: z.string().min(1),
    status: z.enum(VcsStatus),
    previousPath: z.string().min(1).optional()
  })
);

const contentSchema = z.string().nullish();
const filesSchema = z.array(z.string().min(1)).nullish();

const revisionsSchema = z.array(
  z.object({
    revision: z.string().min(1),
    author: z.string(),
    time: z.number(),
    message: z.string(),
    content: z.string().nullish()
  })
);

const linesSchema = z.array(
  z.object({
    revision: z.string().min(1),
    author: z.string(),
    time: z.number(),
    message: z.string().default("")
  })
);

const commitsSchema = z.array(
  z.object({
    id: z.string().min(1),
    parents: z.array(z.string().min(1)).default([]),
    author: z.string(),
    email: z.string().default(""),
    time: z.number(),
    message: z.string(),
    refs: z
      .array(
        z.object({
          name: z.string().min(1),
          type: z.enum(VcsRefKind)
        })
      )
      .default([])
  })
);

const commitFilesSchema = z.array(
  changesSchema.element.extend({
    before: z.string().nullish(),
    after: z.string().nullish()
  })
);

function absolute({ root, path }: { root: string; path: string }) {
  return resolve(root, path).replaceAll("\\", "/");
}

/**
 * Answers the host's version control messages with the `.vcs` entrypoints. What a function throws, or returns in a
 * wrong shape, goes back as the problem the IDE shows.
 *
 * @example
 * runPlugin({ features: [vcsFeature({ snapshots: vcs })] });
 * @param providers - The `.vcs` entrypoints, by name.
 * @returns The feature `runPlugin` attaches.
 */
export function vcsFeature(providers: Readonly<Record<string, SourceControlOptions>>) {
  return ({ link, connected }: PluginFeatureContext) => {
    async function answer<Answer extends object>({
      provider,
      fallback,
      run
    }: {
      provider: string;
      fallback: Answer;
      run(vcs: SourceControlOptions): Promise<Answer>;
    }) {
      await connected;
      try {
        const vcs = providers[provider];
        if (vcs === undefined) {
          throw new Error("the entrypoint is gone");
        }

        return {
          ...(await run(vcs)),
          problem: null
        };
      } catch (error) {
        return {
          ...fallback,
          problem: `the version control "${provider}" failed: ${errorText(error)}`
        };
      }
    }

    const stops = [
      link.onMessage(VcsMessageType.VCS_CHANGES, ({ data: { provider, root } }) =>
        answer({
          provider,
          fallback: {
            changes: []
          },
          run: async vcs => ({
            changes: changesSchema.parse(await vcs.changes(root)).map(({ path, status, previousPath }) => ({
              path: absolute({
                root,
                path
              }),
              status,
              previousPath:
                previousPath === undefined
                  ? null
                  : absolute({
                      root,
                      path: previousPath
                    })
            }))
          })
        })
      ),
      link.onMessage(VcsMessageType.VCS_CONTENT_BEFORE, ({ data: { provider, root, path } }) =>
        answer({
          provider,
          fallback: {
            content: null
          },
          run: async vcs => ({ content: contentSchema.parse(await vcs.contentBefore(path, root)) ?? null })
        })
      ),
      link.onMessage(VcsMessageType.VCS_COMMIT, ({ data: { provider, message, changes } }) =>
        answer({
          provider,
          fallback: {},
          async run(vcs) {
            await vcs.commit(
              changes.map(({ previousPath, ...change }) => ({
                ...change,
                previousPath: previousPath ?? undefined
              })),
              message
            );
            return {};
          }
        })
      ),
      link.onMessage(VcsMessageType.VCS_UPDATE, ({ data: { provider, root } }) =>
        answer({
          provider,
          fallback: {
            files: []
          },
          run: async vcs => ({
            files: (filesSchema.parse(await vcs.update?.(root)) ?? []).map(path =>
              absolute({
                root,
                path
              })
            )
          })
        })
      ),
      link.onMessage(VcsMessageType.VCS_ROLLBACK, ({ data: { provider, changes } }) =>
        answer({
          provider,
          fallback: {},
          async run(vcs) {
            await vcs.rollback?.(
              changes.map(({ previousPath, ...change }) => ({
                ...change,
                previousPath: previousPath ?? undefined
              }))
            );
            return {};
          }
        })
      ),
      link.onMessage(VcsMessageType.VCS_ANNOTATE, ({ data: { provider, root, path } }) =>
        answer({
          provider,
          fallback: {
            lines: []
          },
          run: async vcs => ({ lines: linesSchema.parse((await vcs.annotate?.(path, root)) ?? []) })
        })
      ),
      link.onMessage(VcsMessageType.VCS_LOG, ({ data: { provider, root } }) =>
        answer({
          provider,
          fallback: {
            commits: []
          },
          run: async vcs => ({ commits: commitsSchema.parse((await vcs.log?.(root)) ?? []) })
        })
      ),
      link.onMessage(VcsMessageType.VCS_LOG_CHANGES, ({ data: { provider, root, id } }) =>
        answer({
          provider,
          fallback: {
            changes: []
          },
          run: async vcs => ({
            changes: commitFilesSchema
              .parse((await vcs.commitChanges?.(id, root)) ?? [])
              .map(({ path, status, previousPath, before, after }) => ({
                path: absolute({
                  root,
                  path
                }),
                status,
                previousPath:
                  previousPath === undefined
                    ? null
                    : absolute({
                        root,
                        path: previousPath
                      }),
                before: before ?? null,
                after: after ?? null
              }))
          })
        })
      ),
      link.onMessage(VcsMessageType.VCS_HISTORY, ({ data: { provider, root, path } }) =>
        answer({
          provider,
          fallback: {
            revisions: []
          },
          run: async vcs => ({
            revisions: revisionsSchema.parse((await vcs.history?.(path, root)) ?? []).map(revision => ({
              ...revision,
              content: revision.content ?? null
            }))
          })
        })
      )
    ];
    return () => {
      for (const stop of stops) {
        stop();
      }
    };
  };
}
