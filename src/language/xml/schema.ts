// An XML dialect described once, which then completes, checks and documents its files: what the IDE's XML DOM does.

import type { DocumentPosition, LanguageDocument } from "#src/protocol/areas/language/document/language-document.js";
import { DiagnosticSeverity } from "#src/protocol/areas/language/insight/diagnostics.js";
import type { Diagnostic } from "#src/protocol/areas/language/insight/diagnostics.js";

import { parseXml } from "./parse.ts";
import type { XmlElement } from "./parse.ts";

/** What an attribute may hold. */
export interface XmlAttributeSchema {
  readonly isRequired?: boolean;
  /** The only values allowed, which completion offers. */
  readonly values?: readonly string[];
  /** HTML shown on hover and beside the suggestion. */
  readonly documentation?: string;
}

/** What an element may hold. */
export interface XmlElementSchema<Name extends string = string> {
  readonly attributes?: Readonly<Record<string, XmlAttributeSchema>>;
  readonly children?: readonly Name[];
  readonly documentation?: string;
}

/** An XML dialect: the root element's name, and every element by name. */
export interface XmlSchema<Name extends string = string> {
  readonly root: NoInfer<Name>;
  readonly elements: Readonly<Record<Name, XmlElementSchema<NoInfer<Name>>>>;
}

const TAG_BEING_TYPED = /<(?<partial>[\w.:-]*)$/u;
const ATTRIBUTE_NAME_PLACE = /\s(?<partial>[\w.:-]*)$/u;

function flatten(element: XmlElement) {
  return [element, ...element.getElementsByTagName("*")];
}

function contains({ start, end, offset }: { start: number; end: number; offset: number }) {
  return offset >= start && offset <= end;
}

/**
 * Describes an XML dialect and returns what `defineCompletion`, `defineDiagnostics` and `defineHover` take as `run`.
 *
 * @example
 * const config = defineXmlSchema({ root: "server", elements: { server: { attributes: { port: {} } } } });
 * export const diagnostics = defineDiagnostics({ filePatterns: ["server.xml"], run: config.diagnose });
 * export const completion = defineCompletion({ filePatterns: ["server.xml"], run: config.complete });
 * @param schema - The root element and every element.
 * @returns `complete`, `diagnose` and `hover`.
 */
