import typescript from "typescript";

import { readComponent, schemaProperty } from "./defaults.ts";
import type { PublicApi, PublicExport } from "./model.ts";

// One export as API.md shows it: its kind, a line of what it does, its signature and its example.

/** The kinds API.md names. */
export const Kind = {
  COMPONENT: "component",
  FUNCTION: "function",
  CLASS: "class",
  ENUM: "enum",
  CONSTANT: "const",
  INTERFACE: "interface",
  TYPE: "type"
} as const;
export type Kind = (typeof Kind)[keyof typeof Kind];

const BASE_PROPS = "WidgetProps";
const SCHEMA_INFERENCE = /z\.(?:infer|input|output)</u;
const ZOD_TYPE = /^(?:z\.)?(?<schema>Zod\w+)</u;
const LONGEST_MEMBER = 240;
const LONGEST_TUPLE = 20;
const TUPLE_INDEX = /^\d+$/u;
const IMPORT_QUALIFIER = /import("[^"]*")./gu;
const ZOD_DECLARATION = /^z./u;
const TYPE_FORMAT =
  typescript.TypeFormatFlags.NoTruncation |
  typescript.TypeFormatFlags.InTypeAlias |
  typescript.TypeFormatFlags.UseAliasDefinedOutsideCurrentScope;

const printer = typescript.createPrinter({ removeComments: true });

function printed(node: typescript.Node) {
  return printer
    .printNode(typescript.EmitHint.Unspecified, node, node.getSourceFile())
    .replace(/^(?:export )?(?:declare )?/u, "");
}

function oneLine(text: string) {
  return (
    text
      .trim()
      .split(/\n\s*\n/u)[0]
      ?.replace(/\s+/gu, " ") ?? ""
  );
}

function dedented(text: string) {
  const lines = text
    .replace(/^\s*\n/u, "")
    .trimEnd()
    .split("\n");
  const indents = lines.filter(line => line.trim() !== "").map(line => line.length - line.trimStart().length);
  const indent = indents.length === 0 ? 0 : Math.min(...indents);
  return lines.map(line => line.slice(indent)).join("\n");
}

function exampleOf({ symbol, checker }: { symbol: typescript.Symbol; checker: typescript.TypeChecker }) {
  const tag = symbol.getJsDocTags(checker).find(({ name }) => name === "example");
  return tag === undefined ? "" : dedented((tag.text ?? []).map(part => part.text).join(""));
}

/** The type as its declaration writes it, so a named union stays its name; the checker's for a mapped property. */
function memberType({
  checker,
  property,
  location
}: {
  checker: typescript.TypeChecker;
  property: typescript.Symbol;
  location: typescript.Node;
}) {
  const declaration = property.declarations?.[0];
  if (declaration !== undefined && typescript.isPropertySignature(declaration) && declaration.type !== undefined) {
    const written = printed(declaration.type);
    if (!ZOD_DECLARATION.test(written)) {
      return written;
    }
  }

  const isOptional = (property.flags & typescript.SymbolFlags.Optional) !== 0;
  const declared = checker.getTypeOfSymbolAtLocation(property, location);
  const type = isOptional ? checker.getNonNullableType(declared) : declared;
  const full = checker.typeToString(type, location, typescript.TypeFormatFlags.NoTruncation);
  // A long inferred shape is cut short: its members are in the declaration file and the editor's completion
  return full.length > LONGEST_MEMBER ? checker.typeToString(type, location) : full;
}

function memberLine({
  api: { checker },
  property,
  location,
  defaults,
  bindable
}: {
  api: PublicApi;
  property: typescript.Symbol;
  location: typescript.Node;
  defaults?: ReadonlyMap<string, string>;
  bindable?: ReadonlySet<string>;
}) {
  const name = property.getName();
  const isOptional = (property.flags & typescript.SymbolFlags.Optional) !== 0;
  const typeText = memberType({
    checker,
    property,
    location
  });
  const schema = schemaProperty({ property });
  const fallback = defaults?.get(name) ?? schema.fallback;
  const documented = typescript.displayPartsToString(property.getDocumentationComment(checker)) || schema.doc;
  const notes = [
    oneLine(documented ?? ""),
    fallback ? `(default: ${fallback})` : "",
    bindable?.has(name) ? "(bindable)" : ""
  ].filter(Boolean);
  const key = /^[$A-Za-z_][$\w]*$/u.test(name) ? name : JSON.stringify(name);
  const line = `${key}${isOptional ? "?" : ""}: ${typeText.replace(/\s+/gu, " ")};`;
  return notes.length === 0 ? `  ${line}` : `  ${line} // ${notes.join(" ")}`;
}

