import { defineMissing, describeValue, isObject } from "./define.ts";
import { closeAll, methodOf, openIterator, step } from "./iterators/record.ts";

// `Math.sumPrecise`: https://tc39.es/proposal-math-sum/
// A number is a whole count of the smallest number there is, so whole numbers add them up exactly. Those of one
// exponent are added first, as they are small; the shift comes once per exponent, at the end.

const FRACTION_BITS = 52n;
const EXPONENT_BITS = 11n;
const SIGN_BIT = 1n << (FRACTION_BITS + EXPONENT_BITS);
/** The bit in front of the fraction of a number that is not too small to have one. */
const HIDDEN_BIT = 1n << FRACTION_BITS;
const FRACTION_MASK = HIDDEN_BIT - 1n;
const EXPONENT_MASK = (1n << EXPONENT_BITS) - 1n;
const SIGNIFICANT_BITS = Number(FRACTION_BITS) + 1;
const BINARY = 2;

const floats = new Float64Array(1);
const bits = new BigUint64Array(floats.buffer);

/** The number whose size is `magnitude` counts of the smallest one, rounded to the nearest, a tie to the even one. */
function numberOf({ magnitude, isNegative }: { magnitude: bigint; isNegative: boolean }) {
  const extra = magnitude.toString(BINARY).length - SIGNIFICANT_BITS;
  let rounded = magnitude;
  if (extra > 0) {
    const cut = BigInt(extra);
    const half = 1n << (cut - 1n);
    const kept = magnitude >> cut;
    const lost = magnitude - (kept << cut);
    const isUp = lost > half || (lost === half && (kept & 1n) === 1n);
    // The exponent counts from the bit above the fraction: rounding up past it carries into the exponent by itself
    rounded = (cut << FRACTION_BITS) + kept + (isUp ? 1n : 0n);
  }

  const infinity = EXPONENT_MASK << FRACTION_BITS;
  bits[0] = (rounded > infinity ? infinity : rounded) | (isNegative ? SIGN_BIT : 0n);
  return floats[0] ?? Number.NaN;
}

function createSum() {
  const byExponent = new Map<bigint, bigint>();
  return {
    add(value: number) {
      floats[0] = value;
      const read = bits[0] ?? 0n;
      const exponent = (read >> FRACTION_BITS) & EXPONENT_MASK;
      const fraction = read & FRACTION_MASK;
      const count = exponent === 0n ? fraction : fraction | HIDDEN_BIT;
      const shift = exponent === 0n ? 0n : exponent - 1n;
      byExponent.set(shift, (byExponent.get(shift) ?? 0n) + (value < 0 ? -count : count));
    },
    total() {
      let total = 0n;
      for (const [shift, count] of byExponent) {
        total += count << shift;
      }

      return numberOf({
        magnitude: total < 0n ? -total : total,
        isNegative: total < 0n
      });
    }
  };
}

function iteratorOf(items: unknown) {
  if (items === undefined || items === null) {
    throw new TypeError(`${describeValue(items)} is not iterable`);
  }

  // A text is iterable too, and its characters are refused one by one
  const target: unknown = Object(items);
  return openIterator({
    method:
      isObject(target) &&
      methodOf({
        target,
        key: Symbol.iterator
      }),
    target: items
  });
}

const methods = {
  sumPrecise(items: unknown) {
    const record = iteratorOf(items);
    const sum = createSum();
    // What the infinities and `NaN` add up to, which no exact sum holds
    let unbounded = 0;
    let isAllNegativeZero = true;
    while (true) {
      const { isDone, value } = step(record);
      if (isDone) {
        break;
      }

      if (typeof value !== "number") {
        closeAll({
          open: [record],
          failure: {
            error: new TypeError(`${describeValue(value)} is not a number`)
          }
        });
        continue;
      }

      isAllNegativeZero &&= Object.is(value, -0);

      if (Number.isFinite(value)) {
        sum.add(value);
      } else {
        unbounded += value;
      }
    }

    if (isAllNegativeZero) {
      return -0;
    }

    return unbounded === 0 ? sum.total() : unbounded;
  }
};

/** Adds `Math.sumPrecise` where Node has none. */
export function installSumPrecise() {
  defineMissing({
    owner: Math,
    methods
  });
}
