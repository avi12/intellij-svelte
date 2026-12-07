// The one list of the kinds whose entrypoint is a provider, which `dev` swaps in the running process

import { EDITING_KINDS } from "#src/pipeline/kinds/language/editing/editing-kinds.js";
import { LANGUAGE_KINDS } from "#src/pipeline/kinds/language/language-kinds.js";
import { NAVIGATION_KINDS } from "#src/pipeline/kinds/navigation/navigation-kinds.js";

// A code style is only options: it has no provider to swap
const OPTIONS_ONLY = "codeStyle";

/** Every provider kind's name; a development run imports none of their entrypoints, so an edit never restarts it. */
export const PROVIDER_KINDS: readonly string[] = [
  ...new Set(
    [...LANGUAGE_KINDS, ...EDITING_KINDS, ...NAVIGATION_KINDS]
      .map(({ kind }) => kind)
      .filter(kind => kind !== OPTIONS_ONLY)
      .concat("colors", "column", "buildsystem", "icons", "tree", "vcs")
  )
];