function ownProperties({ checker, declaration }: { checker: typescript.TypeChecker; declaration: typescript.Node }) {
  const type = checker.getTypeAtLocation(declaration);
  const properties = checker.getPropertiesOfType(type);
  if (!typescript.isInterfaceDeclaration(declaration)) {
    return properties;
  }

  const own = new Set(declaration.members.map(member => member.name?.getText()));
  return properties.filter(property => own.has(property.getName()));
}

function interfaceSignature({ api, declaration }: { api: PublicApi; declaration: typescript.InterfaceDeclaration }) {
  const heritage = declaration.heritageClauses?.map(clause => ` ${clause.getText()}`).join("") ?? "";
  const generics = declaration.typeParameters?.map(parameter => parameter.getText()).join(", ");
  const head = `interface ${declaration.name.text}${generics ? `<${generics}>` : ""}${heritage}`;
  const calls = declaration.members.filter(member => member.name === undefined).map(member => `  ${printed(member)}`);
  const members = ownProperties({
    checker: api.checker,
    declaration
  }).map(property =>
    memberLine({
      api,
      property,
      location: declaration
    })
  );
  const body = [...calls, ...members];
  return body.length === 0 ? `${head} {}` : `${head} {\n${body.join("\n")}\n}`;
}

function aliasSignature({ api, declaration }: { api: PublicApi; declaration: typescript.TypeAliasDeclaration }) {
  const written = printed(declaration);
  if (!SCHEMA_INFERENCE.test(written)) {
    return written;
  }

  const { checker } = api;
  const type = checker.getTypeAtLocation(declaration);
  const isObject = !type.isUnion() && checker.getPropertiesOfType(type).length > 0;
  const name = declaration.name.text;
  if (!isObject) {
    return `type ${name} = ${checker.typeToString(type, declaration, TYPE_FORMAT).replace(IMPORT_QUALIFIER, "")};`;
  }

  const members = checker.getPropertiesOfType(type).map(property =>
    memberLine({
      api,
      property,
      location: declaration
    })
  );
  return `type ${name} = {\n${members.join("\n")}\n};`;
}

function constantSignature({
  api: { checker },
  name,
  symbol,
  declaration
}: {
  api: PublicApi;
  name: string;
  symbol: typescript.Symbol;
  declaration: typescript.VariableDeclaration;
}) {
  const type = checker.getTypeOfSymbolAtLocation(symbol, declaration);
  const properties = checker.getPropertiesOfType(type);
  const values = properties.map(property => {
    const value = checker.getTypeOfSymbolAtLocation(property, declaration);
    const isLiteral = value.isStringLiteral() || value.isNumberLiteral();
    return isLiteral ? `  ${property.getName()}: ${JSON.stringify(value.value)}` : undefined;
  });
  const isEnum = values.length > 0 && values.every(value => value !== undefined);
  if (isEnum) {
    return {
      kind: Kind.ENUM,
      signature: `const ${name} = {\n${values.join(",\n")}\n} as const;`
    };
  }

  const length = checker.getPropertiesOfType(type).filter(property => TUPLE_INDEX.test(property.getName())).length;
  const isLongTuple = checker.isTupleType(type) && length > LONGEST_TUPLE;
  if (isLongTuple) {
    return {
      kind: Kind.CONSTANT,
      signature: `const ${name}: readonly string[]; // ${length} literal values`
    };
  }

  const written = checker.typeToString(type, declaration, typescript.TypeFormatFlags.NoTruncation);
  const schema = ZOD_TYPE.exec(written)?.groups?.["schema"];
  const typeText = schema ?? (declaration.type ? printed(declaration.type) : written);
  return {
    kind: Kind.CONSTANT,
    signature: `const ${name}: ${typeText};`
  };
}

function classSignature(declaration: typescript.ClassDeclaration) {
  const members = declaration.members.filter(
    member =>
      !(typescript.getCombinedModifierFlags(member) & typescript.ModifierFlags.Private) &&
      !(member.name !== undefined && typescript.isPrivateIdentifier(member.name))
  );
  const heritage = declaration.heritageClauses?.map(clause => ` ${clause.getText()}`).join("") ?? "";
  const body = members.map(member => `  ${printed(member).replace(/\n/gu, "\n  ")}`);
  return `class ${declaration.name?.text}${heritage} {\n${body.join("\n")}\n}`;
}

