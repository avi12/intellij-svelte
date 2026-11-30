import { parse } from "svelte/compiler";
import type { AST } from "svelte/compiler";

// What scoping does to a component's markup. The build adds the scope class to every component instance the file
// writes (`<Panel class="row">` becomes `class="row svelte-x"`), so it reaches the elements the instance draws and,
// through a `class` prop, the root of a child component. The editor's copy of the markup writes each instance as an
// element with the tag the engine matches (`<Panel>` as `<panel>`), so Svelte can say which selectors match nothing.

const INSTANCE_TYPES: ReadonlySet<string> = new Set(["Component", "SvelteComponent", "SvelteSelf"]);
const QUOTES: ReadonlySet<string> = new Set(['"', "'"]);
const WORD_BREAK = /([a-z\d])([A-Z])/gu;

interface Edit {
  readonly start: number;
  readonly end: number;
  readonly text: string;
}

interface Instance {
  start: number;
  end: number;
  name: string;
  attributes: AST.Component["attributes"];
}

type InstanceAttribute = Instance["attributes"][number];

function isInstance(node: object): node is Instance {
  const kind = "type" in node ? node.type : null;
  return typeof kind === "string" && INSTANCE_TYPES.has(kind);
}

function instancesIn(root: AST.Root) {
  const found: Instance[] = [];
  const pending: unknown[] = [root.fragment];
  for (const node of pending) {
    if (typeof node !== "object" || node === null) {
      continue;
    }

    if (isInstance(node)) {
      found.push(node);
    }

    pending.push(...Object.values(node));
  }

  return found;
}

function parsed(source: string) {
  try {
    return parse(source, { modern: true });
  } catch {
    return null;
  }
}

function applyEdits({ source, edits }: { source: string; edits: readonly Edit[] }) {
  return [...edits]
    .sort((left, right) => right.start - left.start || right.end - left.end)
    .reduce((text, edit) => text.slice(0, edit.start) + edit.text + text.slice(edit.end), source);
}

function isClassAttribute(attribute: InstanceAttribute): attribute is AST.Attribute {
  return attribute.type === "Attribute" && attribute.name === "class";
}

function addScopeClass({ source, instance, scope }: { source: string; instance: Instance; scope: string }) {
  const attribute = instance.attributes.find(isClassAttribute);
  const nameEnd = instance.start + 1 + instance.name.length;
  if (attribute === undefined) {
    return [
      {
        start: nameEnd,
        end: nameEnd,
        text: ` class="${scope}"`
      }
    ];
  }

  if (attribute.value === true) {
    return [
      {
        start: attribute.end,
        end: attribute.end,
        text: `="${scope}"`
      }
    ];
  }

  if (QUOTES.has(source.charAt(attribute.end - 1))) {
    return [
      {
        start: attribute.end - 1,
        end: attribute.end - 1,
        text: ` ${scope}`
      }
    ];
  }

  const [tag] = [attribute.value].flat();
  if (tag === undefined || tag.type !== "ExpressionTag") {
    return [];
  }

  return [
    {
      start: tag.start + 1,
      end: tag.start + 1,
      text: "["
    },
    {
      start: tag.end - 1,
      end: tag.end - 1,
      text: `, "${scope}"]`
    }
  ];
}

/**
 * The component with its scope class added to every component instance it writes: a quoted class gets the name
 * appended, an expression becomes `[expression, "svelte-x"]` (a class value that is an array or object works, as
 * `clsx` reads it), and an instance with no class gets one.
 *
 * @param options - The component's source and the scope class.
 * @returns The source to compile; the file on disk is untouched.
 */
export function withScopedInstances({ source, scope }: { source: string; scope: string }) {
  const root = parsed(source);
  if (root === null) {
    return source;
  }

  return applyEdits({
    source,
    edits: instancesIn(root).flatMap(instance =>
      addScopeClass({
        source,
        instance,
        scope
      })
    )
  });
}

function tagOf(name: string) {
  return name.replaceAll(WORD_BREAK, "$1-$2").toLowerCase();
}

function standIn({ source, instance }: { source: string; instance: Instance }) {
  const tag = tagOf(instance.name);
  const nameStart = instance.start + 1;
  const text = source.slice(instance.start, instance.end);
  const closing = text.lastIndexOf(`</${instance.name}`);
  const hasClosing = closing > 0 && text.slice(closing).trimEnd().endsWith(">");
  const dropped = instance.attributes
    .filter(
      attribute =>
        !isClassAttribute(attribute) && attribute.type !== "SpreadAttribute" && attribute.type !== "ClassDirective"
    )
    .map(attribute => ({
      start: attribute.start,
      end: attribute.end,
      text: ""
    }));
  return [
    {
      start: nameStart,
      end: nameStart + instance.name.length,
      text: tag
    },
    ...(hasClosing
      ? [
          {
            start: instance.start + closing + 2,
            end: instance.start + closing + 2 + instance.name.length,
            text: tag
          }
        ]
      : []),
    ...dropped
  ];
}

/**
 * The component with each instance written as the element the engine's tag selector names (`<TextField>` as
 * `<text-field>`), keeping its `class` and spreads, so Svelte's own check of a `<style>` can tell which selectors
 * match an instance and which match nothing.
 *
 * @param source - The component's source.
 * @returns The source for that check.
 */
export function withInstancesAsElements(source: string) {
  const root = parsed(source);
  if (root === null) {
    return source;
  }

  return applyEdits({
    source,
    edits: instancesIn(root).flatMap(instance =>
      standIn({
        source,
        instance
      })
    )
  });
}
