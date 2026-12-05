// A recorded command stream: 32-bit words, floats as their bits.

/** Marks a value the web leaves out. */
export const NONE = 0xffff_ffff;

const float = new Float32Array(1);
const bits = new Uint32Array(float.buffer);

/** Records commands for `submit`. */
export class CommandStream {
  private readonly words: number[] = [];

  push(...values: number[]) {
    this.words.push(...values);
  }

  pushFloats(...values: number[]) {
    for (const value of values) {
      float[0] = value;
      this.words.push(bits[0] ?? 0);
    }
  }

  take() {
    return Uint32Array.from(this.words);
  }
}