function componentDescription({ api, entry }: { api: PublicApi; entry: PublicExport & { componentFile: string } }) {
  const component = readComponent(entry.componentFile);
  const propsExport = api.exports.find(({ name }) => name === component.propsType);
  const declaration = propsExport?.symbol.declarations?.[0];
  const base = api.exports.find(({ name }) => name === BASE_PROPS)?.symbol.declarations?.[0];
  const isUnknownProps = declaration === undefined || base === undefined;
  if (isUnknownProps) {
    throw new Error(
      `${entry.componentFile}: export its props type ${component.propsType} from intellij-svelte/components`
    );
  }

  const { checker } = api;
  const common = new Set(checker.getPropertiesOfType(checker.getTypeAtLocation(base)).map(({ name }) => name));
  const isBaseOnly = component.propsType === BASE_PROPS;
  const propsDeclaration: typescript.Declaration = declaration;
  const type = checker.getTypeAtLocation(declaration);
  const own = checker
    .getPropertiesOfType(type)
    .filter(property => !isBaseOnly && !common.has(property.getName()) && !isNever(property));

  function isNever(property: typescript.Symbol) {
    return (checker.getTypeOfSymbolAtLocation(property, propsDeclaration).flags & typescript.TypeFlags.Undefined) !== 0;
  }

  const members = (type.isUnion() ? [] : own).map(property =>
    memberLine({
      api,
      property,
      location: declaration,
      defaults: component.defaults,
      bindable: component.bindable
    })
  );
  const lines = [
    `// props: ${component.propsType}${type.isUnion() ? " (see its entry)" : ""}, plus every ${BASE_PROPS}`,
    ...(members.length === 0 ? [] : ["{", ...members, "}"]),
    ...component.methods.map(method => `// bind:this gives: ${method}`)
  ];
  return {
    kind: Kind.COMPONENT,
    summary: oneLine(component.description),
    signature: lines.join("\n"),
    example: component.example
  };
}

function signatureOf({ api, entry }: { api: PublicApi; entry: PublicExport }) {
  const { name, symbol } = entry;
  const declarations = symbol.declarations ?? [];
  const functions = declarations.filter(typescript.isFunctionDeclaration);
  if (functions.length > 0) {
    return {
      kind: Kind.FUNCTION,
      signature: functions.map(printed).join("\n")
    };
  }

  const classDeclaration = declarations.find(typescript.isClassDeclaration);
  if (classDeclaration !== undefined) {
    return {
      kind: Kind.CLASS,
      signature: classSignature(classDeclaration)
    };
  }

  const variable = declarations.find(typescript.isVariableDeclaration);
  if (variable !== undefined) {
    return constantSignature({
      api,
      name,
      symbol,
      declaration: variable
    });
  }

  const interfaceDeclaration = declarations.find(typescript.isInterfaceDeclaration);
  if (interfaceDeclaration !== undefined) {
    return {
      kind: Kind.INTERFACE,
      signature: interfaceSignature({
        api,
        declaration: interfaceDeclaration
      })
    };
  }

  const alias = declarations.find(typescript.isTypeAliasDeclaration);
  if (alias === undefined) {
    throw new Error(`${entry.entry} ${name}: the API.md generator does not know this kind of declaration`);
  }

  return {
    kind: Kind.TYPE,
    signature: aliasSignature({
      api,
      declaration: alias
    })
  };
}

/**
 * What API.md says about one export, from its declaration and its docs.
 *
 * @example
 * const { kind, signature } = describe({ api, entry });
 *
 * @param query - The package's exports and the one to describe.
 * @returns The kind, a one-line summary, the signature and the example.
 * @throws {Error} For a declaration of a kind the generator cannot show.
 */
export function describe({ api, entry }: { api: PublicApi; entry: PublicExport }) {
  const { componentFile } = entry;
  if (componentFile !== undefined) {
    return componentDescription({
      api,
      entry: {
        ...entry,
        componentFile
      }
    });
  }

  const documented = typescript.displayPartsToString(entry.symbol.getDocumentationComment(api.checker));
  return {
    ...signatureOf({
      api,
      entry
    }),
    summary: oneLine(documented),
    example: exampleOf({
      symbol: entry.symbol,
      checker: api.checker
    })
  };
}
