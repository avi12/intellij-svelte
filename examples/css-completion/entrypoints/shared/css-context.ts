import { cssTags } from "intellij-svelte/css";

import { scanStylesheet, stylesheetRanges } from "./css-scan.ts";

// What the caret is writing in a stylesheet: a selector (and which part of it), a property, or a value; and the
// tags and pseudo-element of the rule around it, which decide what is worth offering.

const LEADING_NAME = /^[a-z][\w-]*/iu;
const PSEUDO_ELEMENT = /::(?<name>[\w-]+)/u;
const COMBINATOR = /[\s>+~,(]/u;
const PROPERTY_BEFORE_COLON = /^(?<property>-{0,2}[a-z][\w-]*)\s*:/iu;
const NESTED_SELECTOR_START = /^[&.#[*:@]/u;

/** What a place in a stylesheet is. */
export const ContextKind = {
  SELECTOR: "selector",
  PROPERTY: "property",
  VALUE: "value"
} as const;

/** The tags and the pseudo-element a rule's selector is about; no tags means a selector the tags do not decide. */
interface RuleTarget {
  readonly tags: readonly string[];
  readonly pseudoElement: string | undefined;
}

/** Where the caret is. `start` is where the word being written begins; the rest of the word is what is typed. */
export type CssContext = RuleTarget &
  (
    | {
        readonly kind: typeof ContextKind.SELECTOR;
        readonly start: number;
        /** The compound selector written so far, such as `progress-bar::-web`. */
        readonly compound: string;
      }
    | {
        readonly kind: typeof ContextKind.PROPERTY;
        readonly start: number;
      }
    | {
        readonly kind: typeof ContextKind.VALUE;
        readonly start: number;
        readonly property: string;
      }
  );

/**
 * The tags and pseudo-element a selector list styles: the last compound of each selector.
 *
 * @param selector - A selector list as written, such as `button, text-field::placeholder`.
 * @returns The tags among them, and the first pseudo-element.
 */
export function targetOf(selector: string) {
  const known = new Set(cssTags());
  const compounds = selector.split(",").map(
    part =>
      part
        .trim()
        .split(/[\s>+~]+/u)
        .at(-1) ?? ""
  );
  const tags = compounds.flatMap(compound => {
    const name = LEADING_NAME.exec(compound)?.[0];
    return name !== undefined && known.has(name) ? [name] : [];
  });
  const pseudoElement = compounds.map(compound => PSEUDO_ELEMENT.exec(compound)?.groups?.["name"]).find(Boolean);
  return {
    tags: [...new Set(tags)],
    pseudoElement
  };
}

function wordStart({ text, offset, from }: { text: string; offset: number; from: number }) {
  let start = offset;
  while (start > from && /[\w-]/u.test(text[start - 1] ?? "")) {
    start -= 1;
  }

  return start;
}

/**
 * What the caret is writing, when it is in a stylesheet.
 *
 * @param options - The file's path and text, and the caret.
 * @returns The context, or `null` outside a stylesheet, in a comment-free gap such as the middle of a string, or
 *   where nothing is offered.
 */
export function contextAt({ path, text, offset }: { path: string; text: string; offset: number }) {
  const range = stylesheetRanges({
    path,
    text
  }).find(({ start, end }) => start <= offset && offset <= end);
  if (!range) {
    return null;
  }

  const { frames, statementStart } = scanStylesheet({
    text,
    range,
    stopAt: offset
  });
  const statement = text.slice(statementStart, offset);
  const inner = frames.at(-1);
  const rule = frames.findLast(frame => frame.isRule && targetOf(frame.prelude).tags.length > 0) ?? inner;
  const target = targetOf(rule?.prelude ?? "");
  const written = statement.trimStart();
  const property = PROPERTY_BEFORE_COLON.exec(written)?.groups?.["property"];
  const isDeclaration = inner?.isRule === true && property !== undefined && !written.startsWith("&");
  if (isDeclaration) {
    const valueFrom = statementStart + statement.indexOf(":") + 1;
    const isCustom = property.startsWith("--");
    return isCustom
      ? null
      : {
          ...target,
          kind: ContextKind.VALUE,
          property: property.toLowerCase(),
          start: wordStart({
            text,
            offset,
            from: valueFrom
          })
        };
  }

  const isSelector = !inner?.isRule || NESTED_SELECTOR_START.test(written);
  if (!isSelector) {
    return {
      ...target,
      kind: ContextKind.PROPERTY,
      start: wordStart({
        text,
        offset,
        from: statementStart
      })
    };
  }

  const compoundStart = statementStart + statement.length - (statement.split(COMBINATOR).at(-1) ?? "").length;
  return {
    ...targetOf(text.slice(compoundStart, offset)),
    kind: ContextKind.SELECTOR,
    compound: text.slice(compoundStart, offset),
    start: compoundStart
  };
}
