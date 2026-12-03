/**
 * An error in the plugin, thrown while it renders or left unheard (stopping a run rejects what it still waits for),
 * must not end the process: it holds the link to the IDE, and the next edit may well be the fix.
 *
 * @param onBroken - Called for an error that may have left the running plugin half drawn.
 * @example
 *   keepAliveThroughErrors(() => (isBroken = true));
 */
export function keepAliveThroughErrors(onBroken: () => void) {
  function report(error: unknown) {
    // By name: the plugin runs its own copy of the module, so its error is not an instance of this process's class.
    const isStaleRequest = error instanceof Error && error.name === "MessagingClosedError";
    if (!isStaleRequest) {
      console.error(error);
      onBroken();
    }
  }

  process.on("uncaughtException", report);
  process.on("unhandledRejection", report);
}
