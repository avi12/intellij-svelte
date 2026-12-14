import { z } from "zod";

import { element } from "#src/pipeline/descriptor/xml.js";
import { hostClass, PACKAGE_NAME } from "#src/pipeline/host/host-contract.js";
import type { MaybePromise } from "#src/pipeline/kinds/language/language-kind.js";
import type { ErrorReport, SubmittedErrorReport } from "#src/protocol/areas/platform/error-reports.js";

import { exportOf, moduleSpecifier } from "./definition.ts";
import type { EntrypointKindDefinition } from "./definition.ts";

type Submit = (report: ErrorReport) => MaybePromise<SubmittedErrorReport | null | undefined | void>;

/** What `error-reporter.ts` says: the button's text, a notice under it, and where a report goes. */
const errorReporterSchema = z.object({
  /** The text of the IDE's report button; "Report to <plugin name>" when left out. */
  title: z.string().min(1).optional(),
  /** A line the error dialog shows under the button, such as what is sent and where. */
  privacyNotice: z.string().min(1).optional(),
  /** Sends one report, off the UI thread while the IDE shows progress; a throw tells the user it failed. */
  submit: z.custom<Submit>(value => typeof value === "function", "submit is the function that sends a report")
});

/** The options of `error-reporter.ts`. */
export type ErrorReporterOptions = z.input<typeof errorReporterSchema>;

interface PlannedErrorReporter {
  readonly file: string;
  readonly title: string | null;
  readonly privacyNotice: string | null;
}

/** The host's `ErrorReportSubmitter`, which asks the app's `submit`. */
const SUBMITTER_CLASS = hostClass("errors.HostErrorReportSubmitter");
/** The key of `intellij-svelte.properties` the host reads the button's text and notice from. */
const ERROR_REPORTER_PROPERTY = "errorReporter";
const EXPORT_NAME = "errorReporter";
const FEATURE = "errorReporterFeature";

/** `error-reporter.ts`: at most one; the IDE's "Report" button for errors of this plugin (`errorHandler`). */
export const errorReporterKind = {
  kind: "error-reporter",
  pattern: /^(?<name>error-reporter)$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: errorReporterSchema,
  async plan({ entrypoint: { file }, readOptions }) {
    const { title, privacyNotice } = await readOptions();
    return {
      file,
      title: title ?? null,
      privacyNotice: privacyNotice ?? null
    };
  },
  pluginXml: ([reporter]) => ({
    extensions:
      reporter === undefined
        ? []
        : element({
            name: "errorHandler",
            attributes: {
              implementation: SUBMITTER_CLASS
            }
          })
  }),
  entryModule: ([reporter]) =>
    reporter === undefined
      ? {}
      : {
          imports: [
            `import { ${FEATURE} } from "${PACKAGE_NAME}";`,
            `import { ${exportOf({
              planned: reporter,
              fallback: EXPORT_NAME
            })} as ${EXPORT_NAME} } from ${moduleSpecifier(reporter.file)};`
          ],
          features: [`${FEATURE}(${EXPORT_NAME})`]
        },
  hostProperties: ([reporter]) =>
    reporter === undefined
      ? {}
      : {
          [ERROR_REPORTER_PROPERTY]: JSON.stringify({
            title: reporter.title,
            privacyNotice: reporter.privacyNotice
          })
        }
} satisfies EntrypointKindDefinition<typeof errorReporterSchema, PlannedErrorReporter>;
