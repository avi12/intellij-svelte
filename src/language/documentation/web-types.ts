import { readFileSync, statSync } from "node:fs";
import path from "node:path";

import { z } from "zod";

// What WebStorm reads of a web-types file to document an attribute itself: the elements, their attributes and the
// element each extends (`/html/elements/ButtonBase`), plus the attributes every element takes
const attributeSchema = z.object({
  name: z.string(),
  description: z.string().optional(),
  "doc-url": z.string().optional()
});
const elementSchema = z.object({
  name: z.string(),
  description: z.string().optional(),
  "doc-url": z.string().optional(),
  extends: z.string().optional(),
  attributes: z.array(attributeSchema).default([])
});
const webTypesSchema = z.object({
  contributions: z
    .object({
      html: z
        .object({
          elements: z.array(elementSchema).default([]),
          attributes: z.array(attributeSchema).default([])
        })
        .default({
          elements: [],
          attributes: []
        })
    })
    .default({
      html: {
        elements: [],
        attributes: []
      }
    })
});
const packageSchema = z.object({
  "web-types": z.union([z.string(), z.array(z.string())]).optional(),
  dependencies: z.record(z.string(), z.string()).optional(),
  devDependencies: z.record(z.string(), z.string()).optional(),
  peerDependencies: z.record(z.string(), z.string()).optional()
});

type WebTypesElement = z.infer<typeof elementSchema>;

/** The attributes one web-types file documents: by element (with the element it extends), and on every element. */
interface DocumentedAttributes {
  elements: ReadonlyMap<
    string,
    {
      attributes: ReadonlySet<string>;
      base: string | undefined;
      isDocumented: boolean;
    }
  >;
  global: ReadonlySet<string>;
}

const MAX_INHERITANCE_DEPTH = 16;
const PACKAGE_FILE = "package.json";
const MODULES_FOLDER = "node_modules";

function stampOf(file: string) {
  try {
    return statSync(file).mtimeMs;
  } catch {
    return undefined;
  }
}

// A reader of one kind of file that reads a file again only once its modification time moves
function fileCache<T>(read: (text: string) => T | undefined) {
  const entries = new Map<
    string,
    {
      stamp: number;
      value: T | undefined;
    }
  >();
  return (file: string) => {
    const stamp = stampOf(file);
    if (stamp === undefined) {
      return undefined;
    }

    const hit = entries.get(file);
    if (hit?.stamp === stamp) {
      return hit.value;
    }

    let value: T | undefined;
    try {
      value = read(readFileSync(file, "utf8"));
    } catch {
      value = undefined;
    }

    entries.set(file, {
      stamp,
      value
    });
    return value;
  };
}

function isDocumented(attribute: z.infer<typeof attributeSchema>) {
  return attribute.description !== undefined || attribute["doc-url"] !== undefined;
}

function documentedNames(attributes: readonly z.infer<typeof attributeSchema>[]) {
  return new Set(attributes.filter(isDocumented).map(({ name }) => name));
}

function readWebTypes(text: string) {
  const parsed = webTypesSchema.safeParse(JSON.parse(text));
  if (!parsed.success) {
    return undefined;
  }

  const { elements, attributes } = parsed.data.contributions.html;
  return {
    elements: new Map(
      elements.map((element: WebTypesElement) => [
        element.name,
        {
          attributes: documentedNames(element.attributes),
          isDocumented: isDocumented(element),
          base: element.extends?.split("/").at(-1)
        }
      ])
    ),
    global: documentedNames(attributes)
  } satisfies DocumentedAttributes;
}

function readPackage(text: string) {
  const parsed = packageSchema.safeParse(JSON.parse(text));
  return parsed.success ? parsed.data : undefined;
}

const packageAt = fileCache(readPackage);
const webTypesAt = fileCache(readWebTypes);

function webTypesFilesOf(packageFile: string) {
  const manifest = packageAt(packageFile);
  const declared = manifest?.["web-types"];
  const files = declared === undefined ? [] : [declared].flat();
  return files.map(file => path.resolve(path.dirname(packageFile), file));
}

function ancestors(folder: string) {
  const folders = [folder];
  for (let parent = path.dirname(folder); parent !== folders.at(-1); parent = path.dirname(parent)) {
    folders.push(parent);
  }

  return folders;
}

function nearestPackage(folder: string) {
  return ancestors(folder)
    .map(each => path.join(each, PACKAGE_FILE))
    .find(file => stampOf(file) !== undefined);
}

function installedPackage({ from, name }: { from: string; name: string }) {
  return ancestors(from)
    .map(each => path.join(each, MODULES_FOLDER, name, PACKAGE_FILE))
    .find(file => stampOf(file) !== undefined);
}

// The web-types WebStorm loads for a file: its project's own and those of the packages that project depends on
function webTypesFor(file: string) {
  const own = nearestPackage(path.dirname(file));
  if (own === undefined) {
    return [];
  }

  const manifest = packageAt(own);
  const names = Object.keys({
    ...manifest?.dependencies,
    ...manifest?.devDependencies,
    ...manifest?.peerDependencies
  });
  const installed = names
    .map(name =>
      installedPackage({
        from: path.dirname(own),
        name
      })
    )
    .filter(each => each !== undefined);
  return [own, ...installed]
    .flatMap(webTypesFilesOf)
    .map(webTypesAt)
    .filter(each => each !== undefined);
}

function declares({ webTypes, tag, attribute }: { webTypes: DocumentedAttributes; tag: string; attribute: string }) {
  if (webTypes.global.has(attribute)) {
    return true;
  }

  let current = webTypes.elements.get(tag);
  for (let depth = 0; current !== undefined && depth < MAX_INHERITANCE_DEPTH; depth++) {
    if (current.attributes.has(attribute)) {
      return true;
    }

    current = current.base === undefined ? undefined : webTypes.elements.get(current.base);
  }

  return false;
}

/**
 * Whether WebStorm documents an attribute of a tag itself, from the web-types of the file's project or of a package
 * it depends on (the `web-types` field of a `package.json`): an attribute declared there with a description or a
 * `doc-url`, on the element, an element it extends, or every element. A relative path is never documented natively.
 *
 * @example
 * if (isNativelyDocumented({ file: "/app/src/Page.svelte", tag: "Button", attribute: "appearance" })) {
 *   return null;
 * }
 * @param options - The absolute path of the file, the tag as written and the attribute's name.
 * @returns True when the IDE shows its own page for the attribute.
 */
export function isNativelyDocumented({ file, tag, attribute }: { file: string; tag: string; attribute: string }) {
  if (!path.isAbsolute(file)) {
    return false;
  }

  return webTypesFor(file).some(webTypes =>
    declares({
      webTypes,
      tag,
      attribute
    })
  );
}

/**
 * Whether WebStorm documents a tag itself, from the web-types of the file's project or of a package it depends on:
 * an element declared there with a description or a `doc-url`. The IDE shows one page for it, so a second page of the
 * same tag would make the popup a pager of two.
 *
 * @example
 * if (isTagNativelyDocumented({ file: "/app/src/Page.svelte", tag: "StackPanel" })) {
 *   return null;
 * }
 * @param options - The absolute path of the file and the tag as written.
 * @returns True when the IDE shows its own page for the tag.
 */
export function isTagNativelyDocumented({ file, tag }: { file: string; tag: string }) {
  if (!path.isAbsolute(file)) {
    return false;
  }

  return webTypesFor(file).some(webTypes => webTypes.elements.get(tag)?.isDocumented === true);
}
