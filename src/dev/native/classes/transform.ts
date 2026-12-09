import { createHash } from "node:crypto";

import { type AnyNode, type Class, type MethodDefinition, parse, type Program, type Statement } from "acorn";
import MagicString from "magic-string";

import { CLASSES_KEY } from "./contract.ts";
import { nodesOf } from "./syntax.ts";

// Makes the classes of a module ones an edit can reach in living instances (`registry.ts`):
// - a private name becomes a symbol of the module and class, so a later version's method reads an earlier instance
// - each field initializer and constructor statement runs under its own mark, and is also a method that runs it again
// - the class says what it is made of as it is defined
// Nothing adds a line before the module's last one, which keeps the source map true.

const HELPER = "$$classes";
const HASH_LENGTH = 12;
const DECLARATIONS: ReadonlySet<string> = new Set(["VariableDeclaration", "FunctionDeclaration", "ClassDeclaration"]);

/** A part of a class's setup: the hash of its text, and the property it sets when it does nothing else. */
type Unit = [hash: string, name: string | null];

interface Rewrite {
  code: MagicString;
  /** The class's key: its module and name. */
  key: string;
  name: string;
  /** The symbols of its private names, by name. */
  privates: Map<string, string>;
  units: Unit[];
  /** The methods that run a unit again, added after the module's last line. */
  again: string[];
  parameters: string;
}

function hashOf(text: string) {
  return createHash("sha1").update(text).digest("hex").slice(0, HASH_LENGTH);
}

function symbolOf(text: string) {
  return `Symbol.for(${JSON.stringify(text)})`;
}

/** A class a module declares at its top, with the name it is known by. */
interface Declared {
  node: Class;
  name: string;
}

function classesOf(body: Program["body"]) {
  const found: Declared[] = [];
  for (const statement of body) {
    const isExport = statement.type === "ExportNamedDeclaration" || statement.type === "ExportDefaultDeclaration";
    const declared = isExport ? statement.declaration : statement;
    if (declared?.type === "ClassDeclaration" && declared.id) {
      found.push({
        node: declared,
        name: declared.id.name
      });
    }

    for (const { id, init } of declared?.type === "VariableDeclaration" ? declared.declarations : []) {
      if (init?.type === "ClassExpression" && id.type === "Identifier") {
        found.push({
          node: init,
          name: id.name
        });
      }
    }
  }

  return found;
}

