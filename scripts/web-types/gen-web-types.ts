import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

import typescript from "typescript";
import { z } from "zod";

import { cssCustomData, cssWebTypes } from "./css-contributions.ts";

const packageSchema = z.object({
  name: z.string(),
  version: z.string()
});

// Writes web-types.json, which WebStorm reads to autocomplete and document the components in Svelte markup, from
// the props interfaces in src/components/widget/props/ (their types and JSDoc are the only source):
//   bun run gen:web-types           regenerate
//   bun run gen:web-types --check   fail when the file is not what the prop types give

const SCHEMA_KEY = "$schema";
const OUTPUT = "web-types.json";
const CSS_DATA_OUTPUT = "css-data.json";
const COMPONENTS_INDEX = "src/components/index.ts";
const COMPONENTS_FOLDER = "src/components";
const PROPS_FOLDER = "src/components/widget/props";
const PROPS_FILES = readdirSync(PROPS_FOLDER).map(file => `${PROPS_FOLDER}/${file}`);
const EXPORT_PATTERN = /export \{ default as (?<name>\w+) \} from "\.\/(?<file>[^"]+)"/gu;
const PROPS_PATTERN = /:\s*(?<props>\w+Props)(?:<\w+>)?\s*=\s*\$props\(\)/u;
const EVENT_PATTERN = /^on[a-z]+$/u;
const SNIPPET_TYPE = "Snippet";

interface Attribute {
  name: string;
  description?: string;
  value: {
    kind?: "expression";
    type: string;
  };
  values?: {
    name: string;
    description?: string;
  }[];
}

function componentsAndProps() {
  const index = readFileSync(COMPONENTS_INDEX, "utf8");
  return [...index.matchAll(EXPORT_PATTERN)].map(({ groups }) => {
    const name = groups?.["name"] ?? "";
    const file = groups?.["file"] ?? "";
    const source = readFileSync(path.join(COMPONENTS_FOLDER, file), "utf8");
    const props = PROPS_PATTERN.exec(source)?.groups?.["props"];
    if (props === undefined) {
      throw new Error(`${file} does not declare its props as \`let { ... }: <Name>Props = $props()\``);
    }

    return {
      name,
      props
    };
  });
}

function describe({ checker, symbol }: { checker: typescript.TypeChecker; symbol: typescript.Symbol }) {
  const text = typescript.displayPartsToString(symbol.getDocumentationComment(checker));
  return text === "" ? undefined : text;
}

function literalValues(type: typescript.Type) {
  const parts = type.isUnion() ? type.types : [type];
  const literals = parts.filter(part => part.isStringLiteral());
  const defined = parts.filter(part => !(part.flags & typescript.TypeFlags.Undefined));
  const isClosedSet = literals.length > 0 && literals.length === defined.length;
  return isClosedSet ? literals.map(part => part.value) : undefined;
}

function attributeOf({ checker, symbol }: { checker: typescript.TypeChecker; symbol: typescript.Symbol }) {
  const declaration = symbol.valueDeclaration ?? symbol.declarations?.[0];
  if (declaration === undefined) {
    return undefined;
  }

  const type = checker.getTypeOfSymbolAtLocation(symbol, declaration);
  const typeText = checker.typeToString(
    checker.getNonNullableType(type),
    undefined,
    typescript.TypeFormatFlags.NoTruncation
  );
  const isSnippet = typeText.startsWith(SNIPPET_TYPE) || symbol.name === "children";
  if (isSnippet) {
    return undefined;
  }

  const description = describe({
    checker,
    symbol
  });
  const values = literalValues(checker.getNonNullableType(type));
  const isBoolean = typeText === "boolean";
  const attribute: Attribute = {
    name: symbol.name,
    value: values === undefined ? { type: typeText } : { type: values.map(value => JSON.stringify(value)).join(" | ") }
  };
  if (isBoolean) {
    attribute.value = {
      kind: "expression",
      type: "boolean"
    };
  }

  if (description !== undefined) {
    attribute.description = description;
  }

  if (values !== undefined) {
    attribute.values = values.map(name => ({ name }));
  }

  return attribute;
}

function render() {
  const program = typescript.createProgram(PROPS_FILES, {
    target: typescript.ScriptTarget.ESNext,
    module: typescript.ModuleKind.NodeNext,
    moduleResolution: typescript.ModuleResolutionKind.NodeNext,
    allowImportingTsExtensions: true,
    noEmit: true,
    skipLibCheck: true,
    strict: true,
    exactOptionalPropertyTypes: true
  });
  const checker = program.getTypeChecker();
  const interfaces = new Map<string, typescript.Type>();
  for (const file of PROPS_FILES) {
    program.getSourceFile(file)?.forEachChild(node => {
      if (typescript.isInterfaceDeclaration(node) || typescript.isTypeAliasDeclaration(node)) {
        interfaces.set(node.name.text, checker.getTypeAtLocation(node.name));
      }
    });
  }
  const packageJson = packageSchema.parse(JSON.parse(readFileSync("package.json", "utf8")));
  const elements = componentsAndProps().map(({ name, props }) => {
    const type = interfaces.get(props);
    if (type === undefined) {
      throw new Error(`${PROPS_FOLDER} has no ${props}, which ${name} declares as its props`);
    }

    const properties = checker.getPropertiesOfType(type);
    const attributes = properties
      .filter(symbol => !EVENT_PATTERN.test(symbol.name))
      .map(symbol =>
        attributeOf({
          checker,
          symbol
        })
      )
      .filter(attribute => attribute !== undefined);
    const events = properties
      .filter(symbol => EVENT_PATTERN.test(symbol.name))
      .map(symbol => ({
        name: symbol.name.slice(2),
        description:
          describe({
            checker,
            symbol
          }) ?? `The ${symbol.name} event.`
      }));
    return {
      name,
      description: describe({
        checker,
        symbol: type.aliasSymbol ?? type.symbol
      }),
      attributes,
      events
    };
  });

  return `${JSON.stringify(
    {
      [SCHEMA_KEY]: "https://json.schemastore.org/web-types",
      name: packageJson.name,
      version: packageJson.version,
      framework: "svelte",
      "description-markup": "markdown",
      contributions: {
        html: {
          elements: elements.map(({ name, description, attributes }) => ({
            name,
            description,
            attributes
          }))
        },
        js: {
          events: elements.flatMap(({ events }) => events)
        },
        css: cssWebTypes()
      }
    },
    undefined,
    2
  )}\n`;
}

const { values } = parseArgs({
  args: process.argv.slice(2).filter(argument => argument !== "--"),
  options: {
    check: {
      type: "boolean",
      default: false
    }
  }
});
const OUTPUTS = [
  {
    file: OUTPUT,
    content: render()
  },
  {
    file: CSS_DATA_OUTPUT,
    content: `${JSON.stringify(cssCustomData(), undefined, 2)}
`
  }
];
for (const { file, content } of OUTPUTS) {
  if (!values.check) {
    writeFileSync(file, content);
    console.log(`wrote ${file}`);
  } else if (!existsSync(file) || readFileSync(file, "utf8") !== content) {
    console.error(`${file} is not what the prop types and the CSS registry give: run bun run gen:web-types`);
    process.exitCode = 1;
  } else {
    console.log(`${file} is up to date`);
  }
}
