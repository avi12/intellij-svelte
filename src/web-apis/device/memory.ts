import { totalmem } from "node:os";

const BYTES_PER_GIBIBYTE = 1_073_741_824;
const LARGEST_REPORTED = 8;
const SMALLEST_REPORTED = 0.25;

/**
 * `navigator.deviceMemory`: gibibytes, rounded to a power of two and capped at 8, as a browser reports them.
 *
 * @example
 *   const isSmall = deviceMemory < 4;
 */
export const deviceMemory = Math.min(
  LARGEST_REPORTED,
  Math.max(SMALLEST_REPORTED, 2 ** Math.round(Math.log2(totalmem() / BYTES_PER_GIBIBYTE)))
);
