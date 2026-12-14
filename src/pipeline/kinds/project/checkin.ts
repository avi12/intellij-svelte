import { z } from "zod";

import { element } from "#src/pipeline/descriptor/xml.js";
import { hostClass, PACKAGE_NAME, VCS_MODULE } from "#src/pipeline/host/host-contract.js";
import { exportOf, moduleSpecifier } from "#src/pipeline/kinds/definition.js";
import type { EntrypointKindDefinition } from "#src/pipeline/kinds/definition.js";
import type { MaybePromise } from "#src/pipeline/kinds/language/language-kind.js";
import type { CheckinCommit, CommitMessageRequest } from "#src/protocol/areas/project/checkin.js";

/** What a check-in handler does, every part optional but not all left out. */
export interface CheckinOptions {
  /**
   * The message the commit dialog starts from for a changelist, or nothing to leave it as it is. Asked as the dialog
   * opens, so it answers quickly: the IDE waits for it half a second at most.
   */
  commitMessage?(request: CommitMessageRequest): MaybePromise<string | null | undefined | void>;
  /** Checks a commit before it is made: return why it should not be, or nothing. May be asynchronous. */
  beforeCheckin?(commit: CheckinCommit): MaybePromise<string | null | undefined | void>;
  /** Runs after the commit was made, or failed. */
  afterCheckin?(commit: CheckinCommit & { readonly isSuccessful: boolean }): MaybePromise<void>;
}

function isFunction(value: unknown) {
  return typeof value === "function";
}

const checkinSchema = z
  .object({
    beforeCheckin: z.custom<NonNullable<CheckinOptions["beforeCheckin"]>>(isFunction).optional(),
    afterCheckin: z.custom<NonNullable<CheckinOptions["afterCheckin"]>>(isFunction).optional(),
    commitMessage: z.custom<NonNullable<CheckinOptions["commitMessage"]>>(isFunction).optional()
  })
  .refine(
    ({ beforeCheckin, afterCheckin, commitMessage }) =>
      beforeCheckin !== undefined || afterCheckin !== undefined || commitMessage !== undefined,
    "a check-in handler has beforeCheckin, afterCheckin, commitMessage or several of them"
  );

/** The key of `intellij-svelte.properties` the host reads the check-in handlers from. */
const CHECKIN_PROPERTY = "checkinHandlers";
const FACTORY_CLASS = hostClass("checkin.HostCheckinHandlerFactory");
const MESSAGE_PROVIDER_CLASS = hostClass("checkin.HostCommitMessageProvider");
const EXPORT_NAME = "checkin";
const FEATURE = "checkinFeature";

interface PlannedCheckin {
  readonly name: string;
  readonly file: string;
  readonly hasCommitMessage: boolean;
}

/**
 * `<name>.checkin.ts`: a check the IDE's Commit runs before committing (`checkinHandlerFactory`), and the message
 * the commit dialog starts from (`vcs.commitMessageProvider`).
 */
export const checkinKind = {
  kind: "checkin",
  pattern: /^(?<name>[\w-]+)\.checkin$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: checkinSchema,
  async plan({ entrypoint: { name, file }, readOptions }) {
    const { commitMessage } = await readOptions();
    return {
      name,
      file,
      hasCommitMessage: commitMessage !== undefined
    };
  },
  // One factory serves every handler and reads which there are as it runs, so an edit of the list needs no class
  pluginXml: planned =>
    planned.length === 0
      ? {}
      : {
          dependencies: [VCS_MODULE],
          extensions: [
            ...element({
              name: "checkinHandlerFactory",
              attributes: {
                implementation: FACTORY_CLASS
              }
            }),
            ...(planned.some(({ hasCommitMessage }) => hasCommitMessage)
              ? element({
                  name: "vcs.commitMessageProvider",
                  attributes: {
                    implementation: MESSAGE_PROVIDER_CLASS
                  }
                })
              : [])
          ]
        },
  entryModule: planned =>
    planned.length === 0
      ? {}
      : {
          imports: [
            `import { ${FEATURE} } from "${PACKAGE_NAME}";`,
            ...planned.map(
              (one, i) =>
                `import { ${exportOf({
                  planned: one,
                  fallback: EXPORT_NAME
                })} as checkin${i} } from ${moduleSpecifier(one.file)};`
            )
          ],
          features: [
            `${FEATURE}({ ${planned.map(({ name }, i) => `${JSON.stringify(name)}: checkin${i}`).join(", ")} })`
          ]
        },
  hostProperties(planned) {
    const properties: Record<string, string> = {};
    if (planned.length > 0) {
      properties[CHECKIN_PROPERTY] = JSON.stringify(
        planned.map(({ name, hasCommitMessage }) => ({
          provider: name,
          hasCommitMessage
        }))
      );
    }

    return properties;
  }
} satisfies EntrypointKindDefinition<typeof checkinSchema, PlannedCheckin>;