/** Rewrites every private name of the class, in its declarations and uses, to its symbol. */
function openPrivates({ rewrite, body }: { rewrite: Rewrite; body: Class["body"] }) {
  const { code, privates, key } = rewrite;
  for (const member of body.body) {
    const memberKey = "key" in member ? member.key : undefined;
    if (memberKey?.type === "PrivateIdentifier") {
      const constant = `$$private$${rewrite.name}$${memberKey.name}`;
      privates.set(memberKey.name, constant);
    }
  }

  for (const node of nodesOf({ node: body })) {
    if (node.type === "MemberExpression") {
      const { object, property, optional } = node;
      const constant = property.type === "PrivateIdentifier" ? privates.get(property.name) : undefined;
      if (constant !== undefined) {
        const dot = code.original.indexOf(optional ? "?." : ".", object.end);
        code.overwrite(dot, property.end, `${optional ? "?." : ""}[${constant}]`);
      }

      continue;
    }

    if (node.type === "BinaryExpression") {
      const { left } = node;
      const constant = left.type === "PrivateIdentifier" ? privates.get(left.name) : undefined;
      if (constant !== undefined) {
        code.overwrite(left.start, left.end, constant);
      }

      continue;
    }

    if (node.type === "PropertyDefinition" || node.type === "MethodDefinition") {
      const { key: declared } = node;
      const constant = declared.type === "PrivateIdentifier" ? privates.get(declared.name) : undefined;
      if (constant !== undefined) {
        // A computed name right after a field with a value would read as an index of it
        code.overwrite(declared.start, declared.end, `[${constant}]`);
        code.appendLeft(node.start, ";");
      }
    }
  }

  return [...privates].map(([name, constant]) => `const ${constant} = ${symbolOf(`${key}#${name}`)};`).join("");
}

/** Whether the nodes reach for `super`, which only a method of the class itself may. */
function usesSuper(nodes: readonly AnyNode[]) {
  return nodes.some(node => nodesOf({ node }).some(({ type }) => type === "Super"));
}

/** Notes a unit and the method that runs it again. Returns what opens its mark. */
function addUnit({ rewrite, text, name, body }: { rewrite: Rewrite; text: string; name: string | null; body: string }) {
  const sameBefore = rewrite.units.filter(([hash]) => hash.startsWith(hashOf(text))).length;
  const hash = `${hashOf(text)}${sameBefore === 0 ? "" : `-${sameBefore}`}`;
  rewrite.units.push([hash, name]);
  rewrite.again.push(
    `${rewrite.name}.prototype[${symbolOf(`${rewrite.key}#${hash}`)}] = function (${rewrite.parameters}) {\n${body}\n};`
  );
  return `${JSON.stringify(rewrite.key)}, ${JSON.stringify(hash)}, ${JSON.stringify(name)}`;
}

function wrapFields({ rewrite, body }: { rewrite: Rewrite; body: Class["body"] }) {
  const { code, privates } = rewrite;
  for (const member of body.body) {
    if (member.type !== "PropertyDefinition" || member.static || !member.value) {
      continue;
    }

    const { key, value, computed } = member;
    const isPrivate = key.type === "PrivateIdentifier";
    const isNamed = key.type === "Identifier" && !computed;
    if (!isPrivate && !isNamed) {
      continue;
    }

    const name = isPrivate ? `#${key.name}` : key.name;
    const target = isPrivate ? `this[${privates.get(key.name)}]` : `this.${key.name}`;
    if (usesSuper([value])) {
      continue;
    }

    const mark = addUnit({
      rewrite,
      text: code.original.slice(member.start, member.end),
      name: isPrivate ? `#${privates.get(key.name)}` : name,
      body: `${target} = ${code.slice(value.start, value.end)};`
    });
    code.prependRight(value.start, `${HELPER}.field(this, ${mark}, () => (`);
    code.appendLeft(value.end, "))");
  }
}

/** The property a statement does nothing but set: `this.name = value`. */
function assignedName({ rewrite, statement }: { rewrite: Rewrite; statement: Statement }) {
  if (statement.type !== "ExpressionStatement" || statement.expression.type !== "AssignmentExpression") {
    return null;
  }

  const { left, operator } = statement.expression;
  const isOwn = operator === "=" && left.type === "MemberExpression" && left.object.type === "ThisExpression";
  if (!isOwn) {
    return null;
  }

  if (left.property.type === "PrivateIdentifier") {
    return `#${rewrite.privates.get(left.property.name)}`;
  }

  return left.property.type === "Identifier" && !left.computed ? left.property.name : null;
}

function isSuperCall(statement: Statement) {
  return (
    statement.type === "ExpressionStatement" &&
    statement.expression.type === "CallExpression" &&
    statement.expression.callee.type === "Super"
  );
}

/** Whether a `return` of the constructor itself is among the statements. */
function returns(statements: readonly Statement[]) {
  return statements.some(statement =>
    nodesOf({
      node: statement,
      isEntered: child => !child.type.includes("Function")
    }).some(({ type }) => type === "ReturnStatement")
  );
}

/** The statements after `super(...)`, in the runs that can run again on their own. */
function unitsOf(statements: readonly Statement[]) {
  const first = statements.findIndex(({ type }) => DECLARATIONS.has(type));
  // What declares a name stays with everything that may read it
  const alone = first === -1 ? statements : statements.slice(0, first);
  const together = first === -1 ? [] : [statements.slice(first)];
  return [...alone.map(statement => [statement]), ...together];
}

function wrapConstructor({ rewrite, node }: { rewrite: Rewrite; node: Class }) {
  const { code } = rewrite;
  const made = `;${HELPER}.made(this, ${JSON.stringify(rewrite.key)}, arguments);`;
  const constructor = node.body.body.find(
    (member): member is MethodDefinition => member.type === "MethodDefinition" && member.kind === "constructor"
  );
  if (!constructor) {
    const parent = node.superClass ? "super(...arguments);" : "";
    code.appendLeft(node.body.end - 1, `;constructor() { ${parent}${made} }`);
    return;
  }

  const { body, params } = constructor.value;
  if (body.type !== "BlockStatement") {
    return;
  }

  const first = params[0];
  const last = params.at(-1);
  rewrite.parameters = first && last ? code.slice(first.start, last.end) : "";
  const afterSuper = body.body.findIndex(isSuperCall) + 1;
  const rest = body.body.slice(afterSuper);
  const marks: {
    start: number;
    end: number;
    open: string;
  }[] = [];
  const isMarked = !returns(rest) && !usesSuper(rest);
  for (const run of isMarked ? unitsOf(rest) : []) {
    const [head] = run;
    const tail = run.at(-1);
    if (!head || !tail) {
      continue;
    }

    const mark = addUnit({
      rewrite,
      text: code.original.slice(head.start, tail.end),
      name:
        run.length === 1
          ? assignedName({
              rewrite,
              statement: head
            })
          : null,
      body: code.slice(head.start, tail.end)
    });
    marks.push({
      start: head.start,
      end: tail.end,
      open: `;${HELPER}.run(this, ${mark}, () => {`
    });
  }

  const madeAt = rest[0]?.start ?? body.end - 1;
  code.prependRight(madeAt, made);
  for (const { start, end, open } of marks) {
    code.prependRight(start, open);
    code.appendLeft(end, "});");
  }
}

function rewriteClass({ code, id, node, name }: { code: MagicString; id: string; node: Class; name: string }) {
  const rewrite: Rewrite = {
    code,
    key: `${id}#${name}`,
    name,
    privates: new Map(),
    units: [],
    again: [],
    parameters: ""
  };
  const constants = openPrivates({
    rewrite,
    body: node.body
  });
  // Parameters are read once the private names in them are rewritten, and before the fields are marked
  wrapConstructor({
    rewrite,
    node
  });
  wrapFields({
    rewrite,
    body: node.body
  });
  const statics = node.body.body.flatMap(member =>
    member.type === "PropertyDefinition" && member.static && member.key.type === "Identifier"
      ? [[member.key.name, hashOf(code.original.slice(member.start, member.end))]]
      : []
  );
  const described = `{ units: ${JSON.stringify(rewrite.units)}, statics: ${JSON.stringify(statics)} }`;
  code.appendLeft(
    node.body.end - 1,
    `;static { ${HELPER}.define(this, ${JSON.stringify(rewrite.key)}, ${described}); }`
  );
  return {
    constants,
    again: rewrite.again
  };
}

/**
 * The module with the classes it declares at its top made ones an edit can reach in living instances.
 *
 * @param options - The module's code as JavaScript, and its id, which tells its classes from another module's.
 * @returns The code, unchanged when it declares no class or does not parse.
 * @example
 *   const source = reachableClasses({ code, id: "C:/todo/watcher.ts" });
 */
export function reachableClasses({ code: source, id }: { code: string; id: string }) {
  if (!source.includes("class")) {
    return source;
  }

  let program;
  try {
    program = parse(source, {
      ecmaVersion: "latest",
      sourceType: "module"
    });
  } catch {
    // Node says what is wrong with it better than this would
    return source;
  }

  const classes = classesOf(program.body);
  if (classes.length === 0) {
    return source;
  }

  const code = new MagicString(source);
  const rewritten = classes.map(({ node, name }) =>
    rewriteClass({
      code,
      id,
      node,
      name
    })
  );
  const constants = rewritten.map(each => each.constants).join("");
  code.prepend(`const ${HELPER} = globalThis[${symbolOf(CLASSES_KEY)}];${constants}`);
  const map = source.slice(source.lastIndexOf("\n//# sourceMappingURL="));
  const hasMap = map.startsWith("\n//# sourceMappingURL=");
  const again = rewritten.flatMap(each => each.again).join("\n");
  const rewrittenCode = code.toString();
  // The map's comment has to stay last
  return hasMap ? `${rewrittenCode.slice(0, -map.length)}\n${again}${map}` : `${rewrittenCode}\n${again}`;
}
