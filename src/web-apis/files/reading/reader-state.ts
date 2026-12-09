/** A `FileReader`'s `readyState`, with the web's numbers. */
export const FileReaderState = {
  EMPTY: 0,
  LOADING: 1,
  DONE: 2
} as const;

/** One of `FileReaderState`'s values. */
export type FileReaderState = (typeof FileReaderState)[keyof typeof FileReaderState];
