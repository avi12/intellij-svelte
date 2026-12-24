// WOFF and WOFF2 are TrueType and OpenType fonts packed for the web. Java reads only what is inside them.

import { brotliDecompressSync, inflateSync } from "node:zlib";

import { FontReader, words } from "./bytes.ts";
import { readOutlines } from "./glyphs.ts";
import { sfntOf } from "./sfnt.ts";
import type { FontTable } from "./sfnt.ts";

const WOFF = 0x774f4646;
const WOFF2 = 0x774f4632;
const COLLECTION = 0x74746366;
const WOFF_HEADER_REST = 28;
const WOFF2_HEADER_REST = 24;
const TAG_LENGTH = 4;
const OWN_TAG = 63;
const TAG_MASK = 0x3f;
const VERSION_SHIFT = 6;
const PLAIN_OUTLINES = 3;
const METRICS_COUNT_AT = 34;
const GLYPH_COUNT_AT = 4;
const METRIC_LENGTH = 4;
const EDGES_LEFT_OUT = 1;

// The tables a WOFF2 file names by a number, in its order
const TAG_LIST =
  "cmap head hhea hmtx maxp name OS/2 post cvt  fpgm glyf loca prep CFF  VORG EBDT EBLC gasp hdmx kern LTSH PCLT VDMX " +
  "vhea vmtx BASE GDEF GPOS GSUB EBSC JSTF MATH CBDT CBLC COLR CPAL SVG  sbix acnt avar bdat bloc bsln cvar fdsc feat " +
  "fmtx fvar gvar hsty just lcar mort morx opbd prop trak Zapf Silf Glat Gloc Feat Sill";

function readWoff(reader: FontReader) {
  const flavor = reader.uint32();
  reader.uint32();
  const count = reader.uint16();
  reader.take(2 + WOFF_HEADER_REST);
  return {
    flavor,
    entries: Array.from({ length: count }, () => ({
      tag: reader.take(TAG_LENGTH).toString("latin1"),
      offset: reader.uint32(),
      packedLength: reader.uint32(),
      length: reader.uint32(),
      checksum: reader.uint32()
    }))
  };
}

function unpackWoff(bytes: Buffer) {
  const { flavor, entries } = readWoff(new FontReader(bytes, TAG_LENGTH));
  const tables = entries.map(({ tag, offset, packedLength, length }) => {
    const packed = bytes.subarray(offset, offset + packedLength);
    return {
      tag,
      bytes: packedLength < length ? inflateSync(packed) : packed
    };
  });
  return sfntOf({
    flavor,
    tables
  });
}

// Each tag of the list is four letters, some of them spaces, with a space after it
function knownTag(index: number) {
  const start = index * (TAG_LENGTH + 1);
  return TAG_LIST.slice(start, start + TAG_LENGTH);
}

function readPackedTable(reader: FontReader) {
  const flags = reader.uint8();
  const known = flags & TAG_MASK;
  const tag = known === OWN_TAG ? reader.take(TAG_LENGTH).toString("latin1") : knownTag(known);
  const version = flags >> VERSION_SHIFT;
  const isOutline = tag === "glyf" || tag === "loca";
  const isTransformed = isOutline ? version !== PLAIN_OUTLINES : version !== 0;
  const length = reader.base128();
  return {
    tag,
    length: isTransformed ? reader.base128() : length,
    isTransformed
  };
}

// The space of each glyph, with the left edges that are those of its outline put back
function readMetrics({
  bytes,
  tables,
  leftEdges
}: {
  bytes: Buffer;
  tables: ReadonlyMap<string, Buffer>;
  leftEdges: readonly number[];
}) {
  const metricCount = tables.get("hhea")?.readUInt16BE(METRICS_COUNT_AT) ?? 0;
  const glyphCount = tables.get("maxp")?.readUInt16BE(GLYPH_COUNT_AT) ?? 0;
  const reader = new FontReader(bytes);
  const flags = reader.uint8();
  const isFirstLeftOut = (flags & EDGES_LEFT_OUT) !== 0;
  const isRestLeftOut = (flags & (EDGES_LEFT_OUT << 1)) !== 0;
  const widths = Array.from({ length: metricCount }, () => reader.uint16());
  const edges = Array.from({ length: glyphCount }, (_, index) => {
    const isLeftOut = index < metricCount ? isFirstLeftOut : isRestLeftOut;
    return isLeftOut ? (leftEdges[index] ?? 0) : reader.int16();
  });
  const metrics = widths.flatMap((width, index) => [width, edges[index] ?? 0]);
  return Buffer.concat([words(metrics).subarray(0, metricCount * METRIC_LENGTH), words(edges.slice(metricCount))]);
}

function unpackWoff2(bytes: Buffer) {
  const reader = new FontReader(bytes, TAG_LENGTH);
  const flavor = reader.uint32();
  if (flavor === COLLECTION) {
    throw new RangeError("A WOFF2 file of several fonts cannot be read: give each font a file of its own");
  }

  reader.uint32();
  const count = reader.uint16();
  reader.take(2 + TAG_LENGTH);
  const packedLength = reader.uint32();
  reader.take(WOFF2_HEADER_REST);
  const entries = Array.from({ length: count }, () => readPackedTable(reader));
  const content = new FontReader(brotliDecompressSync(reader.take(packedLength)));
  const packed = entries.map(entry => ({
    ...entry,
    bytes: content.take(entry.length)
  }));
  const plain = new Map(packed.filter(({ isTransformed }) => !isTransformed).map(({ tag, bytes: own }) => [tag, own]));
  const streams = packed.find(({ tag, isTransformed }) => tag === "glyf" && isTransformed);
  const outlines = streams && readOutlines(streams.bytes);
  const tables: FontTable[] = packed.map(({ tag, bytes: own, isTransformed }) => {
    if (!isTransformed) {
      return {
        tag,
        bytes: own
      };
    }

    const isMetrics = tag === "hmtx";
    const rebuilt = isMetrics
      ? readMetrics({
          bytes: own,
          tables: plain,
          leftEdges: outlines?.leftEdges ?? []
        })
      : outlines?.[tag === "glyf" ? "glyf" : "loca"];
    return {
      tag,
      bytes: rebuilt ?? own
    };
  });
  return sfntOf({
    flavor,
    tables
  });
}

/**
 * The font inside a WOFF or WOFF2 file; any other file is given back as it is.
 *
 * @param bytes - The file's bytes.
 * @returns The bytes of a TrueType or OpenType font.
 * @throws {RangeError} When the file ends too early, or holds several fonts.
 * @example
 *   const font = unpackFont(readFileSync("inter.woff2"));
 */
export function unpackFont(bytes: Buffer) {
  const signature = bytes.length < TAG_LENGTH ? 0 : bytes.readUInt32BE(0);
  switch (signature) {
    case WOFF:
      return unpackWoff(bytes);
    case WOFF2:
      return unpackWoff2(bytes);
    default:
      return bytes;
  }
}
