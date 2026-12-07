// An index's pattern runs in the IDE's JVM, so a JavaScript regular expression is rewritten in Java's dialect, with
// the same meaning, and what Java cannot say the same way is refused at build time. The grammar's translator
// (`tooling/crates/toolchain/src/grammar/pattern.rs`) writes `regex-syntax`, which has no lookarounds, and so does
// not fit here.

/** The group of a pattern whose text is the key an occurrence is found by. */
const KEY_GROUP = "key";

const LINE_ENDS = String.raw`\n\r\u2028\u2029`;
const SPACE = String.raw`\t\n\x0B\f\r \xA0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF`;
const KEPT_FLAGS = new Set(["d", "g", "i", "m", "s", "u"]);
/** Escapes Java reads as JavaScript does, inside a class and out. */
const SHARED_ESCAPES = new Set(["d", "D", "w", "W", "n", "r", "t", "f"]);
const CATEGORY = /^(?:(?:General_Category|gc)=)?(?<category>[LMNPSZC][a-z]?)$/u;
const SCRIPT = /^(?:Script|sc)=(?<script>[A-Za-z_]+)$/u;
/** The length of `[^]`. */
const ANY_CLASS_LENGTH = "[^]".length;
const QUANTIFIER = /^\{\d+(?:,\d*)?\}/u;
/** One escape: a hex, Unicode, property or control escape whole, or the backslash and one character. */
const ESCAPE = /^\\(?:x[\da-fA-F]{2}|u\{[\da-fA-F]+\}|u[\da-fA-F]{4}|[pP]\{[^}]*\}|c[A-Za-z]|[\s\S])/u;
const GROUP_NAME = /^\(\?<(?<name>[^=!>][^>]*)>/u;
const JAVA_GROUP_NAME = /^[A-Za-z][A-Za-z0-9]*$/u;

interface Reading {
  readonly escape: string;
  readonly isInClass: boolean;
  readonly isUnicode: boolean;
}

function refuse(what: string): never {
  throw new Error(`${what}, which the IDE's Java regular expressions do not read the same way`);
}

function propertyOf(escape: string) {
  const isNegated = escape.startsWith("\\P");
  const name = escape.slice(3, -1);
  const category = CATEGORY.exec(name)?.groups?.["category"];
  const script = SCRIPT.exec(name)?.groups?.["script"];
  const java = category ?? (script === undefined ? undefined : `script=${script}`);
  if (java === undefined) {
    return refuse(`it uses ${escape}; keep to general categories (\\p{L}) and \\p{Script=...}`);
  }

  return `\\${isNegated ? "P" : "p"}{${java}}`;
}

function translateEscape({ escape, isInClass, isUnicode }: Reading) {
  const [, kind = ""] = escape;
  const isLong = escape.length > 2;
  if (SHARED_ESCAPES.has(kind)) {
    return escape;
  }

  switch (kind) {
    case "s":
      return isInClass ? SPACE : `[${SPACE}]`;
    case "S":
      return `[^${SPACE}]`;
    case "v":
      return String.raw`\x0B`;
    case "0":
      return String.raw`\x00`;
    case "b":
      return isInClass ? String.raw`\x08` : escape;
    case "B":
      return escape;
    case "x":
    case "c":
      return isLong ? escape : refuse(`it has a lone \\${kind}`);
    case "u":
      if (!isLong || (escape[2] === "{" && !isUnicode)) {
        return refuse("it has a \\u that is not \\uHHHH (\\u{...} needs the u flag)");
      }

      return escape[2] === "{" ? `\\x${escape.slice(2)}` : escape;
    case "p":
    case "P":
      return isLong && isUnicode ? propertyOf(escape) : refuse(`\\${kind} needs the u flag`);
    case "k":
      return refuse("it has a backreference");
    default:
      if (/[1-9]/u.test(kind)) {
        return refuse("it has a backreference");
      }

      return /[A-Za-z]/u.test(kind) ? refuse(`it escapes the letter ${kind}`) : escape;
  }
}

/** A class from its `[` to its `]`: Java reads `[` and `&&` in one as operators, JavaScript as characters. */
function translateClass({ source, isUnicode }: { source: string; isUnicode: boolean }) {
  const isNegated = source[1] === "^";
  let index = isNegated ? 2 : 1;
  if (source[index] === "]") {
    // `[^]` is any character at all, and `[]` matches nothing
    if (!isNegated) {
      return refuse("it has an empty class []");
    }

    return {
      java: String.raw`[\s\S]`,
      length: ANY_CLASS_LENGTH
    };
  }

  let java = isNegated ? "[^" : "[";
  while (index < source.length && source[index] !== "]") {
    const escape = ESCAPE.exec(source.slice(index))?.[0];
    const character = source[index] ?? "";
    const isOperator = character === "[" || character === "&";
    if (escape === undefined) {
      java += isOperator ? `\\${character}` : character;
    } else {
      java += translateEscape({
        escape,
        isInClass: true,
        isUnicode
      });
    }

    index += escape?.length ?? 1;
  }

  return {
    java: `${java}]`,
    length: index + 1
  };
}

function translateAnchor({ anchor, isMultiline }: { anchor: string; isMultiline: boolean }) {
  if (anchor === "^") {
    return isMultiline ? `(?<![^${LINE_ENDS}])` : "^";
  }

  // Java's `$` also matches before a final line break
  return isMultiline ? `(?![^${LINE_ENDS}])` : String.raw`\z`;
}

function translateGroup(rest: string) {
  const name = GROUP_NAME.exec(rest)?.groups?.["name"];
  if (name !== undefined && !JAVA_GROUP_NAME.test(name)) {
    return refuse(`the group name ${name} must be letters and digits`);
  }

  const hasFlags = rest.startsWith("(?") && !/^\(\?(?::|=|!|<)/u.test(rest);
  if (hasFlags) {
    return refuse("it changes flags inside the pattern");
  }

  return "(";
}

/**
 * Rewrites the pattern of an index entry for Java.
 *
 * @param pattern - The pattern of an index entry; it must have a named group `key`.
 * @returns The Java source, flags included.
 * @throws {Error} When it has no `key` group, or says something Java reads differently.
 * @example
 *   javaPatternOf(/^# (?<key>.+)$/m); // "(?<![^\\n\\r\\u2028\\u2029])# (?<key>[^...]+)(?![^...])"
 */
export function javaPatternOf(pattern: RegExp) {
  if (!pattern.source.includes(`(?<${KEY_GROUP}>`)) {
    throw new Error(`it has no (?<${KEY_GROUP}>...) group to say what an occurrence is found by`);
  }

  return javaSourceOf(pattern);
}

/**
 * Rewrites a JavaScript regular expression as a Java one that matches the same text.
 *
 * @param pattern - The regular expression.
 * @returns The Java source, flags included.
 * @throws {Error} When it says something Java reads differently.
 * @example
 *   javaSourceOf(/a.c/s); // "a(?s:.)c"
 */
export function javaSourceOf({ source, flags }: RegExp) {
  const unknown = Array.from(flags).find(flag => !KEPT_FLAGS.has(flag));
  if (unknown !== undefined) {
    return refuse(`it has the flag ${unknown}`);
  }

  const isUnicode = flags.includes("u");
  const isMultiline = flags.includes("m");
  const any = flags.includes("s") ? "(?s:.)" : `[^${LINE_ENDS}]`;
  // The lookbehinds the reading is inside of, as the depth each opened at: Java needs their length bounded
  const lookbehinds: number[] = [];
  let depth = 0;
  let java = flags.includes("i") ? "(?iu)" : "";
  let index = 0;
  while (index < source.length) {
    const rest = source.slice(index);
    const character = source[index] ?? "";
    const escape = ESCAPE.exec(rest)?.[0];
    if (escape !== undefined) {
      java += translateEscape({
        escape,
        isInClass: false,
        isUnicode
      });
      index += escape.length;
      continue;
    }

    if (character === "[") {
      const translated = translateClass({
        source: rest,
        isUnicode
      });
      java += translated.java;
      index += translated.length;
      continue;
    }

    const quantifier = QUANTIFIER.exec(rest)?.[0];
    const isUnbounded = character === "*" || character === "+" || quantifier?.endsWith(",}") === true;
    const isEndlessLookbehind = isUnbounded && lookbehinds.length > 0;
    if (isEndlessLookbehind) {
      return refuse("a lookbehind of it has no longest length");
    }

    if (quantifier !== undefined) {
      java += quantifier;
      index += quantifier.length;
      continue;
    }

    if (character === "(") {
      java += translateGroup(rest);
      depth += 1;
      const isLookbehind = rest.startsWith("(?<=") || rest.startsWith("(?<!");
      if (isLookbehind) {
        lookbehinds.push(depth);
      }
    } else if (character === ")") {
      java += character;

      if (lookbehinds.at(-1) === depth) {
        lookbehinds.pop();
      }

      depth -= 1;
    } else if (character === "^" || character === "$") {
      java += translateAnchor({
        anchor: character,
        isMultiline
      });
    } else if (character === ".") {
      java += any;
    } else {
      // A brace that is no quantifier is itself in JavaScript and an error in Java
      java += character === "{" ? "\\{" : character;
    }

    index += 1;
  }

  return java;
}
