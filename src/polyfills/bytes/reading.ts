/** What was read of a text: a text that is wrong still gives the bytes before the mistake. */
export interface Reading {
  readonly read: number;
  readonly bytes: ArrayLike<number>;
  readonly error?: SyntaxError;
}
