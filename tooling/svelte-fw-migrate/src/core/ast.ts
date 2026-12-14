/** Any ESTree or Svelte AST node, read structurally so one walker serves oxc and svelte/compiler alike */
export interface AstNode {
  readonly type: string;
  readonly start: number;
  readonly end: number;
  readonly [field: string]: unknown;
}

/**
 * Tells an AST node from any other value
 * @example
 * if (isAstNode(value)) {
 *   console.log(value.type);
 * }
 */
export function isAstNode(value: unknown): value is AstNode {
  return (
    typeof value === "object" &&
    value !== null &&
    "type" in value &&
    typeof value.type === "string" &&
    "start" in value &&
    typeof value.start === "number" &&
    "end" in value &&
    typeof value.end === "number"
  );
}

/**
 * The child node in a field, if the field holds one
 * @example
 * const init = nodeField({ node: declarator, field: "init" });
 * console.log(init?.type);
 */
export function nodeField({ node, field }: { node: AstNode; field: string }) {
  const value = node[field];
  return isAstNode(value) ? value : undefined;
}

/**
 * The child nodes in an array field (holes and non-nodes left out)
 * @example
 * const statements = nodeList({ node: program, field: "body" });
 * console.log(statements.length);
 */
export function nodeList({ node, field }: { node: AstNode; field: string }) {
  const value = node[field];
  return Array.isArray(value) ? value.filter(item => isAstNode(item)) : [];
}

/**
 * A string field's value, if it is a string
 * @example
 * const name = stringField({ node: identifier, field: "name" });
 * console.log(name);
 */
function stringField({ node, field }: { node: AstNode; field: string }) {
  const value = node[field];
  return typeof value === "string" ? value : undefined;
}

/**
 * The name of an `Identifier` node, else undefined
 * @example
 * const name = identifierName(callee);
 * console.log(name); // "defineAction"
 */
export function identifierName(node: AstNode | undefined) {
  return node?.type === "Identifier"
    ? stringField({
        node,
        field: "name"
      })
    : undefined;
}

/**
 * The value of a string `Literal` node, else undefined
 * @example
 * const specifier = stringLiteral(nodeField({ node: declaration, field: "source" }));
 * console.log(specifier);
 */
export function stringLiteral(node: AstNode | undefined) {
  if (node?.type !== "Literal") {
    return undefined;
  }

  const value = node["value"];
  return typeof value === "string" ? value : undefined;
}

/**
 * Every child node of a node, with the field it sits in
 * @example
 * for (const { child, field } of children(node)) {
 *   console.log(field, child.type);
 * }
 */
export function children(node: AstNode) {
  const found: {
    child: AstNode;
    field: string;
  }[] = [];
  for (const [field, raw] of Object.entries(node)) {
    // A Svelte `Fragment` has no range, so its nodes are read as the children of the node that holds it
    const isFragment =
      typeof raw === "object" && raw !== null && "type" in raw && raw.type === "Fragment" && "nodes" in raw;
    const value: unknown = isFragment ? raw.nodes : raw;
    if (isAstNode(value)) {
      found.push({
        child: value,
        field
      });
      continue;
    }

    if (Array.isArray(value)) {
      for (const item of value.filter(isAstNode)) {
        found.push({
          child: item,
          field
        });
      }
    }
  }
  return found;
}

/**
 * A non-computed property's key name, an identifier or a string
 * @example
 * const name = keyName(property);
 * console.log(name); // "shortcut"
 */
export function keyName(property: AstNode) {
  if (property.type !== "Property" || property["computed"] === true) {
    return undefined;
  }

  const key = nodeField({
    node: property,
    field: "key"
  });
  return identifierName(key) ?? stringLiteral(key);
}
