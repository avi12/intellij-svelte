import assert from "node:assert/strict";
import { test } from "node:test";

import { tablesOf } from "./sfnt.ts";
import { unpackFont } from "./unpack.ts";

// One font of four glyphs (none, a square, a curved one with a hole, and the square moved), packed both ways
const TINY_WOFF = [
  "d09GRgABAAAAAAKIAAoAAAAAAqQAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAABPUy8yAAABaAAAACkAAABgRSBEt2NtYXAAAAGkAAAA",
  "LAAAADQADACWZ2x5ZgAAAdwAAABSAAAAUnMHlyFoZWFkAAAA9AAAADYAAAA2L69re2hoZWEAAAEsAAAAHwAAACQFFgGfaG10eAAA",
  "AZQAAAAQAAAAEAg+AIJsb2NhAAAB0AAAAAoAAAAKADYAIW1heHAAAAFMAAAAGwAAACAACQAPbmFtZQAAAjAAAABLAAAAV2VRdG5w",
  "b3N0AAACfAAAAAwAAAAgAAMAAAABAAAAAQAA8AMetl8PPPUAAwPoAAAAAOdSE/kAAAAA51IT+gAA/+wB9AK8AAAAAwACAAAAAAAA",
  "eJxjYGRgYFb4b8HAwGTAwMBgxPiFASiCAlgARAQCugB4nGNgZGBgYGHgYGACkoxAEhkwMjACAAIuABkAeJxjYGYSYJzAwMrAwkAY",
  "MCJz7IEASDkyODMrgPhA8gSaeqA4AIgTA18AAAAB9AAAAfQAMgImAAACMABQeJxjYGBgYmBgYAZiESDJCKZZGBSANAsQgvjO//8D",
  "Scf///8fAPMZAFK5Bp8AAAAAAA0AIQApAAAAAQAyAAABwgK8AAMAADMRIREyAZACvP1EAAACAAAAAAH0AlgABAAHAAAxESARECU3",
  "AwH0/nDIFAJY/tT+1GQUAWj//wBQ/+wB4AKoAAYAAR7sAAB4nC3IMQrAIBBE0b8qJCFgk7vkIOIFLEQEsRAsvH024FRvPuB4Ef6J",
  "mm3Doc8i7tJycm8bPE+sfYVcZkuDSKWzCGQKk0ZifNMyCZQAeJxjYGbACwAAfQAE"
].join("");
const TINY_WOFF2 = [
  "d09GMgABAAAAAAFMAAoAAAAAAqQAAAEGAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAABmAANApUXgE2AiQDEAsKAAQgBVcHIBvyARAu",
  "DsxzovtUzofrph6ErBBBtYb17G4QdOpUdFgBCUNg0SlyIhJdohw/4urmpuZoaGIXBZHDeTg8vHAEExWcvhhY3OA4ooBDjCCBQRfx",
  "wQbUYAMOkn0YV12/KKf+uECLQgxgQbFEc8Nz40FhDUjIGJYFhhUNiiKwUiuWaq13AkAB7cjoxgBa0Q0IqdbSkrtaekq0nPLa2Z+4",
  "urhi9+vnB/dDQyfQKkbe+mG1vkUJAsHHcZfRN/utPecneFwf+uXzm9rkdAWyBILcVKQxTMRXAQAo8ZX4aiKNksasIhTtkiIkABAC",
  "xYwAoSBA0qbIonQI7bpik15DSy/f1P/ccnymjWdLlwA="
].join("");

function glyphs(tables: ReadonlyMap<string, Buffer>) {
  const [glyf, loca] = [tables.get("glyf"), tables.get("loca")];
  assert.ok(glyf && loca);
  const offsets = Array.from({ length: loca.length / 2 }, (_, index) => loca.readUInt16BE(index * 2) * 2);
  return offsets.slice(1).map((end, index) => glyf.subarray(offsets[index], end));
}

test("a WOFF and a WOFF2 file hold the same font", () => {
  const plain = tablesOf(unpackFont(Buffer.from(TINY_WOFF, "base64")));
  const rebuilt = tablesOf(unpackFont(Buffer.from(TINY_WOFF2, "base64")));
  assert.deepEqual([...rebuilt.keys()], [...plain.keys()]);
  assert.deepEqual([...rebuilt.keys()], [...rebuilt.keys()].toSorted());
  for (const tag of ["cmap", "hhea", "hmtx", "maxp", "name", "OS/2"]) {
    assert.deepEqual(rebuilt.get(tag), plain.get(tag), tag);
  }
});

test("the outlines of a WOFF2 file are put back together", () => {
  const [none, square, curved, moved] = glyphs(tablesOf(unpackFont(Buffer.from(TINY_WOFF2, "base64"))));
  assert.equal(none?.length, 0);
  assert.deepEqual(
    [0, 2, 4, 6, 8].map(offset => square?.readInt16BE(offset)),
    [1, 50, 0, 450, 700]
  );
  assert.deepEqual(
    [0, 10, 12].map(offset => curved?.readInt16BE(offset)),
    [2, 4, 7]
  );
  // Made of the square, moved by 30 and -20
  assert.deepEqual(
    [0, 2, 4, 6, 8].map(offset => moved?.readInt16BE(offset)),
    [-1, 80, -20, 480, 680]
  );
});

test("a font that is not packed stays as it is, and one that ends too early is refused", () => {
  const font = Buffer.from("OTTO and more");
  assert.equal(unpackFont(font), font);
  assert.throws(() => unpackFont(Buffer.from(TINY_WOFF2, "base64").subarray(0, 100)));
});
