import { bindKind } from "#src/pipeline/kinds/definition.js";
import type { EntrypointKind } from "#src/pipeline/kinds/definition.js";

import { codeStyleKind } from "./code-style.ts";
import { formatterKind } from "./formatter.ts";
import { postfixKind } from "./postfix.ts";
import { refactoringKind } from "./refactoring.ts";
import { renameKind } from "./rename.ts";
import { surroundKind } from "./surround.ts";
import { templateFunctionsKind } from "./template-functions.ts";
import { typingKind } from "./typing.ts";

/** The editing kinds, which `KINDS` lists together: what changes the text or the style of the files they cover. */
export const EDITING_KINDS: readonly EntrypointKind[] = [
  bindKind(postfixKind),
  bindKind(surroundKind),
  bindKind(templateFunctionsKind),
  bindKind(renameKind),
  bindKind(refactoringKind),
  bindKind(formatterKind),
  bindKind(codeStyleKind),
  bindKind(typingKind)
];
