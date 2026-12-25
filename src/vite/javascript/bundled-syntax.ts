import { type ESTree, parseSync, transformWithOxc, Visitor } from "vite";

import { asksForText, TEXT_QUERY } from "./text-imports.ts";

// What the bundler would run otherwise than the development run does. It reads the kind of a file off its name, so
// `with { type: "text" }` says nothing to it, and it puts every module in one scope, where a module's own `using`
// would be disposed only once the whole plugin has loaded.

/** The version of the language before `using`, which has the bundler write it as a `try` of the module's own. */
const BEFORE_USING = "es2025";
const UNUSED_IMPORT = 'import { unused } from "unused";';
const TEXT_HINT = /type["'`]?\s*:\s*["'`]text["'`]/u;
const USING_HINT = /^\s*(?:await\s+)?using\s/mu;
const USING_KINDS: ReadonlySet<string> = new Set(["using", "await using"]);

interface Edit {
  readonly start: number;
  readonly end: number;
  readonly text: string;
}

/** The value of a property of an object literal, when it is written out. */
function propertyOf({ object, name }: { object: ESTree.Expression | null | undefined; name: string }) {
  if (object?.type !== "ObjectExpression") {
    return undefined;
  }

  for (const property of object.properties) {
    const isNamed =
      property.type === "Property" &&
      ((property.key.type === "Identifier" && property.key.name === name) ||
        (property.key.type === "Literal" && property.key.value === name));
    if (isNamed) {
      return property.value;
    }
  }
  return undefined;
}

/** What names the text of a file, in place of the literal at `source` and of the attributes up to `end`. */
function textEdit({ source, end }: { source: ESTree.StringLiteral; end: number }) {
  const edit: Edit = {
    start: source.start,
    end,
    text: JSON.stringify(`${source.value}${TEXT_QUERY}`)
  };
  return edit;
}

function textEdits({ program, code }: { program: ESTree.Program; code: string }) {
  const edits: Edit[] = [];
  function note({
    source,
    attributes
  }: {
    source: ESTree.StringLiteral | null;
    attributes: readonly ESTree.ImportAttribute[];
  }) {
    const kind = attributes.find(({ key }) => (key.type === "Identifier" ? key.name : key.value) === "type");
    const isText = asksForText({
      type: kind?.value.value
    });
    const last = attributes.at(-1);
    const isTextOfFile = source && last && isText;
    if (isTextOfFile) {
      edits.push(
        textEdit({
          source,
          end: code.indexOf("}", last.end) + 1
        })
      );
    }
  }

  function noteDynamic({ source, options }: ESTree.ImportExpression) {
    const kind = propertyOf({
      object: propertyOf({
        object: options,
        name: "with"
      }),
      name: "type"
    });
    const type = kind?.type === "Literal" && typeof kind.value === "string" ? kind.value : undefined;
    const isNamed = source.type === "Literal" && typeof source.value === "string";
    const isTextOfFile =
      options &&
      isNamed &&
      asksForText({
        type
      });
    if (isTextOfFile) {
      edits.push(
        textEdit({
          source,
          end: options.end
        })
      );
    }
  }

  new Visitor({
    ImportDeclaration: note,
    ExportNamedDeclaration: note,
    ExportAllDeclaration: note,
    ImportExpression: noteDynamic
  }).visit(program);
  return edits;
}

function applied({ code, edits }: { code: string; edits: readonly Edit[] }) {
  let from = 0;
  const parts = edits
    .toSorted((left, right) => left.start - right.start)
    .flatMap(({ start, end, text }) => {
      const before = code.slice(from, start);
      from = end;
      return [before, text];
    });
  return parts.join("") + code.slice(from);
}

/**
 * Whether the `tsconfig.json` over a file asks for `verbatimModuleSyntax`. Options given by hand replace that file, and
 * without them it would drop the class fields that have no value, as `class-fields.ts` says.
 */
async function keepsUnusedImports(filename: string) {
  const { code } = await transformWithOxc(UNUSED_IMPORT, filename);
  return code.includes("unused");
}

/**
 * A module of the plugin as the bundler has to read it to run it as the development run does: imports of a file's text
 * name the text, and what the module holds with `using` is disposed when the module has run.
 *
 * @param options - The module's code, and a file name that says its language.
 * @returns The code, or nothing when the bundler reads it right as it is.
 * @example
 *   const code = await bundledSyntax({ code: source, filename: "C:/todo/notes.ts" });
 */
export async function bundledSyntax({ code, filename }: { code: string; filename: string }) {
  const hasHint = TEXT_HINT.test(code) || USING_HINT.test(code);
  if (!hasHint) {
    return undefined;
  }

  const { program, errors } = parseSync(filename, code);
  if (errors.length > 0) {
    // The bundler says what is wrong, with the place
    return undefined;
  }

  const edits = textEdits({
    program,
    code
  });
  const named = applied({
    code,
    edits
  });
  const isHolding = program.body.some(({ type, ...statement }) =>
    type === "VariableDeclaration" && "kind" in statement ? USING_KINDS.has(String(statement.kind)) : false
  );
  if (isHolding) {
    const { code: disposing } = await transformWithOxc(named, filename, {
      target: BEFORE_USING,
      tsconfig: {
        compilerOptions: {
          useDefineForClassFields: true,
          verbatimModuleSyntax: await keepsUnusedImports(filename)
        }
      }
    });
    return disposing;
  }

  return edits.length > 0 ? named : undefined;
}
