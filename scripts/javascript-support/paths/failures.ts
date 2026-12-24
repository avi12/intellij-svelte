import { isDeepStrictEqual } from "node:util";

import type { Source } from "./sources.ts";
import type { Report } from "./wire.ts";

/** The version a source is first written as, and the one an edit makes of it. */
export const FIRST_VERSION = 1;
export const EDITED_VERSION = 2;

/**
 * What did not answer as the language says, one line for each part of a source.
 *
 * @param options - The sources, what was reported, the versions each was to report, and which parts had to.
 * @returns Nothing when every part of every source answered right.
 */
export function failuresOf({
  files,
  reports,
  versions = [FIRST_VERSION],
  isExpected = () => true
}: {
  files: readonly Source[];
  reports: readonly Report[];
  versions?: readonly number[];
  isExpected?: (key: string) => boolean;
}) {
  const last = new Map(reports.map(report => [`${report.key}@${report.version}`, report]));
  return files.flatMap(({ feature, keys }) =>
    keys.filter(isExpected).flatMap(key =>
      versions.flatMap(version => {
        const report = last.get(`${key}@${version}`);
        if (report?.error !== undefined) {
          return [`${key}, version ${version}: ${report.error}`];
        }

        const isRight = report !== undefined && isDeepStrictEqual(report.value, feature.expected);
        return isRight ? [] : [`${key}, version ${version}: ${report ? JSON.stringify(report.value) : "nothing"}`];
      })
    )
  );
}
