// IndexedDB keys as bytes that sort the way the keys do, so SQLite's own order is IndexedDB's.

/** What may be a key. */
export type IDBValidKey = number | string | Date | Uint8Array | IDBValidKey[];

const Tag = {
  END: 0,
  ITEM: 1,
  NUMBER: 0x10,
  DATE: 0x20,
  STRING: 0x30,
  BINARY: 0x40,
  ARRAY: 0x50
} as const;

const DOUBLE_BYTES = 8;
const BYTE = 0xff;
const SIGN = 0x80;
const BYTE_BITS = 8;

function dataError(message: string) {
  return new DOMException(message, "DataError");
}

// A big-endian double with its sign bit flipped (all bits for a negative) sorts as the number does.
function writeDouble({ value, bytes }: { value: number; bytes: number[] }) {
  if (Number.isNaN(value)) {
    throw dataError("NaN is not a valid key");
  }

  const buffer = Buffer.alloc(DOUBLE_BYTES);
  buffer.writeDoubleBE(value);
  const isNegative = ((buffer[0] ?? 0) & SIGN) !== 0;
  for (const [iByte, byte] of buffer.entries()) {
    const flip = iByte === 0 ? SIGN : 0;
    bytes.push(isNegative ? byte ^ BYTE : byte ^ flip);
  }
}

function write({ key, bytes }: { key: unknown; bytes: number[] }) {
  if (typeof key === "number") {
    bytes.push(Tag.NUMBER);
    writeDouble({
      value: key,
      bytes
    });
  } else if (key instanceof Date) {
    bytes.push(Tag.DATE);
    writeDouble({
      value: key.getTime(),
      bytes
    });
  } else if (typeof key === "string") {
    bytes.push(Tag.STRING);
    for (let iUnit = 0; iUnit < key.length; iUnit++) {
      const unit = key.charCodeAt(iUnit);
      bytes.push(Tag.ITEM, unit >> BYTE_BITS, unit & BYTE);
    }

    bytes.push(Tag.END);
  } else if (key instanceof Uint8Array) {
    bytes.push(Tag.BINARY);
    for (const byte of key) {
      bytes.push(Tag.ITEM, byte);
    }

    bytes.push(Tag.END);
  } else if (Array.isArray(key)) {
    bytes.push(Tag.ARRAY);
    for (const item of key) {
      write({
        key: item,
        bytes
      });
    }

    bytes.push(Tag.END);
  } else {
    throw dataError(`${String(key)} is not a valid key: use a number, string, Date, bytes or an array of them`);
  }
}

/** The bytes of a key; throws `DataError` for what is not one. */
export function encodeKey(key: unknown) {
  const bytes: number[] = [];
  write({
    key,
    bytes
  });
  return Uint8Array.from(bytes);
}

function read(cursor: { bytes: Uint8Array; offset: number }): IDBValidKey {
  const { bytes } = cursor;
  function next() {
    return bytes[cursor.offset++] ?? Tag.END;
  }

  const tag = next();
  const isNumeric = tag === Tag.NUMBER || tag === Tag.DATE;
  if (isNumeric) {
    const buffer = Buffer.from(bytes.subarray(cursor.offset, cursor.offset + DOUBLE_BYTES));
    cursor.offset += DOUBLE_BYTES;
    const isPositive = ((buffer[0] ?? 0) & SIGN) !== 0;
    for (const [iByte, byte] of buffer.entries()) {
      const flip = iByte === 0 ? SIGN : 0;
      buffer[iByte] = isPositive ? byte ^ flip : byte ^ BYTE;
    }

    const value = buffer.readDoubleBE();
    return tag === Tag.DATE ? new Date(value) : value;
  }

  if (tag === Tag.STRING) {
    let text = "";
    while (next() === Tag.ITEM) {
      const high = next();
      text += String.fromCharCode((high << BYTE_BITS) | next());
    }

    return text;
  }

  if (tag === Tag.BINARY) {
    const items: number[] = [];
    while (next() === Tag.ITEM) {
      items.push(next());
    }

    return Uint8Array.from(items);
  }

  const items: IDBValidKey[] = [];
  while (bytes[cursor.offset] !== Tag.END) {
    items.push(read(cursor));
  }

  cursor.offset++;
  return items;
}

/** The key those bytes were made from. */
export function decodeKey(bytes: Uint8Array) {
  return read({
    bytes,
    offset: 0
  });
}

/**
 * The web's `IDBKeyRange`.
 *
 * @example
 *   const range = IDBKeyRange.bound(1, 10, false, true);
 */
export class IDBKeyRange {
  readonly lower: IDBValidKey | undefined;
  readonly upper: IDBValidKey | undefined;
  readonly lowerOpen: boolean;
  readonly upperOpen: boolean;

  private constructor({
    lower,
    upper,
    isLowerOpen,
    isUpperOpen
  }: {
    lower?: IDBValidKey | undefined;
    upper?: IDBValidKey | undefined;
    isLowerOpen: boolean;
    isUpperOpen: boolean;
  }) {
    this.lower = lower;
    this.upper = upper;
    this.lowerOpen = isLowerOpen;
    this.upperOpen = isUpperOpen;
  }

  static only(value: IDBValidKey) {
    return IDBKeyRange.bound(value, value);
  }

  static lowerBound(lower: IDBValidKey, isOpen = false) {
    return new IDBKeyRange({
      lower,
      isLowerOpen: isOpen,
      isUpperOpen: true
    });
  }

  static upperBound(upper: IDBValidKey, isOpen = false) {
    return new IDBKeyRange({
      upper,
      isLowerOpen: true,
      isUpperOpen: isOpen
    });
  }

  // Positional, as the web's IDBKeyRange is.
  static bound(lower: IDBValidKey, upper: IDBValidKey, isLowerOpen = false, isUpperOpen = false) {
    const order = Buffer.compare(encodeKey(lower), encodeKey(upper));
    const isEmpty = order === 0 && (isLowerOpen || isUpperOpen);
    if (order > 0 || isEmpty) {
      throw dataError("IDBKeyRange: the lower bound is above the upper one");
    }

    return new IDBKeyRange({
      lower,
      upper,
      isLowerOpen,
      isUpperOpen
    });
  }

  includes(key: IDBValidKey) {
    const encoded = encodeKey(key);
    const fromLower = this.lower === undefined ? 1 : Buffer.compare(encoded, encodeKey(this.lower));
    const fromUpper = this.upper === undefined ? -1 : Buffer.compare(encoded, encodeKey(this.upper));
    const isAbove = this.lowerOpen ? fromLower > 0 : fromLower >= 0;
    const isBelow = this.upperOpen ? fromUpper < 0 : fromUpper <= 0;
    return isAbove && isBelow;
  }
}

/** The SQL condition (`""` for all) and its values that keep `column` inside a key or a range. */
export function rangeClause({ query, column }: { query: unknown; column: string }) {
  const parts: string[] = [];
  const values: Uint8Array[] = [];
  if (query instanceof IDBKeyRange) {
    if (query.lower !== undefined) {
      parts.push(`${column} ${query.lowerOpen ? ">" : ">="} ?`);
      values.push(encodeKey(query.lower));
    }

    if (query.upper !== undefined) {
      parts.push(`${column} ${query.upperOpen ? "<" : "<="} ?`);
      values.push(encodeKey(query.upper));
    }
  } else if (query !== undefined && query !== null) {
    parts.push(`${column} = ?`);
    values.push(encodeKey(query));
  }

  return {
    clause: parts.join(" AND "),
    values
  };
}
