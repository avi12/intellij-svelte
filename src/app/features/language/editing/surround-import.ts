import { parse } from "svelte/compiler";

const INDENT = "  ";

/** An import of a component the surround adds, as a text to insert at an offset. */
export interface ImportInsertion {
  readonly offset: number;
  readonly text: string;
}

function parsedScript(text: string) {
  try {
    return (
      parse(text, {
        modern: true,
        loose: true
      }).instance ?? null
    );
  } catch {
    return null;
  }
}

function isImported({ script, name }: { script: NonNullable<ReturnType<typeof parsedScript>>; name: string }) {
  return script.content.body.some(
    statement =>
      statement.type === "ImportDeclaration" && statement.specifiers.some(specifier => specifier.local.name === name)
  );
}

/**
 * Where and what to insert so `name` is imported in the instance `<script>` of a Svelte file: after the tag, or a new
 * `<script>` on top when there is none. Null when the file already imports the name.
 *
 * @example
 * importInsertion({ text: "<p/>", name: "Card", from: "./Card.svelte", isDefault: true });
 * // { offset: 0, text: '<script>\n  import Card from "./Card.svelte";\n</script>\n\n' }
 * @param options - The file `text`, the component `name`, the module it is `from` and whether it is a default import.
 * @returns The insertion, or null when nothing is needed.
 */
export function importInsertion({
  text,
  name,
  from,
  isDefault
}: {
  text: string;
  name: string;
  from: string;
  isDefault?: boolean | undefined;
}) {
  const instance = parsedScript(text);
  if (
    instance !== null &&
    isImported({
      script: instance,
      name
    })
  ) {
    return null;
  }

  const clause = isDefault === true ? name : `{ ${name} }`;
  const line = `import ${clause} from ${JSON.stringify(from)};`;
  if (instance === null) {
    return {
      offset: 0,
      text: `<script>
${INDENT}${line}
</script>

`
    };
  }

  const { content } = instance;
  const offset = "start" in content && typeof content.start === "number" ? content.start : instance.start;
  return {
    offset,
    text: `
${INDENT}${line}`
  };
}
