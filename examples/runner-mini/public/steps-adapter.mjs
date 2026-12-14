// A Debug Adapter Protocol adapter for a toy language, one statement a line: `name = 12` and `print name`.
// With `--run <file>` it only runs the file. A real plugin names its language's own adapter instead of writing one.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ASSIGNMENT = /^(?<name>\w+)\s*=\s*(?<value>-?\d+)$/u;
const PRINT = /^print\s+(?<name>\w+)$/u;
const LENGTH_HEADER = /Content-Length: (?<length>\d+)/u;
const HEADER_END = "\r\n\r\n";
const THREAD_ID = 1;
const SCOPE_REFERENCE = 1;

const variables = new Map();
const breakpoints = new Set();
let lines = [];
let program = "";
let current = 0;
let sequence = 1;
let buffered = Buffer.alloc(0);
let isOnlyRunning = false;

function send(message) {
  const text = JSON.stringify({
    ...message,
    seq: sequence
  });
  sequence += 1;
  process.stdout.write(`Content-Length: ${Buffer.byteLength(text)}${HEADER_END}${text}`);
}

function event({ name, body }) {
  send({
    type: "event",
    event: name,
    body
  });
}

function stop(reason) {
  event({
    name: "stopped",
    body: {
      reason,
      threadId: THREAD_ID
    }
  });
}

function emit({ category, output }) {
  if (isOnlyRunning) {
    process[category].write(output);
    return;
  }

  event({
    name: "output",
    body: {
      category,
      output
    }
  });
}

function load(path) {
  // The IDE may write one file's path with either separator
  program = resolve(path);
  lines = readFileSync(path, "utf8").split(/\r?\n/u);
}

function step() {
  const line = lines[current].trim();
  const assignment = ASSIGNMENT.exec(line)?.groups;
  const printed = PRINT.exec(line)?.groups;
  if (assignment) {
    variables.set(assignment.name, Number(assignment.value));
  } else if (printed) {
    emit({
      category: "stdout",
      output: `${variables.get(printed.name)}\n`
    });
  } else if (line !== "") {
    emit({
      category: "stderr",
      output: `line ${current + 1}: write "name = 12" or "print name"\n`
    });
  }

  current += 1;
}

/** Runs until a breakpoint or the end, or one statement for a step. */
function proceed(reason) {
  const isSingle = reason === "step";
  while (current < lines.length) {
    step();
    const isStopping = current < lines.length && (isSingle || breakpoints.has(current + 1));
    if (isStopping) {
      stop(reason);
      return;
    }
  }

  event({
    name: "exited",
    body: {
      exitCode: 0
    }
  });
  event({ name: "terminated" });
}

/** Runs after the response of the request being answered is written. */
function later(action) {
  queueMicrotask(action);
}

const HANDLERS = {
  initialize() {
    return {
      supportsConfigurationDoneRequest: true,
      supportsSetVariable: true
    };
  },
  launch({ program: path }) {
    load(path);
    later(() => event({ name: "initialized" }));
  },
  setBreakpoints({ source, breakpoints: wanted }) {
    const isProgram = resolve(source.path) === program;
    if (isProgram) {
      breakpoints.clear();
      for (const { line } of wanted) {
        breakpoints.add(line);
      }
    }

    return {
      breakpoints: wanted.map(({ line }) => ({
        verified: isProgram,
        line
      }))
    };
  },
  configurationDone() {
    later(() => (breakpoints.has(1) ? stop("breakpoint") : proceed("breakpoint")));
  },
  threads() {
    return {
      threads: [
        {
          id: THREAD_ID,
          name: "main"
        }
      ]
    };
  },
  stackTrace() {
    return {
      stackFrames: [
        {
          id: 1,
          name: "main",
          line: current + 1,
          column: 1,
          source: {
            path: program
          }
        }
      ]
    };
  },
  scopes() {
    return {
      scopes: [
        {
          name: "Globals",
          variablesReference: SCOPE_REFERENCE
        }
      ]
    };
  },
  variables() {
    return {
      variables: [...variables].map(([name, value]) => ({
        name,
        value: String(value),
        type: "number",
        variablesReference: 0
      }))
    };
  },
  setVariable({ name, value }) {
    if (!/^-?\d+$/u.test(value)) {
      throw new Error(`${value} is not a number`);
    }

    variables.set(name, Number(value));
    return {
      value,
      type: "number",
      variablesReference: 0
    };
  },
  evaluate({ expression }) {
    if (!variables.has(expression)) {
      throw new Error(`${expression} is not defined`);
    }

    return {
      result: String(variables.get(expression)),
      type: "number",
      variablesReference: 0
    };
  },
  continue() {
    later(() => proceed("breakpoint"));
  },
  next() {
    later(() => proceed("step"));
  },
  stepIn() {
    later(() => proceed("step"));
  },
  stepOut() {
    later(() => proceed("breakpoint"));
  },
  pause() {
    later(() => stop("pause"));
  },
  disconnect() {
    setImmediate(() => process.exit(0));
  }
};

function answer({ seq, command, arguments: args }) {
  const reply = {
    type: "response",
    request_seq: seq,
    command
  };
  try {
    send({
      ...reply,
      success: true,
      body: HANDLERS[command]?.(args)
    });
  } catch (error) {
    send({
      ...reply,
      success: false,
      message: error.message
    });
  }
}

function readRequests() {
  for (;;) {
    const headerEnd = buffered.indexOf(HEADER_END);
    const header = buffered.subarray(0, Math.max(headerEnd, 0)).toString();
    const bodyStart = headerEnd + HEADER_END.length;
    const end = bodyStart + Number(LENGTH_HEADER.exec(header)?.groups.length);
    const isWhole = headerEnd !== -1 && buffered.length >= end;
    if (!isWhole) {
      return;
    }

    const request = JSON.parse(buffered.subarray(bodyStart, end).toString());
    buffered = buffered.subarray(end);
    answer(request);
  }
}

const [flag, file] = process.argv.slice(2);
if (flag === "--run") {
  isOnlyRunning = true;
  load(file);
  while (current < lines.length) {
    step();
  }
} else {
  process.stdin.on("data", chunk => {
    buffered = Buffer.concat([buffered, chunk]);
    readRequests();
  });
}
