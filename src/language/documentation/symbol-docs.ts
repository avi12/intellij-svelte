import { symbolAt, SymbolKind } from "./locate.ts";
import type { SymbolContext } from "./locate.ts";
import { propTypeNames } from "./prop-type.ts";
import { isNativelyDocumented, isTagNativelyDocumented } from "./web-types.ts";

/** One value a symbol takes, with what it means and, for a name that stands for something larger, what it expands to. */
export interface SymbolValueDoc {
  name: string;
  description?: string | undefined;
  /** What the value stands for, such as the setters of a style key. */
  expands?: string | undefined;
  /** A link to the value's own reference, shown in the value's popup. */
  url?: string | undefined;
  /** The text of that link; "Documentation" when absent. */
  label?: string | undefined;
  /** More links of the value, shown with `url` in one row. */
  links?: readonly SymbolLink[] | undefined;
  /** A picture of the value, drawn above its popup; see {@link SymbolDoc.picture}. */
  picture?: string | undefined;
}

// The start of the `data:` URL an SVG picture travels in; the host draws it, in the text colour, in the popup
const SVG_DATA_URL = "data:image/svg+xml;base64,";

// A markdown image at the start of a description, with the space after it, and a bold title line that directly
// follows it (`**name: value**`): the picture replaces both
const LEADING_IMAGE = /^\s*!\[[^\]]*\]\([^)]*\)\s*(?:\*\*[^*\n]+\*\*[^\S\n]*(?:\n\s*|$))?/u;

/** What a value is made of besides its keywords. */
const CSS_VALUE_PARTS = new Set<SymbolKind>([SymbolKind.CSS_FUNCTION, SymbolKind.CSS_UNIT]);

// The text of a documentation link that names none
const DEFAULT_DOC_LINK_LABEL = "Documentation";

/** The documentation of one symbol: written once, and shown by hover, Ctrl+Q and the completion row alike. */
export interface SymbolDoc {
  kind: SymbolKind;
  name: string;
  /** The symbol it belongs to: the property of a value, the attribute of a value, the object of a member, the tag of an attribute. */
  parent?: string | undefined;
  /** The attribute's tag, for a value of an attribute. */
  owner?: string | undefined;
  title?: string | undefined;
  /**
   * An SVG drawn as an image at the top of the popup, above the text, which stays in `description`. Draw it with
   * `currentColor` and the IDE paints it in the editor's text colour, again when the theme changes. It is the one
   * picture: a markdown image `description` starts with (written for an editor that cannot draw this) is left out.
   *
   * @example
   * picture: '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="none" stroke="currentColor"><path d="M2 8h12"/></svg>'
   */
  picture?: string | undefined;
  /** The grammar of what it accepts, such as `theme | composition`. */
  syntax?: string | undefined;
  description: string;
  values?: readonly SymbolValueDoc[] | undefined;
  expands?: string | undefined;
  example?: string | undefined;
  /** A link to the full reference, drawn as the last row of the popup the way the IDE does for its own docs. */
  url?: string | undefined;
  /** The text of that link, such as "MDN Reference"; "Documentation" when absent. */
  label?: string | undefined;
  /** More links, such as a web page and a platform page for one value: shown with `url` in one footer row. */
  links?: readonly SymbolLink[] | undefined;
}

/** One documentation link: where it goes and what it says. */
export interface SymbolLink {
  url: string;
  label?: string;
}

/** Documentation for a symbol too many to list, such as every resource key: asked for the one under the pointer. */
export type SymbolDocResolver = (context: SymbolContext) => SymbolDoc | undefined;

/** The options of {@link defineSymbolDocs}. */
export interface SymbolDocsOptions {
  /** The symbols that are listed, by kind and name. */
  symbols?: readonly SymbolDoc[];
  /** Resolvers for the symbols that are computed from a table, tried when no listed symbol matches. */
  resolvers?: readonly SymbolDocResolver[];
  /**
   * Documentation by the name of a TypeScript type. A hover on an attribute of a component the file imports, which
   * has no documentation of its own, shows the doc of the type that component declares for the prop in its `Props`.
   */
  types?: Readonly<Record<string, SymbolDoc>>;
}

