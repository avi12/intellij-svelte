import { readFileSync } from "node:fs";

/** What a body that runs under `ModalityState.any()` must not do: it may run inside a modal event, where the model is write-unsafe. */
const RISKY_CALLS =
  /\b(?:LookupManager|LookupImpl|CodeCompletionHandlerBase|CompletionProgressIndicator|WriteCommandAction|runWriteAction|writeAction|WriteAction|PsiDocumentManager|commitDocument|insertString|replaceString|setText)\b/u;
const INVOKE_LATER = "invokeLater(";
const LOOK_AHEAD = 900;
const LOOK_BEHIND = 900;

/**
 * Finds the places in a Kotlin source that schedule model work with `ModalityState.any()`, which the platform
 * rejects as a write-unsafe context. Paint-only uses pass.
 *
 * @param source - The text of a Kotlin file.
 * @returns The 1-based line of each risky `ModalityState.any()` and the call that makes it risky.
 * @example
 *   findRiskyAny("invokeLater({ LookupManager.x() }, ModalityState.any())"); // [{ line: 1, call: "LookupManager" }]
 */
export function findRiskyAny(source: string) {
  const found: {
    line: number;
    call: string;
  }[] = [];
  for (const match of source.matchAll(/ModalityState\.any\(\)/gu)) {
    const index = match.index;
    const start = source.lastIndexOf(INVOKE_LATER, index);
    const isLater = start >= 0 && index - start < LOOK_BEHIND;
    // `invokeLater(body, any)` has its body before the modality, `withContext(EDT + any) { body }` after it
    const window = isLater ? source.slice(start, index) : source.slice(index, index + LOOK_AHEAD);
    const call = RISKY_CALLS.exec(window)?.[0];
    if (call !== undefined) {
      found.push({
        line: source.slice(0, index).split("\n").length,
        call
      });
    }
  }
  return found;
}

/**
 * Reads a file and finds its risky `ModalityState.any()` places.
 *
 * @param file - Path of a Kotlin file.
 * @returns What {@link findRiskyAny} finds.
 * @example
 *   findRiskyAnyIn("host/src/main/kotlin/A.kt");
 */
export function findRiskyAnyIn(file: string) {
  return findRiskyAny(readFileSync(file, "utf8"));
}
