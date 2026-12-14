// The one list of the kinds whose entrypoint is a provider, which `dev` swaps in the running process

import { EXECUTION_PROVIDER_KINDS } from "#src/pipeline/kinds/execution/execution-provider-kinds.js";
import { EDITING_KINDS } from "#src/pipeline/kinds/language/editing/editing-kinds.js";
import { LANGUAGE_KINDS } from "#src/pipeline/kinds/language/language-kinds.js";
import { NAVIGATION_KINDS } from "#src/pipeline/kinds/navigation/navigation-kinds.js";

import { FEEDING_KINDS } from "./feeding-kinds.ts";

// A code style is only options: it has no provider to swap
const OPTIONS_ONLY = "codeStyle";

/** Every provider kind's name; a development run imports none of their entrypoints, so an edit never restarts it. */
export const PROVIDER_KINDS: readonly string[] = [
  ...new Set(
    [...LANGUAGE_KINDS, ...EDITING_KINDS, ...NAVIGATION_KINDS, ...EXECUTION_PROVIDER_KINDS]
      .map(({ kind }) => kind)
      .filter(kind => kind !== OPTIONS_ONLY)
      .concat(
        "colors",
        "vcs-log-column",
        "build-system",
        "file-icons",
        "file-decorations",
        "vcs",
        "hierarchy",
        "spelling",
        ...FEEDING_KINDS.map(({ kind }) => kind)
      )
  )
];
