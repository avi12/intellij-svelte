import { parse } from "svelte/compiler";
import type { AST } from "svelte/compiler";

import type { ThemeOptions } from "./types.ts";

/** The selectors that are not a component of the IDE. */
const Selector = {
  ROOT: ":root",
  ALL: "*",
  EDITOR: "::editor",
  EMPTY_FRAME: "::empty-frame"
} as const;

const TEXT_ATTRIBUTE = /^::editor\(\s*([\w.]+)\s*\)$/u;
const COMPONENT = /^[A-Za-z][\w-]*(?:\.[A-Za-z][\w-]*)*$/u;
const VARIABLE = /var\(\s*--([\w-]+)\s*\)/gu;
const URL_VALUE = /^url\(\s*(["']?)(.+?)\1\s*\)$/u;
const NUMBER = /^-?\d+(?:\.\d+)?$/u;
const PERCENT = /^(\d+)%$/u;
const WHOLE_PERCENT = 100;
const CUSTOM_PREFIX = "--";
const QUOTED = /^(["'])(.*)\1$/u;

/** `text-decoration` and `outline` words, with the effect of the editor each one is. */
const DECORATIONS = [
  {
    words: ["underline", "wavy"],
    effect: "wave"
  },
  {
    words: ["underline", "dotted"],
    effect: "dotted"
  },
  {
    words: ["underline", "bold"],
    effect: "boldUnderline"
  },
  {
    words: ["underline"],
    effect: "underline"
  },
  {
    words: ["line-through"],
    effect: "strikeout"
  }
] as const;

interface Declaration {
  readonly property: string;
  readonly value: string;
}

/** What a rule is read with: the file, and its selector, for errors. */
interface Where {
  readonly file: string;
  readonly selector: string;
}

// `var(--accent)` is the palette entry `accent`, which the theme refers to by name.
function plain(value: string) {
  return value.replaceAll(VARIABLE, "$1").replace(QUOTED, "$2").trim();
}

function uiValue(value: string) {
  const text = plain(value);
  if (NUMBER.test(text)) {
    return Number(text);
  }

  const isBoolean = text === "true" || text === "false";
  return isBoolean ? text === "true" : text;
}

interface UnknownProperty extends Where {
  readonly property: string;
  readonly expected: string;
}

function unknownProperty({ file, selector, property, expected }: UnknownProperty) {
  return new Error(`${file}: ${selector} has no property "${property}": use ${expected}`);
}

function background({ declarations, ...where }: Where & { declarations: readonly Declaration[] }) {
  let image: string | undefined;
  let opacity: number | undefined;
  for (const { property, value } of declarations) {
    if (property === "background-image") {
      image = URL_VALUE.exec(value)?.[2];

      if (image === undefined) {
        throw new Error(`${where.file}: ${where.selector} background-image is ${value}: write url("images/x.png")`);
      }
    } else if (property === "opacity") {
      const percent = PERCENT.exec(value)?.[1];
      opacity = percent === undefined ? Math.round(Number(value) * WHOLE_PERCENT) : Number(percent);
    } else {
      throw unknownProperty({
        ...where,
        property,
        expected: "background-image and opacity"
      });
    }
  }

  if (image === undefined) {
    return undefined;
  }

  return opacity === undefined
    ? { image }
    : {
        image,
        opacity
      };
}

function decoration({ value, ...where }: Where & { value: string }) {
  const words = plain(value).split(/\s+/u);
  const match = DECORATIONS.find(candidate => candidate.words.every(word => words.includes(word)));
  const keywords: ReadonlySet<string> = new Set(match?.words);
  const color = words.find(word => !keywords.has(word) && word !== "solid");
  if (match === undefined || color === undefined) {
    throw new Error(
      `${where.file}: ${where.selector} text-decoration is "${value}": write underline or line-through ` +
        "(an underline may be wavy, dotted or bold) and a colour"
    );
  }

  return { [match.effect]: color };
}

function textAttributes({ declarations, ...where }: Where & { declarations: readonly Declaration[] }) {
  const attributes: Record<string, unknown> = {};
  const font = new Set<string>();
  for (const { property, value } of declarations) {
    switch (property) {
      case "color":
        attributes["foreground"] = plain(value);
        break;
      case "background":
      case "background-color":
        attributes["background"] = plain(value);
        break;
      case "font-weight":
      case "font-style":
        font.add(value);
        break;
      case "text-decoration":
        attributes["effects"] = decoration({
          ...where,
          value
        });
        break;
      case "outline":
        attributes["effects"] = { boxed: plain(value).split(/\s+/u).at(-1) };
        break;
      case "--error-stripe":
        attributes["errorStripe"] = plain(value);
        break;
      case "--inherits":
        attributes["inheritsFrom"] = plain(value);
        break;
      default:
        throw unknownProperty({
          ...where,
          property,
          expected:
            "color, background-color, font-weight, font-style, text-decoration, outline, --error-stripe or --inherits"
        });
    }
  }

  if (font.size > 0) {
    const words = ["bold", "italic"].filter(word => font.has(word));
    attributes["fontStyle"] = words.length === 0 ? "normal" : words.join(" ");
  }

  return attributes;
}

function rulesOf({ source, file }: { source: string; file: string }) {
  const stylesheet = parse(source, { modern: true }).css;
  const rules: (Where & { declarations: readonly Declaration[] })[] = [];
  for (const node of stylesheet?.children ?? []) {
    if (node.type !== "Rule") {
      throw new Error(`${file}: @${node.name} is not part of a theme: use light-dark() for the two themes`);
    }

    const declarations = node.block.children.map((child: AST.CSS.Block["children"][number]) => {
      if (child.type !== "Declaration") {
        throw new Error(`${file}: a rule of a theme cannot be nested`);
      }

      return child;
    });
    const prelude = source.slice(node.prelude.start, node.prelude.end);
    for (const selector of prelude.split(",")) {
      rules.push({
        file,
        selector: selector.trim(),
        declarations
      });
    }
  }

  return rules;
}

function isPalette({ property }: Declaration) {
  return property.startsWith(CUSTOM_PREFIX);
}

/** The entry for `key`, or nothing when the stylesheet says nothing there. */
function said({ key, value }: { key: string; value: object }) {
  return Object.keys(value).length > 0 ? { [key]: value } : {};
}

/**
 * Reads the look of a theme from the `<style>` of a `.theme.svelte` file: `:root` holds the palette (`--accent`) and
 * the background picture, a component's name styles it (`ToolWindow { background: ... }` is `ToolWindow.background`),
 * `*` every component, `::editor` the editor's colours and `::editor(KEY)` one of its text attributes.
 *
 * @example
 * readThemeStyle({ source: "<style>Button.default { startBackground: #3574f0; }</style>", file: "dusk.theme.svelte" });
 * @param options - The text of the file, and its path for errors.
 * @returns The parts of `ThemeOptions` the stylesheet says.
 */
export function readThemeStyle({ source, file }: { source: string; file: string }) {
  const colors: Record<string, string> = {};
  const components: Record<string, unknown> = {};
  const wildcard: Record<string, string> = {};
  const editorColors: Record<string, string> = {};
  const attributes: Record<string, unknown> = {};
  const pictures: Record<string, unknown> = {};
  for (const rule of rulesOf({
    source,
    file
  })) {
    const { selector, declarations } = rule;
    const attributeKey = TEXT_ATTRIBUTE.exec(selector)?.[1];
    if (attributeKey !== undefined) {
      attributes[attributeKey] = textAttributes(rule);
    } else if (selector === Selector.ROOT) {
      for (const { property, value } of declarations.filter(isPalette)) {
        colors[property.slice(CUSTOM_PREFIX.length)] = plain(value);
      }

      const picture = background({
        ...rule,
        declarations: declarations.filter(declaration => !isPalette(declaration))
      });
      if (picture !== undefined) {
        pictures["background"] = picture;
      }
    } else if (selector === Selector.EMPTY_FRAME) {
      pictures["emptyFrameBackground"] = background(rule);
    } else if (selector === Selector.EDITOR) {
      for (const { property, value } of declarations) {
        editorColors[property] = plain(value);
      }
    } else if (selector === Selector.ALL) {
      for (const { property, value } of declarations) {
        wildcard[property] = plain(value);
      }
    } else if (COMPONENT.test(selector)) {
      for (const { property, value } of declarations) {
        components[`${selector}.${property}`] = uiValue(value);
      }
    } else {
      throw new Error(
        `${file}: "${selector}" is no selector of a theme: use :root, *, a component's name (Button.default), ` +
          "::editor, ::editor(KEY) or ::empty-frame"
      );
    }
  }

  if (Object.keys(wildcard).length > 0) {
    components[Selector.ALL] = wildcard;
  }

  const editorScheme = {
    ...said({
      key: "colors",
      value: editorColors
    }),
    ...said({
      key: "attributes",
      value: attributes
    })
  };
  const style: Partial<Record<keyof ThemeOptions, unknown>> = {
    ...said({
      key: "colors",
      value: colors
    }),
    ...said({
      key: "ui",
      value: components
    }),
    ...said({
      key: "editorScheme",
      value: editorScheme
    }),
    ...pictures
  };
  return style;
}
