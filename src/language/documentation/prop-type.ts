import { readFileSync } from "node:fs";
import path from "node:path";

import { parse } from "svelte/compiler";

const IGNORED_TYPES = new Set(["undefined", "null", "string", "number", "boolean", "unknown", "any", "never"]);

interface Node {
  type: string;
  [key: string]: unknown;
}

function isNode(value: unknown): value is Node {
  return typeof value === "object" && value !== null && "type" in value && typeof value.type === "string";
}

function listOf(value: unknown) {
  return Array.isArray(value) ? value.filter(isNode) : [];
}

function children(node: Node) {
  return Object.values(node)
    .flatMap(value => (Array.isArray(value) ? value : [value]))
    .filter(isNode);
}

function scriptBody(source: string) {
  try {
    const { instance } = parse(source, {
      modern: true,
      loose: true
    });
    return listOf(instance?.content.body);
  } catch {
    return [];
  }
}

function identifierName(node: unknown) {
  const name = isNode(node) ? node["name"] : undefined;
  return isNode(node) && node.type === "Identifier" && typeof name === "string" ? name : undefined;
}

// A qualified name (`A.B.C`) is a chain of `left` nodes ending in an identifier
function nameOf(node: unknown) {
  const parts: string[] = [];
  let current = node;
  while (isNode(current) && current.type === "TSQualifiedName") {
    parts.unshift(identifierName(current["right"]) ?? "");
    current = current["left"];
  }

  const head = identifierName(current);
  return head === undefined ? undefined : [head, ...parts].join(".");
}

// Every type name a node mentions, walking the tree with a stack
function typeNamesIn(root: Node) {
  const names: string[] = [];
  const pending = [root];
  for (let node = pending.pop(); node !== undefined; node = pending.pop()) {
    const name = node.type === "TSTypeReference" ? nameOf(node["typeName"]) : undefined;
    if (name !== undefined && !IGNORED_TYPES.has(name)) {
      names.push(name);
    }

    pending.push(...children(node).reverse());
  }

  return names;
}

function propsMembers(body: readonly Node[]) {
  return body
    .map(statement => (isNode(statement["declaration"]) ? statement["declaration"] : statement))
    .flatMap(declaration => {
      if (declaration.type === "TSInterfaceDeclaration" && nameOf(declaration["id"]) === "Props") {
        const interfaceBody = declaration["body"];
        return isNode(interfaceBody) ? listOf(interfaceBody["body"]) : [];
      }

      const literal = declaration["typeAnnotation"];
      const isPropsAlias =
        declaration.type === "TSTypeAliasDeclaration" &&
        nameOf(declaration["id"]) === "Props" &&
        isNode(literal) &&
        literal.type === "TSTypeLiteral";
      return isPropsAlias ? listOf(literal["members"]) : [];
    });
}

function importedFile({ text, path: file, tag }: { text: string; path: string; tag: string }) {
  for (const statement of scriptBody(text)) {
    const source = statement["source"];
    const isTagImport =
      statement.type === "ImportDeclaration" &&
      listOf(statement["specifiers"]).some(specifier => nameOf(specifier["local"]) === tag);
    const hasSource = isTagImport && isNode(source);
    const specifier = hasSource ? source["value"] : undefined;
    const isRelative = typeof specifier === "string" && specifier.startsWith(".");
    if (isRelative) {
      return path.resolve(path.dirname(file), specifier);
    }
  }

  return null;
}

/**
 * The type names a component declares for one of its props, read (with the Svelte compiler's AST) from the `Props`
 * interface or type alias of the `.svelte` file the tag is imported from: what a hover on the attribute can document
 * when the component itself wrote no JSDoc. Built-in types (`string`, `undefined` ...) are left out. Empty when the
 * component is not a relative import, has no `Props`, or does not declare the prop.
 *
 * @example
 * propTypeNames({ text: '<script>import Card from "./Card.svelte";</script>', path: "/a/b.svelte", tag: "Card", attribute: "glyph" });
 * // ["GlyphInput"] when Card.svelte declares `interface Props { glyph: GlyphInput }`
 * @param options - The document `text` and `path` the tag is in, the `tag` name and the `attribute` name.
 * @returns The type names of the prop, in the order written.
 */
export function propTypeNames({
  text,
  path: file,
  tag,
  attribute
}: {
  text: string;
  path: string;
  tag: string;
  attribute: string;
}) {
  const component = importedFile({
    text,
    path: file,
    tag
  });
  if (component === null) {
    return [];
  }

  let source: string;
  try {
    source = readFileSync(component, "utf8");
  } catch {
    return [];
  }

  const member = propsMembers(scriptBody(source)).find(
    candidate => candidate.type === "TSPropertySignature" && nameOf(candidate["key"]) === attribute
  );
  const isDeclared = member !== undefined;
  return isDeclared ? typeNamesIn(member) : [];
}
