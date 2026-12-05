/** The commands of one tick: a context pushes them, and they leave together in a microtask. */
export class CommandBatch {
  private commands: (number | string)[] = [];
  private isScheduled = false;

  private readonly send: (commands: (number | string)[]) => void;

  constructor(send: (commands: (number | string)[]) => void) {
    this.send = send;
  }

  push(...command: (number | string)[]) {
    // One push per argument keeps a long dash list or pixel string off the call stack
    for (const value of command) {
      this.commands.push(value);
    }

    if (!this.isScheduled) {
      this.isScheduled = true;
      queueMicrotask(() => this.flush());
    }
  }

  /** Sends what waits, now. */
  flush() {
    this.isScheduled = false;
    const { commands } = this;
    this.commands = [];

    if (commands.length > 0) {
      this.send(commands);
    }
  }
}