const ESCAPES: Readonly<Record<string, string>> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;"
};
const ESCAPABLE = /[&<>"]/gu;

function escapeHtml(text: string) {
  return text.replaceAll(ESCAPABLE, character => ESCAPES[character] ?? character);
}

/** What is asked of the documentation: a kind and a name, with what the symbol belongs to when known. */
export interface SymbolQuery {
  kind: SymbolKind;
  name: string;
  parent?: string | undefined;
  owner?: string | undefined;
}

function keyOf({ kind, parent, name }: SymbolQuery) {
  return `${kind}\u0000${parent ?? ""}\u0000${name}`;
}

/**
 * The documentation popup of a symbol as HTML: the signature, the description, the values it takes, what it expands
 * to, an example, and a picture above them all.
 *
 * @example
 * symbolDocHtml({ doc: { kind: "css-property", name: "-x-y", syntax: "<length>", description: "The depth." } });
 * @param options - The documentation of the symbol and whether it ends with its links.
 * @returns The HTML the IDE renders.
 */
export function symbolDocHtml({ doc, isLinked = true }: { doc: SymbolDoc; isLinked?: boolean }) {
  const signature = doc.syntax === undefined ? doc.name : `${doc.name}: ${doc.syntax}`;
  // One picture only: with `picture` given, a picture the description starts with (a markdown image) is left out
  const description = doc.picture === undefined ? doc.description : doc.description.replace(LEADING_IMAGE, "");
  const parts = [`<b>${escapeHtml(doc.title ?? signature)}</b>`, `<p>${escapeHtml(description)}</p>`];
  if (doc.picture !== undefined) {
    parts.unshift(`<img src="${SVG_DATA_URL}${Buffer.from(doc.picture).toString("base64")}">`);
  }

  if (doc.expands !== undefined) {
    parts.push(`<p>Expands to: <code>${escapeHtml(doc.expands)}</code></p>`);
  }

  if (doc.values !== undefined && doc.values.length > 0) {
    const rows = doc.values.map(({ name, description, expands }) => {
      const meaning = [description, expands === undefined ? undefined : `expands to ${expands}`]
        .filter(part => part !== undefined)
        .join(" - ");
      return `<li><code>${escapeHtml(name)}</code>${meaning === "" ? "" : ` - ${escapeHtml(meaning)}`}</li>`;
    });
    parts.push(`<p>Values:</p><ul>${rows.join("")}</ul>`);
  }

  if (doc.example !== undefined) {
    parts.push(`<p>Example:</p><pre>${escapeHtml(doc.example)}</pre>`);
  }

  const footer = isLinked ? linksFooter([doc]) : "";
  if (footer !== "") {
    parts.push(footer);
  }

  return parts.join("");
}

function docLinkHtml(link: SymbolLink) {
  return `<a href="${escapeHtml(link.url)}">${escapeHtml(link.label ?? DEFAULT_DOC_LINK_LABEL)}</a>`;
}

function linksOf(doc: SymbolDoc) {
  const own =
    doc.url === undefined
      ? []
      : [
          {
            url: doc.url,
            ...(doc.label === undefined ? {} : { label: doc.label })
          }
        ];
  return [...own, ...(doc.links ?? [])];
}

/**
 * One source of documentation for every symbol a plugin adds, in every language of a file: CSS properties, values
 * and custom properties, component tags, attributes and their values, directives, snippets, script identifiers,
 * members, option keys and strings. `hover` answers a hover provider, `htmlFor` gives the same text to a completion
 * row, so the popups of a symbol never differ. A tag or attribute the web-types of the file's project document (its own
 * `package.json` `web-types`, or a dependency's) gets no second page: the IDE already shows one, so its hover is empty
 * and a hover on one of its values shows the value alone, while resolvers still answer for it as a value's parent.
 *
 * @example
 * const docs = defineSymbolDocs({ symbols: [{ kind: SymbolKind.CSS_PROPERTY, name: "-x-y", description: "Does y." }] });
 * export default defineHover({ filePatterns: ["*.svelte"], run: docs.hover });
 * @param options - The listed symbols and the resolvers of tables too large to list.
 * @returns `hover`, `htmlFor`, `find` and `list`.
 */
export function defineSymbolDocs({ symbols = [], resolvers = [], types = {} }: SymbolDocsOptions) {
  const listed = new Map(symbols.map(doc => [keyOf(doc), doc]));

  function find({ kind, name, parent, owner }: SymbolQuery) {
    const context = {
      kind,
      name,
      start: 0,
      end: 0,
      ...(parent === undefined ? {} : { parent }),
      ...(owner === undefined ? {} : { owner })
    } satisfies SymbolContext;
    const scoped = {
      kind,
      name,
      parent: parent ?? owner
    };
    return (
      listed.get(keyOf(scoped)) ??
      listed.get(
        keyOf({
          kind,
          name
        })
      ) ??
      resolvers.map(resolve => resolve(context)).find(Boolean)
    );
  }

  // The docs of a place, its own first; a value closes with its parent's page unless the IDE documents that parent. A
  // function or a number in a declaration is a value of the property too, under the name it is written with
  function chain({
    context,
    written,
    isParentNative
  }: {
    context: SymbolContext;
    written: string;
    isParentNative: boolean;
  }) {
    const isPartOfValue = CSS_VALUE_PARTS.has(context.kind) && context.parent !== undefined;
    const own =
      find(context) ??
      (isPartOfValue
        ? find({
            ...context,
            kind: SymbolKind.CSS_VALUE,
            name: written
          })
        : undefined);
    const isValue =
      isPartOfValue || context.kind === SymbolKind.CSS_VALUE || context.kind === SymbolKind.MARKUP_ATTRIBUTE_VALUE;
    if (!isValue || context.parent === undefined) {
      return own === undefined ? [] : [own];
    }

    const isInMarkup = context.kind === SymbolKind.MARKUP_ATTRIBUTE_VALUE;
    const parentKind = isInMarkup ? SymbolKind.MARKUP_ATTRIBUTE : SymbolKind.CSS_PROPERTY;
    const parent = find({
      kind: parentKind,
      name: context.parent,
      parent: context.owner
    });
    const named = parent?.values?.find(({ name }) => name === context.name || name === written);
    const asValue =
      own ??
      (parent === undefined || named === undefined
        ? undefined
        : valueDoc({
            context,
            named,
            parent
          }));
    return [asValue, isParentNative ? undefined : parent].filter(doc => doc !== undefined);
  }

  return {
    /** The documentation of the stretch of text under the pointer, or null where there is none. */
    hover({ text, path, offset }: { text: string; path?: string | undefined; offset: number }) {
      const context = symbolAt({
        text,
        path,
        offset
      });
      if (context === null) {
        return null;
      }

      const isNative = isNativeAttribute({
        context,
        path
      });
      const isAttribute = context.kind === SymbolKind.MARKUP_ATTRIBUTE;
      const isNativeTag =
        context.kind === SymbolKind.MARKUP_TAG &&
        path !== undefined &&
        isTagNativelyDocumented({
          file: path,
          tag: context.name
        });
      if (isNativeTag || (isAttribute && isNative)) {
        return null;
      }

      const docs = chain({
        context,
        written: text.slice(context.start, context.end),
        isParentNative: isNative
      });
      const isBareAttribute = docs.length === 0 && isAttribute && context.owner !== undefined;
      if (isBareAttribute && path !== undefined) {
        const typeDoc = propTypeNames({
          text,
          path,
          tag: context.owner ?? "",
          attribute: context.name
        })
          .map(name => types[name])
          .find(doc => doc !== undefined);
        if (typeDoc !== undefined) {
          docs.push(typeDoc);
        }
      }

      if (docs.length === 0) {
        return null;
      }

      return {
        start: context.start,
        end: context.end,
        html:
          docs
            .map(doc =>
              symbolDocHtml({
                doc,
                isLinked: false
              })
            )
            .join("<hr>") + linksFooter(docs)
      };
    },
    /** The popup HTML of a symbol by kind and name, for a completion row; undefined when none is written. */
    htmlFor(query: SymbolQuery) {
      const doc = find(query);
      return doc === undefined ? undefined : symbolDocHtml({ doc });
    },
    find,
    /** Every listed symbol of a kind, optionally of one parent, in the order written. */
    list({ kind, parent }: { kind: SymbolKind; parent?: string }) {
      return symbols.filter(doc => doc.kind === kind && (parent === undefined || doc.parent === parent));
    }
  };
}

// An attribute, or the attribute of a value, that the web-types of the file's project document: the IDE shows its
// own page for it, so a second page of the same attribute is left out
function isNativeAttribute({ context, path }: { context: SymbolContext; path: string | undefined }) {
  const attribute = context.kind === SymbolKind.MARKUP_ATTRIBUTE_VALUE ? context.parent : context.name;
  const isMarkup = context.kind === SymbolKind.MARKUP_ATTRIBUTE || context.kind === SymbolKind.MARKUP_ATTRIBUTE_VALUE;
  if (!isMarkup || attribute === undefined || context.owner === undefined || path === undefined) {
    return false;
  }

  return isNativelyDocumented({
    file: path,
    tag: context.owner,
    attribute
  });
}

// The links of a value and of the property it belongs to close the popup in one row, the value's first; a page both
// name is linked once
function linksFooter(docs: readonly SymbolDoc[]) {
  const seen = new Set<string>();
  const links = docs.flatMap(linksOf).filter(link => !seen.has(link.url) && seen.add(link.url));
  return links.length === 0 ? "" : `<p>${links.map(docLinkHtml).join(" | ")}</p>`;
}

function valueDoc({ context, named, parent }: { context: SymbolContext; named: SymbolValueDoc; parent: SymbolDoc }) {
  return {
    kind: context.kind,
    name: context.name,
    parent: parent.name,
    title: `${parent.name}: ${named.name}`,
    description: named.description ?? `A value of ${parent.name}.`,
    ...(named.expands === undefined ? {} : { expands: named.expands }),
    ...(named.url === undefined ? {} : { url: named.url }),
    ...(named.label === undefined ? {} : { label: named.label }),
    ...(named.links === undefined ? {} : { links: named.links }),
    ...(named.picture === undefined ? {} : { picture: named.picture })
  } satisfies SymbolDoc;
}
