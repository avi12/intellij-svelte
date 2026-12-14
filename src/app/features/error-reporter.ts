import type { PluginFeatureContext } from "#src/app/feature.js";
import type { ErrorReporterOptions } from "#src/pipeline/kinds/error-reporter.js";
import { errorReportAnswerSchema, ErrorReportsMessageType } from "#src/protocol/areas/platform/error-reports.js";

/**
 * Answers the IDE's report button with the plugin's `submit`. What `submit` throws travels back to the host, which
 * tells the user the report failed; what it returns is checked, so a bad `url` fails there too, naming the field.
 *
 * @example
 * runPlugin({ features: [errorReporterFeature({ submit: async report => ({ url: await fileIssue(report) }) })] });
 * // the IDE's "Report" button now calls fileIssue
 * @param reporter - What `error-reporter.ts` exports.
 * @returns The feature `runPlugin` attaches.
 */
export function errorReporterFeature(reporter: Pick<ErrorReporterOptions, "submit">) {
  return ({ link, connected }: PluginFeatureContext) =>
    link.onMessage(ErrorReportsMessageType.SUBMIT_ERROR_REPORT, async ({ data: report }) => {
      await connected;
      return errorReportAnswerSchema.parse((await reporter.submit(report)) ?? {});
    });
}
