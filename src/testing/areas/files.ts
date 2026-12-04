import type { FakeAreaContext } from "./context.ts";

/** What the fake IDE answers, and the moves a test can make, for the file system pickers, FileSystemObserver and the other drop-in web globals. */
export function filesFake(_context: FakeAreaContext) {
  return {};
}
