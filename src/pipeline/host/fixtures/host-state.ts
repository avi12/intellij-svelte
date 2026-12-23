// Finds what the Kotlin host keeps in a place that every project and thread shares: a property that can change, of a
// file, an `object` or a class. Reads the sources by their indentation, which ktlint holds to two spaces.
import { packageOf } from "./host-classes.ts";

const INDENT = 2;
const SCOPE =
  /^(?<indent> *)(?:(?:public|internal|private|protected|abstract|open|sealed|data|final|inner|enum|annotation|fun) )*(?:(?<companion>companion object)(?: \w+)?|(?<keyword>class|object|interface) (?<name>\w+))/u;
const PROPERTY =
  /^(?<indent> *)(?:@\S+ )*(?:(?:public|internal|private|protected|override|open|final|lateinit) )*(?<keyword>val|var) (?<name>\w+)/u;
const GENERICS = /<[^<>]*>/gu;
/** What makes a collection, a cell or a cache that can change after it is made. */
const MUTABLE =
  /\b(?:mutable\w+Of|toMutable\w+|(?:array|linked|hash|sorted)\w*Of|\w*(?:HashMap|HashSet|TreeMap|TreeSet|ArrayList|ArrayDeque|LinkedList|Deque|Queue|BitSet)|Atomic\w+|CopyOnWrite\w+|newKeySet|synchronized(?:Map|List|Set|Collection)|ThreadLocal|RecentMap|Mutable\w+Flow)\b *[.(]/u;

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

/** The properties of a Kotlin file that can change: every `var`, and a `val` of something mutable. */
export function mutablePropertiesIn(kotlin: string) {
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
    const canChange = keyword === "var" || MUTABLE.test(text);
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
