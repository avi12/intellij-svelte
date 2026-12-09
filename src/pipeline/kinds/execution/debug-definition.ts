// The `debug` option of a run configuration: which Debug Adapter Protocol adapter debugs it, and how.

import { z } from "zod";

import type { DebuggerFactory } from "./debugger-definition.ts";

/** Whether the adapter starts the program or joins one that runs: the Debug Adapter Protocol's two requests. */
export const DebugRequest = {
  LAUNCH: "launch",
  ATTACH: "attach"
} as const;

/** One of `DebugRequest`'s values. */
export type DebugRequest = (typeof DebugRequest)[keyof typeof DebugRequest];

/** A debugger of the plugin's own, an adapter it starts (speaking on stdin and stdout), or one listening on a port. */
const adapterSchema = z.union(
  [
    z.custom<DebuggerFactory>(value => typeof value === "function"),
    z.object({
      command: z.string().min(1),
      args: z.array(z.string()).optional(),
      cwd: z.string().min(1).optional(),
      env: z.record(z.string(), z.string()).optional()
    }),
    z.object({
      port: z.int().positive(),
      host: z.string().min(1).optional()
    })
  ],
  { error: "adapter is defineDebugger(...), { command, args } to start one, or { port } to join one" }
);

/** What `debug.start` returns: the adapter, and the arguments of its `launch` or `attach` request. */
export const debugConfigurationSchema = z.object({
  adapter: adapterSchema,
  request: z.enum(DebugRequest).optional(),
  /** The arguments of the request, as the adapter documents them (`program`, `cwd`, `stopOnEntry`...). */
  arguments: z.record(z.string(), z.json()).optional(),
  /** The `adapterID` of the `initialize` request, for an adapter that reads it. */
  adapterId: z.string().optional()
});

/** The adapter of a debug session. */
export type DebugAdapter = z.infer<typeof adapterSchema>;

/** The adapter to debug with and what to ask of it. */
export type DebugConfiguration = z.input<typeof debugConfigurationSchema>;
