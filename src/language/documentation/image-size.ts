import { sniffFile } from "#src/native-addon/sniff.js";

const IMAGE_URI = /^data:image\/(?<claimed>[\w.+-]+);base64,(?<payload>[A-Za-z0-9+/=]+)$/u;
const SNIFFED_KINDS: Readonly<Record<string, string>> = {
  "image/png": "png",
  "image/gif": "gif",
  "image/svg+xml": "svg"
};
const CLAIMED_KINDS: Readonly<Record<string, string>> = {
  png: "png",
  gif: "gif",
  "svg+xml": "svg"
};
const SVG_WIDTH = /<svg\b[^>]*?\swidth="(?<size>\d+(?:\.\d+)?)"/u;
const SVG_HEIGHT = /<svg\b[^>]*?\sheight="(?<size>\d+(?:\.\d+)?)"/u;
const MARKDOWN_IMAGE = /!\[(?<alt>[^\]]*)\]\((?<uri>data:[^)\s]+)\)/gu;
const MAX_IMAGE_WIDTH = 320;
const PNG_WIDTH_OFFSET = 16;
const PNG_HEIGHT_OFFSET = 20;
const PNG_HEADER_LENGTH = 24;
const GIF_WIDTH_OFFSET = 6;
const GIF_HEIGHT_OFFSET = 8;
const GIF_HEADER_LENGTH = 10;

function rasterSize({ kind, bytes }: { kind: string; bytes: Buffer }) {
  if (kind === "png") {
    return bytes.length < PNG_HEADER_LENGTH
      ? undefined
      : {
          width: bytes.readUInt32BE(PNG_WIDTH_OFFSET),
          height: bytes.readUInt32BE(PNG_HEIGHT_OFFSET)
        };
  }

  return bytes.length < GIF_HEADER_LENGTH
    ? undefined
    : {
        width: bytes.readUInt16LE(GIF_WIDTH_OFFSET),
        height: bytes.readUInt16LE(GIF_HEIGHT_OFFSET)
      };
}

function fitted({ width, height }: { width: number; height: number }) {
  if (!(width > 0 && height > 0)) {
    return "";
  }

  const scale = Math.min(1, MAX_IMAGE_WIDTH / width);
  return ` width="${Math.round(width * scale)}" height="${Math.round(height * scale)}"`;
}

/**
 * The `width` and `height` attributes of an `<img>` of an SVG, PNG or GIF data URI, as the image says of itself (the header of a raster) and narrowed (keeping
 * its shape) to fit a popup: a popup is laid out before an image has loaded, so an image of unknown size leaves it too
 * short and clips the text below. Empty for any other image.
 *
 * @example
 * imageSizeAttributes(`data:image/svg+xml;base64,${btoa('<svg width="64" height="64"/>')}`); // ' width="64" height="64"'
 */
export function imageSizeAttributes(uri: string) {
  const { claimed = "", payload = "" } = IMAGE_URI.exec(uri)?.groups ?? {};
  const bytes = Buffer.from(payload, "base64");
  // The bytes say what the picture is; the URI's claim only stands in where no sniffer is loaded
  const sniffed = sniffFile({
    head: bytes,
    extension: ""
  });
  const kind = sniffed === undefined ? CLAIMED_KINDS[claimed] : SNIFFED_KINDS[sniffed?.mime ?? ""];
  if (kind === "svg") {
    const svg = bytes.toString("utf8");
    return fitted({
      width: Number(SVG_WIDTH.exec(svg)?.groups?.["size"]),
      height: Number(SVG_HEIGHT.exec(svg)?.groups?.["size"])
    });
  }

  if (kind === undefined) {
    return "";
  }

  const size = rasterSize({
    kind,
    bytes
  });
  return size === undefined ? "" : fitted(size);
}

/**
 * The markdown with each data-URI image written as an `<img>` that carries its width and height; the markdown must
 * then be rendered with HTML supported.
 *
 * @example
 *   const html = markdownToHtml(sizedImages("![cursor](data:image/png;base64,...)"));
 * @param markdown - The markdown, with images as data URIs.
 * @returns The markdown with each such image sized.
 */
export function sizedImages(markdown: string) {
  return markdown.replaceAll(
    MARKDOWN_IMAGE,
    (_whole, alt: string, uri: string) => `<img src="${uri}"${imageSizeAttributes(uri)} alt="${alt}">`
  );
}
