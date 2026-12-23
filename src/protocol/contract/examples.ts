import type { z } from "zod";

import type { runtimeMessageSchema, serverMessageSchema } from "#src/dev/native/protocol.js";
import type { requestFrameSchema, responseFrameSchema } from "#src/messaging/frame.js";
import { PROTOCOL_VERSION } from "#src/protocol/names/message-type.js";

// The one home of the example frames every language is tested against: typed by the zod schemas, so an example that
// leaves the shape fails `bun run check`, then written into `wire.schema.json` by `bun run gen:contract`.

/** A frame of the host wire, with the exact line the Kotlin codec reads and writes for it. */
export interface FrameExample {
  frame: z.input<typeof requestFrameSchema> | z.input<typeof responseFrameSchema>;
  line: string;
}

/** The frames of the host wire: a request with and without data, and each way to answer one. */
export const FRAME_EXAMPLES: FrameExample[] = [
  {
    frame: {
      id: 3,
      type: "hello",
      data: {
        version: PROTOCOL_VERSION
      },
      timestamp: 12.5
    },
    line: `{"id":3,"type":"hello","data":{"version":${PROTOCOL_VERSION}},"timestamp":12.5}`
  },
  {
    frame: {
      id: 0,
      type: "shutdown"
    },
    line: '{"id":0,"type":"shutdown","data":null}'
  },
  {
    frame: {
      id: 4,
      response: "text"
    },
    line: '{"id":4,"response":"text"}'
  },
  {
    frame: {
      id: 5,
      error: "boom"
    },
    line: '{"id":5,"error":"boom"}'
  },
  {
    frame: {
      id: 6,
      error: "no index",
      missing: "index"
    },
    line: '{"id":6,"error":"no index","missing":"index"}'
  }
];

/** One example of every message of the line protocol between the dev server and the runtime, in each direction. */
export const NATIVE_EXAMPLES: {
  toHost: z.input<typeof serverMessageSchema>[];
  fromHost: z.input<typeof runtimeMessageSchema>[];
} = {
  toHost: [
    {
      type: "start",
      entry: "C:/a/main.ts"
    },
    {
      type: "module",
      requestId: 1,
      id: "C:/a/format.ts",
      code: "export {};"
    },
    {
      type: "failed",
      requestId: 1,
      message: "no"
    },
    {
      type: "compile",
      requestId: 1,
      id: "C:/a/format.ts",
      source: "a"
    },
    {
      type: "update",
      boundaries: [
        {
          id: "C:/a/format.ts",
          acceptedBy: "C:/a/main.ts"
        }
      ],
      invalidated: ["C:/a/format.ts"],
      modules: [
        {
          id: "C:/a/format.ts",
          code: "export {};"
        }
      ]
    },
    {
      type: "synced",
      requestId: 1
    },
    {
      type: "restart",
      invalidated: ["C:/a/format.ts"],
      modules: [
        {
          id: "C:/a/format.ts",
          code: "export {};"
        }
      ]
    }
  ],
  fromHost: [
    {
      type: "fetch",
      requestId: 1,
      id: "C:/a/format.ts"
    },
    {
      type: "compiled",
      requestId: 1,
      code: "export {};"
    },
    {
      type: "compileFailed",
      requestId: 1,
      message: "no"
    },
    {
      type: "accepts",
      id: "C:/a/format.ts"
    },
    {
      type: "accepts",
      id: "C:/a/main.ts",
      dependency: "C:/a/format.ts"
    },
    {
      type: "applied",
      isOk: true
    },
    {
      type: "applied",
      isOk: false,
      message: "no"
    },
    {
      type: "invalidate",
      id: "C:/a/format.ts"
    },
    {
      type: "changed",
      ids: ["C:/a/format.ts"]
    },
    {
      type: "broken"
    },
    {
      type: "sync",
      requestId: 1
    },
    {
      type: "adopt",
      modules: [
        {
          id: "C:/a/format.ts",
          code: "export {};",
          isSelfAccepting: true,
          acceptedDependencies: []
        }
      ]
    }
  ]
};
