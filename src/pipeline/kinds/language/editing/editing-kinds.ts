import { bindKind } from "#src/pipeline/kinds/definition.js";
import type { EntrypointKind } from "#src/pipeline/kinds/definition.js";
import { LANGUAGE_KINDS } from "#src/pipeline/kinds/language/language-kinds.js";

import { codeStyleKind } from "./code-style.ts";
import { formatterKind } from "./formatter.ts";
import { postfixKind } from "./postfix.ts";
import { renameKind } from "./rename.ts";

/** The editing kinds, which `KINDS` lists together: what changes the text or the style of the files they cover. */
export const EDITING_KINDS: readonly EntrypointKind[] = [
  bindKind(postfixKind),
  bindKind(renameKind),
  bindKind(formatterKind),
  bindKind(codeStyleKind)
];

/** Every kind whose entrypoint is a provider `dev` swaps in the running process; a code style is only options. */
export const PROVIDER_KINDS: readonly string[] = [
  ...LANGUAGE_KINDS.map(({ kind }) => kind),
  ...[postfixKind, renameKind, formatterKind].map(({ kind }) => kind)
];
