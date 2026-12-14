import { bindKind } from "#src/pipeline/kinds/definition.js";
import type { EntrypointKind } from "#src/pipeline/kinds/definition.js";

import { codeStyleKind } from "./code-style.ts";
import { editorActionsKind } from "./editor-actions.ts";
import { formatterKind } from "./formatter.ts";
import { refactoringKind } from "./refactoring/refactoring.ts";
import { renameKind } from "./refactoring/rename.ts";
import { postfixKind } from "./templates/postfix.ts";
import { surroundKind } from "./templates/surround.ts";
import { templateFunctionsKind } from "./templates/template-functions.ts";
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
  bindKind(typingKind),
  bindKind(editorActionsKind)
];
