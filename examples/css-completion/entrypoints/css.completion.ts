import { cssPseudoClasses, cssPseudoElements, cssTags } from "intellij-svelte/css";
import { defineCompletion } from "intellij-svelte/entrypoints";

import { contextAt, ContextKind } from "./shared/css-context.ts";
import type { CssContext } from "./shared/css-context.ts";
import { cssPropertyRows, isReadBy, propertyDocs, propertyNamed, pseudoDocs, tagDocs } from "./shared/css-docs.ts";

const TRIGGER_CHARACTERS = [":", " "] as const;
const COMPOUND = /^(?<head>[^:]*)(?<colons>:*)(?<typed>[\w-]*)$/u;
const TAG_WORD = /^[a-z-]*$/iu;
const PART_COLONS = 2;
const STATE_COLONS = 1;

function isOnTag({ tags, on }: { tags: readonly string[]; on: readonly string[] | undefined }) {
  return on === undefined || tags.length === 0 || tags.some(tag => on.includes(tag));
}

function selectorItems({ context, offset }: { context: Extract<CssContext, { kind: "selector" }>; offset: number }) {
  const { head = "", colons = "", typed = "" } = COMPOUND.exec(context.compound)?.groups ?? {};
  const range = {
    replaceStart: offset - typed.length,
    replaceEnd: offset
  };
  if (colons.length === PART_COLONS) {
    return cssPseudoElements()
      .filter(({ tags: on }) =>
        isOnTag({
          tags: context.tags,
          on
        })
      )
      .map(({ name }) => ({
        label: name,
        detail: "part",
        documentation:
          pseudoDocs({
            name,
            isElement: true
          }) ?? undefined,
        ...range
      }));
  }

  if (colons.length === STATE_COLONS) {
    return cssPseudoClasses()
      .filter(({ tags: on }) =>
        isOnTag({
          tags: context.tags,
          on
        })
      )
      .map(({ name }) => ({
        label: name,
        detail: "state",
        documentation:
          pseudoDocs({
            name,
            isElement: false
          }) ?? undefined,
        ...range
      }));
  }

  if (!TAG_WORD.test(head)) {
    return [];
  }

  return cssTags().map(tag => ({
    label: tag,
    detail: "component",
    documentation: tagDocs(tag) ?? undefined,
    replaceStart: context.start,
    replaceEnd: offset
  }));
}

function propertyItems({ context, offset }: { context: Extract<CssContext, { kind: "property" }>; offset: number }) {
  const part = cssPseudoElements().find(({ name }) => name === context.pseudoElement);
  return cssPropertyRows()
    .filter(property =>
      isReadBy({
        property,
        tags: context.tags
      })
    )
    .filter(property => !part || property.keys.some(key => part.keys.includes(key)))
    .map(({ name, accepts }) => ({
      label: name,
      insertText: `${name}: `,
      detail: accepts,
      documentation: propertyDocs(name) ?? undefined,
      replaceStart: context.start,
      replaceEnd: offset
    }));
}

function valueItems({ context, offset }: { context: Extract<CssContext, { kind: "value" }>; offset: number }) {
  return (propertyNamed(context.property)?.values ?? []).map(value => ({
    label: value,
    detail: context.property,
    replaceStart: context.start,
    replaceEnd: offset
  }));
}

export const completion = defineCompletion({
  filePatterns: ["*.svelte", "*.css"],
  triggerCharacters: TRIGGER_CHARACTERS,
  run({ path, text, offset }) {
    const context = contextAt({
      path,
      text,
      offset
    });
    if (context === null) {
      return [];
    }

    if (context.kind === ContextKind.SELECTOR) {
      return selectorItems({
        context,
        offset
      });
    }

    if (context.kind === ContextKind.PROPERTY) {
      return propertyItems({
        context,
        offset
      });
    }

    return valueItems({
      context,
      offset
    });
  }
});
