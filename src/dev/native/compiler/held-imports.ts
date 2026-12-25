// Which imports a component's script reads as it starts. Assigning such a binding a new module changes nothing it
// already did with the old one (`store.ready().then(…)`, an `$effect` that subscribed), so the component has to run
// again. What only the template or an event handler reads follows the assignment by itself.

import { z } from "zod";

import type { SvelteCompiler } from "#src/vite/compile.js";
import { withFilledBlocks } from "#src/vite/svelte/style-blocks.js";

const FUNCTIONS: ReadonlySet<string> = new Set([
  "ArrowFunctionExpression",
  "FunctionDeclaration",
  "FunctionExpression"
]);
const CALLS: ReadonlySet<string> = new Set(["CallExpression", "NewExpression"]);
/** A derived value is computed again by the refresh, so it needs no new run. */
const RECOMPUTED = "$derived";
/** TypeScript's nodes hold no code that runs, but for these, which wrap an expression. */
const TYPE_PREFIX = "TS";
const TYPE_KEYS: ReadonlySet<string> = new Set(["returnType", "typeAnnotation", "typeArguments", "typeParameters"]);

interface Node {
  type: string;
  [key: string]: unknown;
}

const nodeShape = z.looseObject({ type: z.string() });

function asNode(value: unknown) {
  const parsed = nodeShape.safeParse(value);
  const node: Node | undefined = parsed.success ? parsed.data : undefined;
  return node;
}

function nodesIn(value: unknown) {
  const values: unknown[] = Array.isArray(value) ? value : [value];
  return values.flatMap(each => asNode(each) ?? []);
}

function nameOf(value: unknown) {
  const name = asNode(value)?.["name"];
  return typeof name === "string" ? name : undefined;
}

function isRecomputed(node: Node) {
  const callee = asNode(node["callee"]);
  const name = callee?.type === "MemberExpression" ? nameOf(callee["object"]) : nameOf(callee);
  return node.type === "CallExpression" && name === RECOMPUTED;
}

/** The children of a node that are code, leaving out names that read nothing. */
function childrenOf(node: Node) {
  const isFixedKey = node["computed"] !== true;
  return Object.entries(node).flatMap(([key, value]) => {
    const isPropertyName =
      isFixedKey &&
      ((key === "property" && node.type === "MemberExpression") || (key === "key" && node.type === "Property"));
    const isNoCode = isPropertyName || TYPE_KEYS.has(key);
    return isNoCode ? [] : nodesIn(value);
  });
}

/** The top-level functions by name, whose bodies run at the start only when something that runs then names them. */
function functionsOf(statements: readonly Node[]) {
  const functions = new Map<string, Node>();
  for (const statement of statements) {
    const isVariable = statement.type === "VariableDeclaration";
    const declarations = isVariable ? nodesIn(statement["declarations"]) : [statement];
    for (const declaration of declarations) {
      const value = declaration.type === "VariableDeclarator" ? asNode(declaration["init"]) : declaration;
      const name = nameOf(declaration["id"]);
      if (name !== undefined && value && FUNCTIONS.has(value.type)) {
        functions.set(name, value);
      }
    }
  }

  return functions;
}

function importsOf(statements: readonly Node[]) {
  return new Set(
    statements
      .filter(({ type }) => type === "ImportDeclaration")
      .flatMap(statement => nodesIn(statement["specifiers"]))
      .flatMap(specifier => nameOf(specifier["local"]) ?? [])
  );
}

/**
 * The imported names a component's instance script reads while it starts, or in an effect it sets up then.
 *
 * @param options - The component's source and the compiler that parses it.
 * @returns The local names.
 * @example
 *   heldImports({ source: "<script>import { a } from './a'; a.start();</script>", compiler }); // Set { "a" }
 */
export function heldImports({ source, compiler }: { source: string; compiler: SvelteCompiler }) {
  const program = asNode(compiler.parse(withFilledBlocks(source), { modern: true }).instance?.content);
  const statements = nodesIn(program?.["body"]);
  const imports = importsOf(statements);
  const functions = functionsOf(statements);
  const held = new Set<string>();
  const followed = new Set<Node>();

  function readAll(nodes: readonly Node[]) {
    for (const node of nodes) {
      read(node);
    }
  }

  function read(node: Node) {
    const isType = node.type.startsWith(TYPE_PREFIX);
    if (isType) {
      readAll(nodesIn(node["expression"]));
      return;
    }

    const isSkipped = node.type === "ImportDeclaration" || isRecomputed(node);
    if (isSkipped) {
      return;
    }

    if (node.type === "Identifier") {
      follow(nameOf(node) ?? "");
      return;
    }

    // A function runs now only when it is called or handed to a call, as to `then` or `$effect`
    const isCall = CALLS.has(node.type);
    for (const child of childrenOf(node)) {
      if (!FUNCTIONS.has(child.type)) {
        read(child);
      } else if (isCall) {
        readAll(childrenOf(child));
      }
    }
  }

  function follow(name: string) {
    if (imports.has(name)) {
      held.add(name);
    }

    const called = functions.get(name);
    if (called && !followed.has(called)) {
      followed.add(called);
      readAll(childrenOf(called));
    }
  }

  for (const statement of statements) {
    if (!FUNCTIONS.has(statement.type)) {
      read(statement);
    }
  }

  return held;
}