export function defineXmlSchema<Name extends string>(schema: XmlSchema<Name>) {
  const elements = new Map<string, XmlElementSchema>(Object.entries<XmlElementSchema<Name>>(schema.elements));

  function problemsOf(element: XmlElement) {
    const nameRange = {
      start: element.start + 1,
      end: element.start + 1 + element.tagName.length
    };
    const problems: Diagnostic[] = [];
    function report({ message, start, end }: { message: string; start: number; end: number }) {
      problems.push({
        message,
        start,
        end,
        severity: DiagnosticSeverity.ERROR
      });
    }

    const { tagName, parent } = element;
    const allowed = parent ? (elements.get(parent.tagName)?.children ?? []) : [schema.root];
    // An unknown parent is already reported, and says nothing about its children
    const isMisplaced = (!parent || elements.has(parent.tagName)) && !allowed.includes(tagName);
    if (isMisplaced) {
      report({
        message: parent ? `<${parent.tagName}> cannot contain <${tagName}>` : `the root element is <${schema.root}>`,
        ...nameRange
      });
    }

    const known = elements.get(tagName);
    if (!known) {
      return problems;
    }

    const attributes = known.attributes ?? {};
    for (const [name, { isRequired }] of Object.entries(attributes)) {
      if (isRequired && element.getAttribute(name) === null) {
        report({
          message: `<${tagName}> needs the attribute ${name}`,
          ...nameRange
        });
      }
    }

    for (const { name, value, nameStart, nameEnd, valueStart, valueEnd } of element.attributes) {
      const isNamespace = name === "xmlns" || name.includes(":");
      const expected = Object.hasOwn(attributes, name) ? attributes[name] : undefined;
      if (!expected) {
        if (!isNamespace) {
          report({
            message: `<${tagName}> has no attribute ${name}`,
            start: nameStart,
            end: nameEnd
          });
        }
      } else if (expected.values && !expected.values.includes(value)) {
        report({
          message: `${name} is one of ${expected.values.join(", ")}`,
          start: valueStart,
          end: valueEnd
        });
      }
    }

    return problems;
  }

  /** The element whose start tag or content the offset is in, the deepest first. */
  function elementAt({ root, offset }: { root: XmlElement | null; offset: number }) {
    return root ? flatten(root).findLast(({ start, end }) => offset > start && offset < end + 1) : undefined;
  }

  return {
    diagnose({ text }: LanguageDocument) {
      const { documentElement, errors } = parseXml(text);
      return [
        ...errors.map(error => ({
          ...error,
          severity: DiagnosticSeverity.ERROR
        })),
        ...(documentElement ? flatten(documentElement).flatMap(problemsOf) : [])
      ];
    },
    complete({ text, offset }: DocumentPosition) {
      const before = text.slice(0, offset);
      const typing = TAG_BEING_TYPED.exec(before);
      if (typing) {
        // The tag being typed is left out, so the element around it is found
        const { documentElement, errors } = parseXml(before.slice(0, typing.index));
        // The innermost element reported as not closed is the one being typed in
        const around = documentElement
          ? flatten(documentElement).findLast(({ start }) => errors.some(error => error.start === start))
          : undefined;
        const names = around ? (elements.get(around.tagName)?.children ?? []) : [schema.root];
        return names.map(name => ({
          label: name,
          documentation: elements.get(name)?.documentation,
          replaceStart: offset - (typing.groups?.["partial"]?.length ?? 0),
          replaceEnd: offset
        }));
      }

      const element = elementAt({
        root: parseXml(text).documentElement,
        offset
      });
      const isInStartTag = element !== undefined && offset < element.contentStart;
      if (!isInStartTag) {
        return [];
      }

      const attributes = elements.get(element.tagName)?.attributes ?? {};
      const inValue = element.attributes.find(({ valueStart, valueEnd }) =>
        contains({
          start: valueStart,
          end: valueEnd,
          offset
        })
      );
      if (inValue) {
        return (attributes[inValue.name]?.values ?? []).map(value => ({
          label: value,
          replaceStart: inValue.valueStart,
          replaceEnd: inValue.valueEnd
        }));
      }

      const partial = ATTRIBUTE_NAME_PLACE.exec(before)?.groups?.["partial"];
      if (partial === undefined) {
        return [];
      }

      return Object.entries(attributes)
        .filter(([name]) => element.getAttribute(name) === null)
        .map(([name, { documentation }]) => ({
          label: name,
          insertText: `${name}=""`,
          documentation,
          replaceStart: offset - partial.length,
          replaceEnd: offset
        }));
    },
    hover({ text, offset }: DocumentPosition) {
      const element = elementAt({
        root: parseXml(text).documentElement,
        offset
      });
      if (!element) {
        return null;
      }

      const known = elements.get(element.tagName);
      const nameStart = element.start + 1;
      const nameEnd = nameStart + element.tagName.length;
      const attribute = element.attributes.find(({ nameStart: start, nameEnd: end }) =>
        contains({
          start,
          end,
          offset
        })
      );
      const documentation = attribute ? known?.attributes?.[attribute.name]?.documentation : known?.documentation;
      const isOnName =
        attribute !== undefined ||
        contains({
          start: nameStart,
          end: nameEnd,
          offset
        });
      if (!isOnName || documentation === undefined) {
        return null;
      }

      return {
        start: attribute?.nameStart ?? nameStart,
        end: attribute?.nameEnd ?? nameEnd,
        html: documentation
      };
    }
  };
}
