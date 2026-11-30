// Reads the JVM's own spelling of a type, a method or a class (descriptors and
// generic signatures), which the metadata model carries as strings, into a
// small tree the Kotlin and TypeScript writers share.

/** A type as the JVM spells it: a primitive, an array, a class with its type arguments, or a type variable. */
export type JvmType =
  | {
      readonly kind: "primitive";
      readonly code: string;
    }
  | {
      readonly kind: "array";
      readonly element: JvmType;
    }
  | {
      readonly kind: "class";
      readonly name: string;
      readonly args: readonly TypeArgument[];
    }
  | {
      readonly kind: "variable";
      readonly name: string;
    };

/** One argument of a generic class: `?`, `? extends X`, `? super X` or a plain type. */
export interface TypeArgument {
  readonly variance: "invariant" | "out" | "in" | "star";
  readonly type?: JvmType;
}

/** A type parameter of a class or method with its bounds, the class bound first. */
interface FormalParameter {
  readonly name: string;
  readonly bounds: readonly JvmType[];
}

/** A method's type parameters, parameters and result. */
interface MethodSignature {
  readonly formals: readonly FormalParameter[];
  readonly parameters: readonly JvmType[];
  readonly result: JvmType;
}

/** A class's type parameters and the types it extends or implements, the superclass first. */
interface ClassSignature {
  readonly formals: readonly FormalParameter[];
  readonly superTypes: readonly JvmType[];
}

const PRIMITIVES = "ZBCSIJFDV";

class Reader {
  position = 0;
  private readonly text: string;

  constructor(text: string) {
    this.text = text;
  }

  peek() {
    return this.text.charAt(this.position);
  }

  take() {
    const character = this.peek();
    this.position += 1;
    return character;
  }

  isAtEnd() {
    return this.position >= this.text.length;
  }

  until(stops: string) {
    const start = this.position;
    while (!this.isAtEnd() && !stops.includes(this.peek())) {
      this.position += 1;
    }

    return this.text.slice(start, this.position);
  }
}

function readArgument(reader: Reader): TypeArgument {
  const marker = reader.peek();
  if (marker === "*") {
    reader.take();
    return { variance: "star" };
  }

  if (marker === "+" || marker === "-") {
    reader.take();
    return {
      variance: marker === "+" ? "out" : "in",
      type: readType(reader)
    };
  }

  return {
    variance: "invariant",
    type: readType(reader)
  };
}

function readArguments(reader: Reader) {
  const args: TypeArgument[] = [];
  reader.take();
  while (reader.peek() !== ">") {
    args.push(readArgument(reader));
  }

  reader.take();
  return args;
}

function readClass(reader: Reader): JvmType {
  reader.take();
  let name = reader.until("<;.").replaceAll("/", ".");
  let args: readonly TypeArgument[] = [];
  while (reader.peek() !== ";") {
    if (reader.peek() === "<") {
      args = readArguments(reader);
    } else {
      reader.take();
      name = `${name}$${reader.until("<;.")}`;
      args = [];
    }
  }

  reader.take();
  return {
    kind: "class",
    name,
    args
  };
}

function readType(reader: Reader): JvmType {
  const marker = reader.peek();
  if (marker === "L") {
    return readClass(reader);
  }

  if (marker === "T") {
    reader.take();
    const name = reader.until(";");
    reader.take();
    return {
      kind: "variable",
      name
    };
  }

  if (marker === "[") {
    reader.take();
    return {
      kind: "array",
      element: readType(reader)
    };
  }

  if (!PRIMITIVES.includes(marker)) {
    throw new Error(`"${marker}" is not the start of a JVM type`);
  }

  return {
    kind: "primitive",
    code: reader.take()
  };
}

function readFormals(reader: Reader) {
  const formals: FormalParameter[] = [];
  if (reader.peek() !== "<") {
    return formals;
  }

  reader.take();
  while (reader.peek() !== ">") {
    const name = reader.until(":");
    const bounds: JvmType[] = [];
    while (reader.peek() === ":") {
      reader.take();

      if (reader.peek() !== ":") {
        bounds.push(readType(reader));
      }
    }

    formals.push({
      name,
      bounds
    });
  }

  reader.take();
  return formals;
}

/**
 * Reads a method's descriptor or generic signature.
 *
 * @param text - `(Lfoo/Bar;I)V` or `<T:Ljava/lang/Object;>(TT;)Ljava/util/List<TT;>;`.
 * @returns The type parameters, parameters and result.
 */
export function parseMethodSignature(text: string) {
  const reader = new Reader(text);
  const formals = readFormals(reader);
  reader.take();
  const parameters: JvmType[] = [];
  while (reader.peek() !== ")") {
    parameters.push(readType(reader));
  }

  reader.take();
  const signature: MethodSignature = {
    formals,
    parameters,
    result: readType(reader)
  };
  return signature;
}

/**
 * Reads a class's generic signature.
 *
 * @param text - `<T:Ljava/lang/Object;>Ljava/lang/Object;Lfoo/Bar<TT;>;`.
 * @returns The type parameters and the supertypes.
 */
export function parseClassSignature(text: string) {
  const reader = new Reader(text);
  const formals = readFormals(reader);
  const superTypes: JvmType[] = [];
  while (!reader.isAtEnd()) {
    superTypes.push(readType(reader));
  }

  const signature: ClassSignature = {
    formals,
    superTypes
  };
  return signature;
}
