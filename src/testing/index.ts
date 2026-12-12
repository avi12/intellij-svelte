// A test of a plugin: a fake IDE to run it against, and a helper to ask one provider what the host would.
export { createFakeIde } from "./fake-ide.ts";
export type { FakeIdeOptions, SentMessage } from "./fake-ide.ts";
export { runProvider } from "./run-provider.ts";
export { clickGutter } from "./click-gutter.ts";
export type { TestDocument } from "./run-provider.ts";
export { findUnnamedWidgets, NAMED_TAGS } from "./accessibility.ts";
export type { UnnamedWidget } from "./accessibility.ts";
