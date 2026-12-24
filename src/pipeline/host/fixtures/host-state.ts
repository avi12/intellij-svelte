// Finds what the Kotlin host keeps in a place that every project and thread shares: a property that can change, of a
// file, an `object` or a class. Reads the sources by their indentation, which ktlint holds to two spaces.
import { hostClassesIn, nameOf, packageOf } from "./host-classes.ts";

const INDENT = 2;
const SCOPE =
  /^(?<indent> *)(?:(?:public|internal|private|protected|abstract|open|sealed|data|final|inner|enum|annotation|fun) )*(?:(?<companion>companion object)(?: \w+)?|(?<keyword>class|object|interface) (?<name>\w+))/u;
/** An extension property is no state: it keeps nothing of its own. */
const PROPERTY =
  /^(?<indent> *)(?:@\S+ )*(?:(?:public|internal|private|protected|override|open|final|lateinit) )*(?<keyword>val|var) (?<name>\w+)\b(?![.<?])/u;
const CONSTRUCTION = /\b(?<name>[A-Z]\w*) *[({]/gu;
const GENERICS = /<[^<>]*>/gu;
/** What makes a collection or a cell that can change after it is made; the host's own classes are found, not named. */
const MUTABLE =
  /\b(?:mutable\w+Of|toMutable\w+|(?:array|linked|hash|sorted)\w*Of|\w*(?:HashMap|HashSet|TreeMap|TreeSet|ArrayList|ArrayDeque|LinkedList|Deque|Queue|BitSet)|Atomic\w+|CopyOnWrite\w+|newKeySet|synchronized(?:Map|List|Set|Collection)|ThreadLocal|Mutable\w+Flow)\b *[.(]/u;

/** One property that can change after its owner is made. */
interface MutableProperty {
  /** The class or object that holds it (`diagnostics.HostInspection`), or the package of a property of the file. */
  readonly owner: string;

  /** Its full name: `diagnostics.HostInspection.stored`. */
  readonly name: string;

  /** Whether one instance serves everybody: a property of the file, of an `object` or of a companion. */
  readonly isShared: boolean;
}

interface Scope {
  readonly indent: number;
  readonly name: string;
  readonly isShared: boolean;
}

/** The text of a property: its line and the deeper ones under it, up to a getter, which keeps nothing. */
function declarationAt({ lines, index, indent }: { lines: readonly string[]; index: number; indent: number }) {
  const [first = "", ...rest] = lines.slice(index);
  const end = rest.findIndex(line => line.trim() !== "" && line.search(/\S/u) <= indent);
  const [kept = ""] = [first, ...rest.slice(0, end === -1 ? undefined : end)].join("\n").split(/\bget\(\)/u);
  let plain = kept;
  while (plain.replaceAll(GENERICS, "") !== plain) {
    plain = plain.replaceAll(GENERICS, "");
  }

  return plain;
}

/** Whether a text makes something that can change: a collection or a cell, or one of the classes `makers` names. */
function isMakingState({ text, makers }: { text: string; makers: ReadonlySet<string> }) {
  const made = [...text.matchAll(CONSTRUCTION)].map(({ groups: { name = "" } = {} }) => name);
  return MUTABLE.test(text) || made.some(name => makers.has(name));
}

/**
 * The names a file makes the `stateful` classes by, which are given by their full names: a top-level one of any package
 * by its simple name, a nested one only in its own package.
 */
function makersIn({ kotlin, stateful }: { kotlin: string; stateful: ReadonlySet<string> }) {
  const packageName = packageOf(kotlin);
  const makers = [...stateful].flatMap(fullName => {
    const [, home = "", path = ""] = /^(?<home>[a-z\d.]+)\.(?<path>[A-Z].*)$/u.exec(fullName) ?? [];
    const isOutOfReach = path.includes(".") && home !== packageName;
    return isOutOfReach ? [] : [path.slice(path.lastIndexOf(".") + 1)];
  });
  return new Set(makers);
}

/** The properties of one file that can change: every `var`, and a `val` of something mutable. */
function mutablePropertiesIn({ kotlin, makers }: { kotlin: string; makers: ReadonlySet<string> }) {
  const lines = kotlin.split("\n");
  const root: Scope = {
    indent: -INDENT,
    name: packageOf(kotlin),
    isShared: true
  };
  let scopes = [root];
  const found: MutableProperty[] = [];
  for (const [index, line] of lines.entries()) {
    const indent = line.search(/\S/u);
    // The lines of a constructor's parameters end with one that closes them at the indentation of the class
    const isInside = indent === -1 || line.trimStart().startsWith(")");
    if (isInside) {
      continue;
    }

    scopes = scopes.filter(scope => scope.indent < indent);
    const { name: owner, isShared } = scopes.at(-1) ?? root;
    const scope = SCOPE.exec(line)?.groups;
    if (scope !== undefined) {
      const { keyword, companion, name = "" } = scope;
      scopes.push({
        indent,
        name: companion === undefined ? `${owner}.${name}` : owner,
        isShared: companion !== undefined || keyword === "object"
      });
      continue;
    }

    const { keyword, name = "" } = PROPERTY.exec(line)?.groups ?? {};
    const isMember = keyword !== undefined && indent === (scopes.at(-1) ?? root).indent + INDENT;
    if (!isMember) {
      continue;
    }

    const text = declarationAt({
      lines,
      index,
      indent
    });
    const canChange =
      keyword === "var" ||
      isMakingState({
        text,
        makers
      });
    if (canChange) {
      found.push({
        owner,
        name: `${owner}.${name}`,
        isShared
      });
    }
  }

  return found;
}

/** The classes of a file that extend something that can change: the map with a limit is a map. */
function statefulByParentIn({ kotlin, makers }: { kotlin: string; makers: ReadonlySet<string> }) {
  return hostClassesIn(kotlin)
    .filter(({ supertypes }) =>
      supertypes.some(supertype =>
        isMakingState({
          text: `${supertype}(`,
          makers
        })
      )
    )
    .map(nameOf);
}

/**
 * The properties of the given Kotlin files that can change: every `var`, a `val` of a mutable collection or cell, and a
 * `val` of a class of theirs that has such a property itself, however deep.
 */
export function mutablePropertiesOf(files: readonly string[]) {
  const stateful = new Set<string>();
  for (;;) {
    const known = stateful.size;
    const found = files.flatMap(kotlin => {
      const makers = makersIn({
        kotlin,
        stateful
      });
      const extending = statefulByParentIn({
        kotlin,
        makers
      });
      for (const name of extending) {
        stateful.add(name);
      }

      return mutablePropertiesIn({
        kotlin,
        makers
      });
    });
    for (const { owner } of found.filter(({ isShared }) => !isShared)) {
      stateful.add(owner);
    }

    if (stateful.size === known) {
      return found;
    }
  }
}
