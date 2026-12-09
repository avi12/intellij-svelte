import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import typescript from "typescript";

// The defaults a declaration file cannot carry, read where they are written: `.default(value)` of a zod schema and
// the destructured `$props()` of a component.

const DECLARATION = /\.d\.ts$/u;
const DIST = `${path.sep}dist${path.sep}`;
const SOURCE = `${path.sep}src${path.sep}`;
const IDENTIFIER = /^[A-Za-z_$][\w$]*$/u;
const PROPS_DESTRUCTURE = /(?:let|const)\s*\{(?<fields>[^}]*)\}\s*:\s*\w+(?:<\w+>)?\s*=\s*\$props\(\)/u;
const FIELD_DEFAULT = /(?<name>\w+)\s*=\s*(?:\$bindable\((?<bound>[^)]*)\)|(?<plain>[^,]+))/gu;
const BINDABLE = /(?<name>\w+)\s*=\s*\$bindable/gu;
const METHOD = /export function (?<name>\w+)\((?<parameters>[^)]*)\)/gu;

const sources = new Map<string, typescript.SourceFile>();

function parsed(file: string) {
  const known = sources.get(file);
  if (known !== undefined) {
    return known;
  }

  const source = typescript.createSourceFile(file, readFileSync(file, "utf8"), typescript.ScriptTarget.ESNext, true);
  sources.set(file, source);
  return source;
}

function defaultCallArgument(root: typescript.Node) {
  const pending = [root];
  for (const node of pending) {
    const isDefaultCall =
      typescript.isCallExpression(node) &&
      typescript.isPropertyAccessExpression(node.expression) &&
      ["default", "prefault"].includes(node.expression.name.text);
    if (isDefaultCall) {
      return node.arguments[0];
    }

    node.forEachChild(child => {
      pending.push(child);
    });
  }

  return undefined;
}

function constantValue({ source, text }: { source: typescript.SourceFile; text: string }) {
  // Only a name can be that of a constant; a literal such as `{}` is the value itself
  const isName = IDENTIFIER.test(text);
  if (!isName) {
    return text;
  }

  const declaration = new RegExp(String.raw`const ${text} = (?<value>[^;]+);`, "u").exec(source.text);
  return declaration?.groups?.["value"] ?? text;
}

function docOf(node: typescript.Node) {
  const [comment] = typescript.getJSDocCommentsAndTags(node).filter(typescript.isJSDoc);
  return typescript.getTextOfJSDocComment(comment?.comment) ?? "";
}

/**
 * The default and the docs a zod schema gives a property, read from the source behind the declaration that has it.
 *
 * @example
 * schemaProperty({ property }); // { fallback: 'ToolWindowAnchor.RIGHT', doc: 'The side ...' }
 *
 * @param query - The property of the inferred type.
 * @returns The default as written and the JSDoc, each when the schema gives one.
 */
export function schemaProperty({ property }: { property: typescript.Symbol }) {
  const declaration = property.declarations?.[0];
  if (declaration === undefined) {
    return {};
  }

  const file = declaration.getSourceFile().fileName.replaceAll("/", path.sep);
  const sourceFile = file.replace(DIST, SOURCE).replace(DECLARATION, ".ts");
  const isSourceless = sourceFile === file || !existsSync(sourceFile);
  if (isSourceless) {
    return {};
  }

  const source = parsed(sourceFile);
  let found: string | undefined;
  let doc: string | undefined;

  function visit(node: typescript.Node) {
    const isTheProperty = typescript.isPropertyAssignment(node) && node.name.getText() === property.getName();
    if (isTheProperty) {
      const argument = defaultCallArgument(node.initializer);
      found ??=
        argument &&
        constantValue({
          source,
          text: argument.getText()
        });
      doc ||= docOf(node);
    }

    typescript.forEachChild(node, visit);
  }

  visit(source);
  return {
    fallback: found === "{}" ? undefined : found,
    doc
  };
}

/**
 * What a component's source says beyond its props type: the type's name, the defaults, the bindable props, the
 * exported methods and the `@component` comment.
 *
 * @example
 * const { propsType, defaults } = readComponent("dist/components/input/Switch.svelte");
 *
 * @param file - The `.svelte` file.
 * @returns The parts of it API.md shows.
 */
export function readComponent(file: string) {
  const source = readFileSync(file, "utf8");
  const fields = PROPS_DESTRUCTURE.exec(source)?.groups?.["fields"] ?? "";
  const comment = /<!--\s*@component(?<body>[\s\S]*?)-->/u.exec(source)?.groups?.["body"] ?? "";
  const [text = "", example = ""] = comment.split("@example");
  return {
    propsType: /:\s*(?<props>\w+Props)(?:<\w+>)?\s*=\s*\$props\(\)/u.exec(source)?.groups?.["props"],
    defaults: new Map(
      [...fields.matchAll(FIELD_DEFAULT)].map(match => [
        match.groups?.["name"] ?? "",
        (match.groups?.["bound"] ?? match.groups?.["plain"] ?? "").trim()
      ])
    ),
    bindable: new Set([...fields.matchAll(BINDABLE)].map(match => match.groups?.["name"] ?? "")),
    methods: [...source.matchAll(METHOD)].map(match => `${match.groups?.["name"]}(${match.groups?.["parameters"]})`),
    description: text.trim(),
    example: example.trim()
  };
}
