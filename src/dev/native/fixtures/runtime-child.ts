import { createCompiler } from "#src/dev/native/compiler/compiler.js";
import type { RuntimeMessage } from "#src/dev/native/protocol.js";
import { connectRuntime } from "#src/dev/native/runtime.js";
import { createStdioTransport, reserveStdout } from "#src/transport/stdio.js";

// The runtime as a process of its own, for a test that plays the server over its pipes.

reserveStdout();
await connectRuntime({
  compile: await createCompiler(process.cwd()),
  transport: createStdioTransport<RuntimeMessage>(),
  onClosed: () => process.exit(0)
});
