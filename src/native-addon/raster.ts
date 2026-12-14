import { isAddonInstalled, runtimeAddon } from "./current.ts";
import { SNIFF_BYTES, sniffMime } from "./sniff.ts";

/** The raster formats the IDE's JVM does not decode, which the addon redraws as PNG before they cross. */
const REDRAWN_MIMES: ReadonlySet<string> = new Set(["image/webp"]);

/**
 * A raster picture's bytes in a format the host decodes: a WebP is redrawn as PNG by the addon, anything else is
 * returned as it came (the host decodes PNG, JPEG, GIF and BMP by their bytes).
 *
 * @param base64 - The picture's bytes in base64.
 * @returns The bytes to send in base64: PNG for a WebP, else `base64` itself (also when no addon is loaded).
 * @example
 *   const png = decodableRaster(webpBase64); // "iVBORw0KGgo..."
 */
export function decodableRaster(base64: string) {
  if (!isAddonInstalled()) {
    return base64;
  }

  const bytes = Buffer.from(base64, "base64");
  const mime = sniffMime(bytes.subarray(0, SNIFF_BYTES));
  const isRedrawn = typeof mime === "string" && REDRAWN_MIMES.has(mime);
  if (!isRedrawn) {
    return base64;
  }

  return runtimeAddon().rasterToPng?.(bytes)?.toString("base64") ?? base64;
}
