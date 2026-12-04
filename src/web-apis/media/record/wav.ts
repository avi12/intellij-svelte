const HEADER_BYTES = 44;
const BYTES_PER_SAMPLE = 2;
const BITS_PER_SAMPLE = 16;
const FORMAT_CHUNK_BYTES = 16;
const PCM_FORMAT = 1;
/** The length of a stream whose end is not known yet, which decoders read to the end of the file. */
const UNKNOWN_LENGTH = 0xff_ff_ff_ff;
const OFFSETS = {
  riff: 0,
  riffSize: 4,
  wave: 8,
  format: 12,
  formatSize: 16,
  encoding: 20,
  channels: 22,
  sampleRate: 24,
  byteRate: 28,
  blockAlign: 32,
  bits: 34,
  data: 36,
  dataSize: 40
} as const;

/** The 44 bytes that make mono 16-bit samples a WAV file; leave `byteLength` out for a stream still being written. */
export function wavHeader({ sampleRate, byteLength }: { sampleRate: number; byteLength?: number }) {
  const header = Buffer.alloc(HEADER_BYTES);
  header.write("RIFF", OFFSETS.riff);
  header.writeUInt32LE(byteLength === undefined ? UNKNOWN_LENGTH : byteLength + OFFSETS.data, OFFSETS.riffSize);
  header.write("WAVE", OFFSETS.wave);
  header.write("fmt ", OFFSETS.format);
  header.writeUInt32LE(FORMAT_CHUNK_BYTES, OFFSETS.formatSize);
  header.writeUInt16LE(PCM_FORMAT, OFFSETS.encoding);
  header.writeUInt16LE(1, OFFSETS.channels);
  header.writeUInt32LE(sampleRate, OFFSETS.sampleRate);
  header.writeUInt32LE(sampleRate * BYTES_PER_SAMPLE, OFFSETS.byteRate);
  header.writeUInt16LE(BYTES_PER_SAMPLE, OFFSETS.blockAlign);
  header.writeUInt16LE(BITS_PER_SAMPLE, OFFSETS.bits);
  header.write("data", OFFSETS.data);
  header.writeUInt32LE(byteLength ?? UNKNOWN_LENGTH, OFFSETS.dataSize);
  return header;
}
