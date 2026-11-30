// Reads a JVM generic signature (`(Ljava/util/List<Lcom/x/Y;>;I)V`) far enough to type a member: classes with their
// type arguments, arrays and primitives. A type variable or a wildcard is a type nothing is known of.

/** One type of a member's signature. */
export type SigType =
  | {
      readonly kind: "primitive";
      readonly name: string;
    }
  | {
      readonly kind: "class";
      readonly name: string;
      readonly args: readonly SigType[];
    }
  | {
      readonly kind: "array";
      readonly element: SigType;
    }
  | { readonly kind: "unknown" };

const PRIMITIVE_CODES: Readonly<Record<string, string>> = {
  Z: "boolean",
  B: "byte",
  C: "char",
  S: "short",
  I: "int",
  J: "long",
  F: "float",
  D: "double",
  V: "void"
};
const UNKNOWN: SigType = { kind: "unknown" };
const TYPE_PARAMETERS_OPEN = "<";

function depthChange(character: string) {
  if (character === "<") {
    return 1;
  }

  return character === ">" ? -1 : 0;
}

class Reader {
  position = 0;
  readonly text: string;

  constructor(text: string) {
    this.text = text;
  }

  peek() {
    return this.text[this.position] ?? "";
  }

  next() {
    return this.text[this.position++] ?? "";
  }

  until(stop: string) {
    const end = this.text.indexOf(stop, this.position);
    const found = this.text.slice(this.position, end === -1 ? this.text.length : end);
    this.position = end === -1 ? this.text.length : end + stop.length;
    return found;
  }

  skipTypeParameters() {
    if (this.peek() !== TYPE_PARAMETERS_OPEN) {
      return;
    }

    let depth = 0;
    do {
      const character = this.next();
      depth += depthChange(character);
    } while (depth > 0 && this.position < this.text.length);
  }
}

function readClass(reader: Reader) {
  let name = "";
  let args: SigType[] = [];
  for (;;) {
    const character = reader.next();
    if (character === ";" || character === "") {
      break;
    }

    if (character === "<") {
      args = readArguments(reader);
    } else if (character === ".") {
      name += "$";
    } else {
      name += character === "/" ? "." : character;
    }
  }

  const result: SigType = {
    kind: "class",
    name,
    args
  };
  return result;
}

function readArguments(reader: Reader) {
  const args: SigType[] = [];
  while (reader.peek() !== ">" && reader.peek() !== "") {
    const marker = reader.peek();
    if (marker === "*") {
      reader.next();
      args.push(UNKNOWN);
    } else {
      if (marker === "+" || marker === "-") {
        reader.next();
      }

      args.push(readType(reader));
    }
  }

  reader.next();
  return args;
}

function readType(reader: Reader): SigType {
  const code = reader.next();
  if (code === "[") {
    const array: SigType = {
      kind: "array",
      element: readType(reader)
    };
    return array;
  }

  if (code === "L") {
    const parsed: SigType = readClass(reader);
    return parsed;
  }

  if (code === "T") {
    reader.until(";");
    return UNKNOWN;
  }

  const primitive = PRIMITIVE_CODES[code];
  const scalar: SigType =
    primitive === undefined
      ? UNKNOWN
      : {
          kind: "primitive",
          name: primitive
        };
  return scalar;
}

/**
 * The types of a method signature or descriptor.
 *
 * @param signature - Like `<T:Ljava/lang/Object;>(Ljava/util/List<TT;>;I)Lcom/x/Y;`.
 * @returns The parameters and the result.
 */
export function parseMethodSignature(signature: string) {
  const reader = new Reader(signature);
  reader.skipTypeParameters();
  reader.next();
  const parameters: SigType[] = [];
  while (reader.peek() !== ")" && reader.peek() !== "") {
    parameters.push(readType(reader));
  }

  reader.next();
  return {
    parameters,
    result: readType(reader)
  };
}
